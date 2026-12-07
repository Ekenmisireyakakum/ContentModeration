const reportService = require('../services/reportService');
const reviewService = require('../services/reviewService');
const { supabaseAdmin } = require('../config/supabase');
const { badRequest, forbidden, notFound, internal } = require('../utils/errors');
const { success } = require('../utils/response');
const { detectMime, ALLOWED_EVIDENCE_MIMES } = require('../utils/fileType');

const VALID_CONTENT_TYPES = ['url', 'account', 'post', 'other'];
const VALID_STATUSES = [
  'submitted', 'pending_review', 'under_review', 'needs_evidence',
  'awaiting_moderator', 'resolved', 'rejected', 'appealed'
];
const VALID_PRIORITIES = ['low', 'normal', 'high', 'urgent'];
const EVIDENCE_ALLOWED_STATUSES = ['submitted', 'pending_review', 'needs_evidence'];
const MAX_EVIDENCE_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

const submitReport = async (req, res, next) => {
  try {
    const {
      content_type,
      content_url,
      category_id,
      platform,
      title,
      description,
      additional_info
    } = req.body || {};

    let normalizedUrl;
    try {
      normalizedUrl = reportService.normalizeUrl(content_url);
    } catch (err) {
      const e = badRequest(err.message);
      e.details = ['content_url must be a valid http(s) URL'];
      return next(e);
    }

    const report = await reportService.createReport({
      reporterId: req.user.id,
      categoryId: category_id,
      contentType: content_type,
      contentUrl: content_url,
      contentUrlNormalized: normalizedUrl,
      platform,
      title,
      description,
      additionalInfo: additional_info
    });

    return success(res, { report }, 201, 'Report submitted successfully');
  } catch (err) {
    next(err);
  }
};

const getReports = async (req, res, next) => {
  try {
    const filters = {
      page: req.query.page,
      limit: req.query.limit,
      status: req.query.status,
      categoryId: req.query.category_id,
      dateFrom: req.query.date_from,
      dateTo: req.query.date_to,
      priority: req.query.priority,
      search: req.query.search
    };

    let result;
    if (!req.user || req.query.scope === 'public') {
      result = await reportService.getPublicReports(filters);
    } else if (['admin', 'moderator'].includes(req.user.role)) {
      result = await reportService.getAllReports(filters);
    } else {
      result = await reportService.getReportsByUser(req.user.id, filters);
    }

    return success(res, result);
  } catch (err) {
    next(err);
  }
};

const getReportById = async (req, res, next) => {
  try {
    const result = await reportService.getReportById(req.params.id);

    const isOwner = result.report.reporter_id === req.user.id;
    const isStaff = ['admin', 'moderator'].includes(req.user.role);
    const isReviewer = req.user.role === 'reviewer';

    if (!isOwner && !isStaff && !isReviewer) {
      return next(forbidden('You do not have access to this report'));
    }

    // The reporter must not see internal staff notes on rejections
    if (!isStaff && result.report.resolution_notes) {
      delete result.report.resolution_notes;
    }

    // Include existing peer reviews for reviewer/admin/moderator views
    let reviews = [];
    if (isStaff || isReviewer) {
      reviews = await reviewService.getReportReviews(req.params.id);
    }

    return success(res, { ...result, reviews });
  } catch (err) {
    next(err);
  }
};

const updateReportStatus = async (req, res, next) => {
  try {
    const { status, note, resolution, resolution_notes, priority } = req.body || {};

    if (!VALID_STATUSES.includes(status)) {
      const err = badRequest('Validation failed');
      err.details = [`status must be one of: ${VALID_STATUSES.join(', ')}`];
      return next(err);
    }
    if (priority && !VALID_PRIORITIES.includes(priority)) {
      const err = badRequest('Validation failed');
      err.details = [`priority must be one of: ${VALID_PRIORITIES.join(', ')}`];
      return next(err);
    }

    const report = await reportService.updateReportStatus(
      req.params.id,
      status,
      req.user.id,
      { note, resolution, resolutionNotes: resolution_notes, priority }
    );

    return success(res, { report }, 200, 'Report status updated');
  } catch (err) {
    next(err);
  }
};

const getCategories = async (req, res, next) => {
  try {
    const categories = await reportService.getCategories();
    return success(res, { categories });
  } catch (err) {
    next(err);
  }
};

const uploadEvidence = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { data: report, error } = await supabaseAdmin
      .from('reports')
      .select('id, reporter_id, status')
      .eq('id', id)
      .single();

    if (error || !report) return next(notFound('Report not found'));
    if (report.reporter_id !== req.user.id) {
      return next(forbidden('Only the reporter can attach evidence'));
    }
    if (!EVIDENCE_ALLOWED_STATUSES.includes(report.status)) {
      const err = badRequest('Evidence can no longer be added to this report');
      err.details = [`report status must be one of: ${EVIDENCE_ALLOWED_STATUSES.join(', ')}`];
      return next(err);
    }

    const files = req.files || [];
    if (files.length === 0) {
      const err = badRequest('Validation failed');
      err.details = ['files is required (multipart field "files")'];
      return next(err);
    }

    const uploaded = [];
    for (const file of files) {
      if (file.size > MAX_EVIDENCE_FILE_SIZE) {
        const err = badRequest(`File ${file.originalname} exceeds the 10 MB limit`);
        return next(err);
      }

      const sniffedMime = detectMime(file.buffer);
      if (!sniffedMime || !ALLOWED_EVIDENCE_MIMES.includes(sniffedMime)) {
        const err = badRequest(`File ${file.originalname} has an unsupported type`);
        err.details = [`allowed types: ${ALLOWED_EVIDENCE_MIMES.join(', ')}`];
        return next(err);
      }
      file.sniffedMime = sniffedMime;

      const { path, storageUrl } = await reportService.uploadEvidenceToStorage(
        file, req.user.id, id
      );

      const evidence = await reportService.addEvidence({
        reportId: id,
        uploadedBy: req.user.id,
        fileName: file.originalname,
        fileType: sniffedMime,
        fileSize: file.size,
        storagePath: path,
        storageUrl,
        description: (req.body && req.body.description) || null
      });

      uploaded.push(evidence);
    }

    return success(res, { evidence: uploaded }, 201, 'Evidence uploaded');
  } catch (err) {
    next(err);
  }
};

const getTransparencyStats = async (req, res, next) => {
  try {
    const stats = await reportService.getTransparencyStats();
    return success(res, { stats });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  submitReport,
  getReports,
  getTransparencyStats,
  getReportById,
  updateReportStatus,
  getCategories,
  uploadEvidence
};
