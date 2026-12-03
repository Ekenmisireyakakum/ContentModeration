const noteService = require('../services/noteService');
const { badRequest } = require('../utils/errors');
const { success } = require('../utils/response');

const getNotes = async (req, res, next) => {
  try {
    const { report_id } = req.query;
    if (!report_id) {
      const err = badRequest('Validation failed');
      err.details = ['report_id query parameter is required'];
      return next(err);
    }
    const result = await noteService.getNotes(report_id, {
      page: req.query.page,
      limit: req.query.limit
    });
    return success(res, result);
  } catch (err) {
    next(err);
  }
};

const createNote = async (req, res, next) => {
  try {
    const { report_id, content, sources } = req.body || {};
    const note = await noteService.createNote({
      authorId: req.user.id,
      reportId: report_id,
      content,
      sources
    });
    return success(res, { note }, 201, 'Note created successfully');
  } catch (err) {
    next(err);
  }
};

const updateNote = async (req, res, next) => {
  try {
    const { content, sources } = req.body || {};
    const note = await noteService.updateNote(req.params.id, req.user.id, { content, sources });
    return success(res, { note }, 200, 'Note updated successfully');
  } catch (err) {
    next(err);
  }
};

const rateNote = async (req, res, next) => {
  try {
    const { rating } = req.body || {};
    const result = await noteService.rateNote(req.params.id, req.user.id, rating);
    return success(res, result, 200, 'Note rated successfully');
  } catch (err) {
    next(err);
  }
};

module.exports = { getNotes, createNote, updateNote, rateNote };
