const { v4: uuidv4 } = require('uuid');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const MOCK_JWT_SECRET = process.env.MOCK_JWT_SECRET || 'ai-studio-mock-supabase-secret';

const nowIso = () => new Date().toISOString();
const daysAgoIso = (days) => new Date(Date.now() - days * 86400 * 1000).toISOString();

function createSeedStore() {
  const passwordHash = bcrypt.hashSync('Password123!', 8);

  const ids = {
    admin: '11111111-1111-4111-8111-111111111111',
    moderator: '22222222-2222-4222-8222-222222222222',
    reviewer: '33333333-3333-4333-8333-333333333333',
    platform: '44444444-4444-4444-8444-444444444444',
    user: '55555555-5555-4555-8555-555555555555'
  };

  const catIds = {
    spam: 'c1111111-1111-4111-8111-111111111101',
    fake: 'c1111111-1111-4111-8111-111111111102',
    suspicious: 'c1111111-1111-4111-8111-111111111103',
    misinfo: 'c1111111-1111-4111-8111-111111111104',
    harassment: 'c1111111-1111-4111-8111-111111111105',
    hate: 'c1111111-1111-4111-8111-111111111106',
    manipulation: 'c1111111-1111-4111-8111-111111111107',
    other: 'c1111111-1111-4111-8111-111111111108'
  };

  const reportIds = {
    r1: 'r1111111-1111-4111-8111-111111111101',
    r2: 'r1111111-1111-4111-8111-111111111102',
    r3: 'r1111111-1111-4111-8111-111111111103',
    r4: 'r1111111-1111-4111-8111-111111111104',
    r5: 'r1111111-1111-4111-8111-111111111105'
  };

  const authUsers = [
    {
      id: ids.admin,
      email: 'admin@contentmoderation.example',
      password_hash: passwordHash,
      app_metadata: { role: 'admin' },
      user_metadata: { full_name: 'System Admin', role: 'admin' },
      created_at: daysAgoIso(60)
    },
    {
      id: ids.moderator,
      email: 'moderator@contentmoderation.example',
      password_hash: passwordHash,
      app_metadata: { role: 'moderator' },
      user_metadata: { full_name: 'Elena Vance', role: 'moderator' },
      created_at: daysAgoIso(45)
    },
    {
      id: ids.reviewer,
      email: 'reviewer@contentmoderation.example',
      password_hash: passwordHash,
      app_metadata: { role: 'reviewer' },
      user_metadata: { full_name: 'Marcus Chen', role: 'reviewer' },
      created_at: daysAgoIso(40)
    },
    {
      id: ids.platform,
      email: 'partner@socialhub.example',
      password_hash: passwordHash,
      app_metadata: { role: 'platform' },
      user_metadata: { full_name: 'SocialHub Trust Team', role: 'platform' },
      created_at: daysAgoIso(30)
    },
    {
      id: ids.user,
      email: 'user@contentmoderation.example',
      password_hash: passwordHash,
      app_metadata: { role: 'user' },
      user_metadata: { full_name: 'Alex Rivera', role: 'user' },
      created_at: daysAgoIso(25)
    }
  ];

  const profiles = [
    { id: ids.admin, full_name: 'System Admin', bio: 'Platform administrator', avatar_url: null, role: 'admin', reputation_score: 100, total_reviews: 0, created_at: daysAgoIso(60), updated_at: daysAgoIso(10) },
    { id: ids.moderator, full_name: 'Elena Vance', bio: 'Senior trust & safety moderator', avatar_url: null, role: 'moderator', reputation_score: 95, total_reviews: 0, created_at: daysAgoIso(45), updated_at: daysAgoIso(5) },
    { id: ids.reviewer, full_name: 'Marcus Chen', bio: 'Community fact-checking reviewer', avatar_url: null, role: 'reviewer', reputation_score: 88, total_reviews: 3, created_at: daysAgoIso(40), updated_at: daysAgoIso(2) },
    { id: ids.platform, full_name: 'SocialHub Trust Team', bio: 'Official platform integration partner', avatar_url: null, role: 'platform', reputation_score: 80, total_reviews: 0, created_at: daysAgoIso(30), updated_at: daysAgoIso(3) },
    { id: ids.user, full_name: 'Alex Rivera', bio: 'Active community contributor', avatar_url: null, role: 'user', reputation_score: 42, total_reviews: 0, created_at: daysAgoIso(25), updated_at: daysAgoIso(1) }
  ];

  const report_categories = [
    { id: catIds.spam, name: 'Spam Link', slug: 'spam-link', description: 'URLs that redirect to spam, phishing, or malicious content', is_active: true, created_at: daysAgoIso(60) },
    { id: catIds.fake, name: 'Fake Account', slug: 'fake-account', description: 'Accounts impersonating real people or organizations', is_active: true, created_at: daysAgoIso(60) },
    { id: catIds.suspicious, name: 'Suspicious Account', slug: 'suspicious-account', description: 'Accounts showing coordinated inauthentic behaviour', is_active: true, created_at: daysAgoIso(60) },
    { id: catIds.misinfo, name: 'Misinformation', slug: 'misinformation', description: 'Content containing demonstrably false factual claims', is_active: true, created_at: daysAgoIso(60) },
    { id: catIds.harassment, name: 'Harassment', slug: 'harassment', description: 'Content targeting individuals with abuse or threats', is_active: true, created_at: daysAgoIso(60) },
    { id: catIds.hate, name: 'Hate Speech', slug: 'hate-speech', description: 'Content promoting hatred based on protected characteristics', is_active: true, created_at: daysAgoIso(60) },
    { id: catIds.manipulation, name: 'Coordinated Manipulation', slug: 'coordinated-manipulation', description: 'Evidence of coordinated inauthentic behaviour', is_active: true, created_at: daysAgoIso(60) },
    { id: catIds.other, name: 'Other', slug: 'other', description: 'Does not fit the above categories — please describe in detail', is_active: true, created_at: daysAgoIso(60) }
  ];

  const reports = [
    {
      id: reportIds.r1,
      reference_number: 'RPT-2026-00001',
      reporter_id: ids.user,
      category_id: catIds.spam,
      content_type: 'url',
      content_url: 'https://phish-example.test/login-verify',
      content_url_normalized: 'https://phish-example.test/login-verify',
      platform: 'Web',
      title: 'Credential harvesting phishing redirect',
      description: 'Link impersonates a banking portal login form and captures credentials.',
      additional_info: null,
      status: 'resolved',
      priority: 'high',
      assigned_moderator_id: ids.moderator,
      resolution: 'remove_content',
      resolution_notes: 'Confirmed credential phishing page; escalated and removed.',
      resolved_at: daysAgoIso(6),
      review_count: 5,
      created_at: daysAgoIso(10),
      updated_at: daysAgoIso(6)
    },
    {
      id: reportIds.r2,
      reference_number: 'RPT-2026-00002',
      reporter_id: ids.user,
      category_id: catIds.misinfo,
      content_type: 'post',
      content_url: 'https://socialhub.example/posts/99421',
      content_url_normalized: 'https://socialhub.example/posts/99421',
      platform: 'SocialHub',
      title: 'Fabricated municipal emergency alert',
      description: 'Post shares an altered emergency notice claiming water contamination.',
      additional_info: 'Official city bulletin confirms no advisory was issued.',
      status: 'resolved',
      priority: 'urgent',
      assigned_moderator_id: ids.moderator,
      resolution: 'remove_content',
      resolution_notes: 'Verified against city notice; removed for public safety.',
      resolved_at: daysAgoIso(4),
      review_count: 5,
      created_at: daysAgoIso(8),
      updated_at: daysAgoIso(4)
    },
    {
      id: reportIds.r3,
      reference_number: 'RPT-2026-00003',
      reporter_id: ids.user,
      category_id: catIds.fake,
      content_type: 'account',
      content_url: 'https://forum.example/u/official-support-99',
      content_url_normalized: 'https://forum.example/u/official-support-99',
      platform: 'ForumNet',
      title: 'Impersonation support handle',
      description: 'Account asks users for seed phrases under the guise of official support.',
      additional_info: null,
      status: 'awaiting_moderator',
      priority: 'high',
      assigned_moderator_id: null,
      resolution: null,
      resolution_notes: null,
      resolved_at: null,
      review_count: 5,
      created_at: daysAgoIso(3),
      updated_at: daysAgoIso(1)
    },
    {
      id: reportIds.r4,
      reference_number: 'RPT-2026-00004',
      reporter_id: ids.user,
      category_id: catIds.harassment,
      content_type: 'post',
      content_url: 'https://socialhub.example/posts/10234',
      content_url_normalized: 'https://socialhub.example/posts/10234',
      platform: 'SocialHub',
      title: 'Targeted doxxing thread',
      description: 'Thread publishes private home address and encourages harassment.',
      additional_info: null,
      status: 'pending_review',
      priority: 'normal',
      assigned_moderator_id: null,
      resolution: null,
      resolution_notes: null,
      resolved_at: null,
      review_count: 0,
      created_at: daysAgoIso(2),
      updated_at: daysAgoIso(2)
    },
    {
      id: reportIds.r5,
      reference_number: 'RPT-2026-00005',
      reporter_id: ids.user,
      category_id: catIds.other,
      content_type: 'url',
      content_url: 'https://newsblog.example/satire/mayor-cat',
      content_url_normalized: 'https://newsblog.example/satire/mayor-cat',
      platform: 'Web',
      title: 'Satirical article reported as false news',
      description: 'Clearly labeled satire piece flagged by automated keyword match.',
      additional_info: null,
      status: 'rejected',
      priority: 'low',
      assigned_moderator_id: ids.moderator,
      resolution: 'no_action',
      resolution_notes: 'Article carries a prominent satire disclaimer.',
      resolved_at: daysAgoIso(12),
      review_count: 5,
      created_at: daysAgoIso(15),
      updated_at: daysAgoIso(12)
    }
  ];

  const reviews = [
    { id: uuidv4(), report_id: reportIds.r1, reviewer_id: ids.reviewer, decision: 'escalate', confidence: 5, notes: 'Clear phishing login page.', created_at: daysAgoIso(9), updated_at: daysAgoIso(9) },
    { id: uuidv4(), report_id: reportIds.r2, reviewer_id: ids.reviewer, decision: 'escalate', confidence: 5, notes: 'Verified false emergency claim.', created_at: daysAgoIso(7), updated_at: daysAgoIso(7) },
    { id: uuidv4(), report_id: reportIds.r5, reviewer_id: ids.reviewer, decision: 'reject', confidence: 4, notes: 'Marked clearly as satire.', created_at: daysAgoIso(14), updated_at: daysAgoIso(14) }
  ];

  const decision1Id = uuidv4();
  const decision2Id = uuidv4();
  const decision5Id = uuidv4();

  const moderation_decisions = [
    {
      id: decision1Id,
      report_id: reportIds.r1,
      moderator_id: ids.moderator,
      decision_type: 'remove_content',
      reasoning: 'Confirmed phishing page attempting to steal user credentials.',
      evidence_reviewed: null,
      action_taken: 'URL added to shared blocklist and partner notified.',
      decision_status: 'executed',
      executed_at: daysAgoIso(6),
      created_at: daysAgoIso(6),
      updated_at: daysAgoIso(6)
    },
    {
      id: decision2Id,
      report_id: reportIds.r2,
      moderator_id: ids.moderator,
      decision_type: 'remove_content',
      reasoning: 'Fabricated municipal safety alert poses immediate public harm.',
      evidence_reviewed: null,
      action_taken: 'Post removed and correction notice attached.',
      decision_status: 'executed',
      executed_at: daysAgoIso(4),
      created_at: daysAgoIso(4),
      updated_at: daysAgoIso(4)
    },
    {
      id: decision5Id,
      report_id: reportIds.r5,
      moderator_id: ids.moderator,
      decision_type: 'no_action',
      reasoning: 'Content is clearly labeled satire and does not violate policy.',
      evidence_reviewed: null,
      action_taken: 'No action required.',
      decision_status: 'executed',
      executed_at: daysAgoIso(12),
      created_at: daysAgoIso(12),
      updated_at: daysAgoIso(12)
    }
  ];

  const decision_history = [
    { id: uuidv4(), decision_id: decision1Id, moderator_id: ids.moderator, action: 'created', changes: { decision_type: 'remove_content' }, notes: 'Decision created', created_at: daysAgoIso(6) },
    { id: uuidv4(), decision_id: decision1Id, moderator_id: ids.moderator, action: 'executed', changes: { decision_status: 'executed' }, notes: 'Decision executed', created_at: daysAgoIso(6) },
    { id: uuidv4(), decision_id: decision2Id, moderator_id: ids.moderator, action: 'created', changes: { decision_type: 'remove_content' }, notes: 'Decision created', created_at: daysAgoIso(4) },
    { id: uuidv4(), decision_id: decision2Id, moderator_id: ids.moderator, action: 'executed', changes: { decision_status: 'executed' }, notes: 'Decision executed', created_at: daysAgoIso(4) }
  ];

  const community_notes = [
    {
      id: uuidv4(),
      report_id: reportIds.r2,
      author_id: ids.reviewer,
      content: 'The official municipal water authority published a statement confirming normal water quality.',
      sources: 'https://citywater.example/bulletins/2026-04',
      helpful_count: 14,
      not_helpful_count: 1,
      status: 'visible',
      created_at: daysAgoIso(7),
      updated_at: daysAgoIso(7)
    }
  ];

  const report_history = [
    { id: uuidv4(), report_id: reportIds.r1, changed_by: ids.user, previous_status: null, new_status: 'pending_review', note: 'Report submitted', created_at: daysAgoIso(10) },
    { id: uuidv4(), report_id: reportIds.r1, changed_by: ids.moderator, previous_status: 'awaiting_moderator', new_status: 'resolved', note: 'Phishing URL removed', created_at: daysAgoIso(6) },
    { id: uuidv4(), report_id: reportIds.r2, changed_by: ids.user, previous_status: null, new_status: 'pending_review', note: 'Report submitted', created_at: daysAgoIso(8) },
    { id: uuidv4(), report_id: reportIds.r4, changed_by: ids.user, previous_status: null, new_status: 'pending_review', note: 'Report submitted', created_at: daysAgoIso(2) }
  ];

  const notifications = [
    { id: uuidv4(), user_id: ids.user, title: 'Report RPT-2026-00001 updated', body: 'Your report has been resolved.', type: 'report', is_read: false, created_at: daysAgoIso(6) },
    { id: uuidv4(), user_id: ids.user, title: 'Report RPT-2026-00002 updated', body: 'Your report has been resolved.', type: 'report', is_read: true, created_at: daysAgoIso(4) }
  ];

  const platform_profiles = [
    {
      id: ids.platform,
      organisation_name: 'SocialHub Inc.',
      platform_name: 'SocialHub',
      website: 'https://socialhub.example',
      contact_email: 'partner@socialhub.example',
      description: 'Community social publishing network integrated with ContentModeration.',
      verified: true,
      created_at: daysAgoIso(30),
      updated_at: daysAgoIso(10)
    }
  ];

  const takedown_requests = [
    {
      id: uuidv4(),
      reference_number: 'TDN-2026-00001',
      platform_id: ids.platform,
      report_id: reportIds.r2,
      content_url: 'https://socialhub.example/posts/99421',
      platform_name: 'SocialHub',
      reason: 'misinformation',
      description: 'Requesting formal moderation record verification for high-reach false alert.',
      priority: 'high',
      status: 'actioned',
      admin_notes: 'Verified and linked to RPT-2026-00002.',
      reviewed_by: ids.admin,
      reviewed_at: daysAgoIso(4),
      created_at: daysAgoIso(5),
      updated_at: daysAgoIso(4)
    }
  ];

  const audit_logs = [
    {
      id: uuidv4(),
      actor_id: ids.admin,
      actor_role: 'admin',
      action: 'reviewer_approved',
      target_type: 'user',
      target_id: ids.reviewer,
      details: { user_name: 'Marcus Chen' },
      ip_address: '127.0.0.1',
      created_at: daysAgoIso(39)
    }
  ];

  const system_settings = [
    { key: 'platform_name', value: 'ContentModeration', description: 'Display name shown in emails and the UI', updated_by: ids.admin, updated_at: daysAgoIso(60) },
    { key: 'contact_email', value: 'admin@contentmoderation.example', description: 'Admin contact email address', updated_by: ids.admin, updated_at: daysAgoIso(60) },
    { key: 'review_threshold', value: 5, description: 'Reviews needed before escalation to moderation queue', updated_by: ids.admin, updated_at: daysAgoIso(60) },
    { key: 'auto_escalate_on_csam', value: true, description: 'Immediately escalate CSAM-category reports', updated_by: ids.admin, updated_at: daysAgoIso(60) },
    { key: 'notify_reporter', value: true, description: 'Send in-app notification to reporter on decision', updated_by: ids.admin, updated_at: daysAgoIso(60) },
    { key: 'appeal_deadline_days', value: 14, description: 'Days reporters have to file an appeal after a decision', updated_by: ids.admin, updated_at: daysAgoIso(60) },
    { key: 'evidence_request_expiry_days', value: 7, description: 'Days before an unanswered evidence request expires', updated_by: ids.admin, updated_at: daysAgoIso(60) }
  ];

  return {
    authUsers,
    sessions: new Map(), // refresh_token -> userId
    revokedTokens: new Set(),
    storage: new Map(), // "bucket/path" -> Buffer
    tables: {
      profiles,
      user_roles: [],
      reviewer_applications: [],
      notifications,
      report_categories,
      reports,
      report_evidence: [],
      report_history,
      reviews,
      community_notes,
      note_ratings: [],
      moderation_decisions,
      evidence_requests: [],
      decision_history,
      appeals: [],
      platform_profiles,
      takedown_requests,
      audit_logs,
      system_settings
    }
  };
}

function wildcardToRegex(pattern, caseInsensitive) {
  let regexStr = '^';
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === '\\' && i + 1 < pattern.length) {
      regexStr += pattern[i + 1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      i++;
    } else if (ch === '%') {
      regexStr += '.*';
    } else if (ch === '_') {
      regexStr += '.';
    } else {
      regexStr += ch.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
  }
  regexStr += '$';
  return new RegExp(regexStr, caseInsensitive ? 'is' : 's');
}

function createMockSupabase() {
  const store = createSeedStore();

  const computeView = (viewName) => {
    if (viewName === 'reviewer_stats') {
      const reviewers = store.tables.profiles.filter((p) => p.role === 'reviewer');
      return reviewers.map((p) => {
        const revs = store.tables.reviews.filter((r) => r.reviewer_id === p.id);
        const escalate_count = revs.filter((r) => r.decision === 'escalate').length;
        const approve_count = revs.filter((r) => r.decision === 'approve').length;
        const reject_count = revs.filter((r) => r.decision === 'reject').length;
        const needs_more_info_count = revs.filter((r) => r.decision === 'needs_more_info').length;
        const decisive = escalate_count + approve_count + reject_count;
        const accuracy_score = revs.length > 0 ? Math.round((1000 * decisive) / revs.length) / 10 : null;
        return {
          reviewer_id: p.id,
          full_name: p.full_name,
          total_reviews: p.total_reviews || revs.length,
          escalate_count,
          approve_count,
          reject_count,
          needs_more_info_count,
          accuracy_score
        };
      });
    }
    if (viewName === 'moderator_stats') {
      const moderators = store.tables.profiles.filter((p) => p.role === 'moderator');
      return moderators.map((p) => {
        const decs = store.tables.moderation_decisions.filter((d) => d.moderator_id === p.id);
        const executed = decs.filter((d) => d.decision_status === 'executed');
        const overturned = decs.filter((d) => d.decision_status === 'overturned');
        const noAction = decs.filter((d) => d.decision_type === 'no_action');
        const execution_rate = decs.length > 0 ? Math.round((10000 * executed.length) / decs.length) / 100 : 0;
        const times = executed
          .filter((d) => d.executed_at && d.created_at)
          .map((d) => (new Date(d.executed_at) - new Date(d.created_at)) / 3600000);
        const avg_decision_time_hours = times.length > 0
          ? Math.round((100 * times.reduce((a, b) => a + b, 0)) / times.length) / 100
          : 0;
        return {
          moderator_id: p.id,
          moderator_name: p.full_name,
          total_decisions: decs.length,
          executed_decisions: executed.length,
          overturned_decisions: overturned.length,
          no_action_decisions: noAction.length,
          execution_rate,
          avg_decision_time_hours
        };
      });
    }
    return null;
  };

  const getRows = (table) => {
    const viewData = computeView(table);
    if (viewData) return viewData;
    if (!store.tables[table]) store.tables[table] = [];
    return store.tables[table];
  };

  const attachRelations = (table, row, selectStr) => {
    if (!selectStr || selectStr === '*') return { ...row };
    const clone = { ...row };
    if (selectStr.includes('report_categories(') && row.category_id) {
      const cat = store.tables.report_categories.find((c) => c.id === row.category_id);
      clone.report_categories = cat ? { name: cat.name, slug: cat.slug } : null;
    }
    if (selectStr.includes('reports(') && row.report_id) {
      const rep = store.tables.reports.find((r) => r.id === row.report_id);
      clone.reports = rep ? { ...rep } : null;
    }
    if (selectStr.includes('profiles(')) {
      const profileId = row.author_id || row.user_id || row.reviewer_id;
      const prof = store.tables.profiles.find((p) => p.id === profileId);
      clone.profiles = prof ? { full_name: prof.full_name } : null;
    }
    return clone;
  };

  const buildDefaults = (table, row) => {
    const ts = nowIso();
    const base = {
      id: row.id || uuidv4(),
      created_at: row.created_at || ts,
      updated_at: row.updated_at || ts,
      ...row
    };
    if (table === 'reports') {
      return {
        status: 'submitted',
        priority: 'normal',
        review_count: 0,
        assigned_moderator_id: null,
        resolution: null,
        resolution_notes: null,
        resolved_at: null,
        ...base
      };
    }
    if (table === 'notifications') {
      return { type: 'info', is_read: false, ...base };
    }
    if (table === 'community_notes') {
      return { helpful_count: 0, not_helpful_count: 0, status: 'visible', ...base };
    }
    if (table === 'moderation_decisions') {
      return { decision_status: 'pending', executed_at: null, ...base };
    }
    if (table === 'evidence_requests') {
      return {
        status: 'pending',
        expires_at: new Date(Date.now() + 7 * 86400 * 1000).toISOString(),
        ...base
      };
    }
    if (table === 'appeals') {
      return {
        status: 'pending',
        deadline: new Date(Date.now() + 14 * 86400 * 1000).toISOString(),
        ...base
      };
    }
    if (table === 'profiles') {
      return { role: 'user', reputation_score: 0, total_reviews: 0, ...base };
    }
    return base;
  };

  const applyAfterInsertHooks = (table, row) => {
    if (table === 'reviews') {
      const report = store.tables.reports.find((r) => r.id === row.report_id);
      if (report) {
        report.review_count = (report.review_count || 0) + 1;
        if (report.review_count >= 5 && ['pending_review', 'under_review'].includes(report.status)) {
          report.status = 'awaiting_moderator';
        }
        report.updated_at = nowIso();
      }
      const profile = store.tables.profiles.find((p) => p.id === row.reviewer_id);
      if (profile) {
        profile.total_reviews = (profile.total_reviews || 0) + 1;
      }
    }
  };

  const checkUniqueConstraint = (table, row) => {
    const rows = getRows(table);
    if (table === 'reviews') {
      if (rows.some((r) => r.report_id === row.report_id && r.reviewer_id === row.reviewer_id)) {
        return { code: '23505', message: 'duplicate key value violates unique constraint' };
      }
    }
    if (table === 'appeals') {
      if (rows.some((r) => r.report_id === row.report_id && r.appellant_id === row.appellant_id)) {
        return { code: '23505', message: 'duplicate key value violates unique constraint' };
      }
    }
    if (table === 'reports') {
      if (rows.some((r) => r.reference_number === row.reference_number)) {
        return { code: '23505', message: 'duplicate key value violates unique constraint' };
      }
    }
    return null;
  };

  function makeQueryBuilder(table) {
    const state = {
      mode: 'select',
      selectStr: '*',
      selectOpts: {},
      payload: null,
      upsertOpts: {},
      filters: [],
      orders: [],
      rangeArgs: null,
      limitCount: null,
      singleMode: null // 'single' | 'maybeSingle'
    };

    const matchesFilters = (row) => {
      for (const f of state.filters) {
        if (f.type === 'eq' && row[f.col] !== f.val) return false;
        if (f.type === 'neq' && row[f.col] === f.val) return false;
        if (f.type === 'gt' && !(row[f.col] > f.val)) return false;
        if (f.type === 'gte' && !(row[f.col] >= f.val)) return false;
        if (f.type === 'lt' && !(row[f.col] < f.val)) return false;
        if (f.type === 'lte' && !(row[f.col] <= f.val)) return false;
        if (f.type === 'in' && !(f.vals || []).includes(row[f.col])) return false;
        if (f.type === 'like') {
          const rx = wildcardToRegex(String(f.val), false);
          if (!rx.test(String(row[f.col] ?? ''))) return false;
        }
        if (f.type === 'ilike') {
          const rx = wildcardToRegex(String(f.val), true);
          if (!rx.test(String(row[f.col] ?? ''))) return false;
        }
        if (f.type === 'not') {
          if (f.op === 'is' && f.val === null) {
            if (row[f.col] === null || row[f.col] === undefined) return false;
          } else if (f.op === 'in') {
            let list = f.val;
            if (typeof list === 'string') {
              list = list.replace(/^\(|\)$/g, '').split(',').map((s) => s.trim()).filter(Boolean);
            }
            if (Array.isArray(list) && list.includes(row[f.col])) return false;
          } else if (f.op === 'eq') {
            if (row[f.col] === f.val) return false;
          }
        }
        if (f.type === 'or') {
          const parts = f.expr.split(',');
          const anyMatch = parts.some((part) => {
            const m = part.trim().match(/^([a-zA-Z0-9_]+)\.(ilike|like|eq|neq)\.(.*)$/);
            if (!m) return false;
            const [, col, op, val] = m;
            if (op === 'eq') return String(row[col] ?? '') === val;
            if (op === 'neq') return String(row[col] ?? '') !== val;
            if (op === 'like') return wildcardToRegex(val, false).test(String(row[col] ?? ''));
            if (op === 'ilike') return wildcardToRegex(val, true).test(String(row[col] ?? ''));
            return false;
          });
          if (!anyMatch) return false;
        }
      }
      return true;
    };

    const execute = async () => {
      const tableRows = getRows(table);

      if (state.mode === 'insert') {
        const items = Array.isArray(state.payload) ? state.payload : [state.payload];
        const inserted = [];
        for (const item of items) {
          const row = buildDefaults(table, item);
          const uniqErr = checkUniqueConstraint(table, row);
          if (uniqErr) return { data: null, error: uniqErr };
          tableRows.push(row);
          applyAfterInsertHooks(table, row);
          inserted.push(attachRelations(table, row, state.selectStr));
        }
        if (state.singleMode === 'single' || state.singleMode === 'maybeSingle') {
          return { data: inserted[0] || null, error: null };
        }
        return { data: inserted, error: null };
      }

      if (state.mode === 'upsert') {
        const items = Array.isArray(state.payload) ? state.payload : [state.payload];
        const conflictCols = (state.upsertOpts.onConflict || 'id').split(',').map((c) => c.trim());
        const results = [];
        for (const item of items) {
          const existing = tableRows.find((r) => conflictCols.every((c) => r[c] === item[c]));
          if (existing) {
            Object.assign(existing, item, { updated_at: nowIso() });
            results.push(attachRelations(table, existing, state.selectStr));
          } else {
            const row = buildDefaults(table, item);
            tableRows.push(row);
            results.push(attachRelations(table, row, state.selectStr));
          }
        }
        if (state.singleMode === 'single' || state.singleMode === 'maybeSingle') {
          return { data: results[0] || null, error: null };
        }
        return { data: results, error: null };
      }

      if (state.mode === 'update') {
        const updated = [];
        for (const row of tableRows) {
          if (matchesFilters(row)) {
            Object.assign(row, state.payload, { updated_at: state.payload.updated_at || nowIso() });
            if (table === 'profiles' && state.payload.role) {
              const authUser = store.authUsers.find((u) => u.id === row.id);
              if (authUser) {
                authUser.app_metadata = { ...authUser.app_metadata, role: state.payload.role };
                authUser.user_metadata = { ...authUser.user_metadata, role: state.payload.role };
              }
            }
            updated.push(attachRelations(table, row, state.selectStr));
          }
        }
        if (state.singleMode === 'single') {
          if (updated.length === 0) {
            return { data: null, error: { code: 'PGRST116', message: 'Row not found' } };
          }
          return { data: updated[0], error: null };
        }
        if (state.singleMode === 'maybeSingle') {
          return { data: updated[0] || null, error: null };
        }
        return { data: updated, error: null };
      }

      if (state.mode === 'delete') {
        const deleted = [];
        for (let i = tableRows.length - 1; i >= 0; i--) {
          if (matchesFilters(tableRows[i])) {
            deleted.unshift(attachRelations(table, tableRows[i], state.selectStr));
            tableRows.splice(i, 1);
          }
        }
        return { data: deleted, error: null };
      }

      // SELECT
      let matched = tableRows.filter(matchesFilters);
      const totalCount = matched.length;

      if (state.orders.length > 0) {
        matched = [...matched].sort((a, b) => {
          for (const ord of state.orders) {
            const av = a[ord.col];
            const bv = b[ord.col];
            if (av === bv) continue;
            if (av === null || av === undefined) return ord.ascending ? 1 : -1;
            if (bv === null || bv === undefined) return ord.ascending ? -1 : 1;
            const cmp = av < bv ? -1 : 1;
            return ord.ascending ? cmp : -cmp;
          }
          return 0;
        });
      }

      if (state.rangeArgs) {
        const [from, to] = state.rangeArgs;
        matched = matched.slice(from, to + 1);
      } else if (state.limitCount !== null) {
        matched = matched.slice(0, state.limitCount);
      }

      const enriched = matched.map((r) => attachRelations(table, r, state.selectStr));

      if (state.singleMode === 'single') {
        if (enriched.length === 0) {
          return { data: null, error: { code: 'PGRST116', message: 'Not found' }, count: totalCount };
        }
        return { data: enriched[0], error: null, count: totalCount };
      }
      if (state.singleMode === 'maybeSingle') {
        return { data: enriched[0] || null, error: null, count: totalCount };
      }

      return {
        data: state.selectOpts.head ? null : enriched,
        error: null,
        count: totalCount
      };
    };

    const builder = {
      select(cols = '*', opts = {}) {
        if (state.mode === 'select') {
          state.selectStr = cols;
          state.selectOpts = opts || {};
        } else {
          state.selectStr = cols;
        }
        return builder;
      },
      insert(payload) {
        state.mode = 'insert';
        state.payload = payload;
        return builder;
      },
      update(payload) {
        state.mode = 'update';
        state.payload = payload;
        return builder;
      },
      upsert(payload, opts = {}) {
        state.mode = 'upsert';
        state.payload = payload;
        state.upsertOpts = opts || {};
        return builder;
      },
      delete() {
        state.mode = 'delete';
        return builder;
      },
      eq(col, val) { state.filters.push({ type: 'eq', col, val }); return builder; },
      neq(col, val) { state.filters.push({ type: 'neq', col, val }); return builder; },
      gt(col, val) { state.filters.push({ type: 'gt', col, val }); return builder; },
      gte(col, val) { state.filters.push({ type: 'gte', col, val }); return builder; },
      lt(col, val) { state.filters.push({ type: 'lt', col, val }); return builder; },
      lte(col, val) { state.filters.push({ type: 'lte', col, val }); return builder; },
      in(col, vals) { state.filters.push({ type: 'in', col, vals }); return builder; },
      like(col, val) { state.filters.push({ type: 'like', col, val }); return builder; },
      ilike(col, val) { state.filters.push({ type: 'ilike', col, val }); return builder; },
      not(col, op, val) { state.filters.push({ type: 'not', col, op, val }); return builder; },
      or(expr) { state.filters.push({ type: 'or', expr }); return builder; },
      order(col, opts = {}) {
        state.orders.push({ col, ascending: opts.ascending !== false });
        return builder;
      },
      range(from, to) { state.rangeArgs = [from, to]; return builder; },
      limit(n) { state.limitCount = n; return builder; },
      single() { state.singleMode = 'single'; return builder; },
      maybeSingle() { state.singleMode = 'maybeSingle'; return builder; },
      then(resolve, reject) {
        return execute().then(resolve, reject);
      }
    };

    return builder;
  }

  const issueSession = (user) => {
    const expiresIn = 3600;
    const expires_at = Math.floor(Date.now() / 1000) + expiresIn;
    const access_token = jwt.sign(
      { sub: user.id, email: user.email, role: user.app_metadata?.role || 'user' },
      MOCK_JWT_SECRET,
      { expiresIn }
    );
    const refresh_token = `mock-rt-${uuidv4()}`;
    store.sessions.set(refresh_token, user.id);
    return { access_token, refresh_token, expires_at };
  };

  const sanitizeUser = (u) => ({
    id: u.id,
    email: u.email,
    app_metadata: u.app_metadata,
    user_metadata: u.user_metadata,
    created_at: u.created_at
  });

  const auth = {
    async signUp({ email, password, options = {} }) {
      const normalizedEmail = String(email).trim().toLowerCase();
      if (store.authUsers.some((u) => u.email.toLowerCase() === normalizedEmail)) {
        return { data: { user: null, session: null }, error: { message: 'User already registered' } };
      }

      const meta = options.data || {};
      const role = meta.role || 'user';
      const fullName = meta.full_name || 'New User';
      const userId = uuidv4();
      const user = {
        id: userId,
        email: normalizedEmail,
        password_hash: bcrypt.hashSync(password, 8),
        app_metadata: { role },
        user_metadata: { full_name: fullName, role },
        created_at: nowIso()
      };
      store.authUsers.push(user);

      store.tables.profiles.push({
        id: userId,
        full_name: fullName,
        bio: null,
        avatar_url: null,
        role,
        reputation_score: 0,
        total_reviews: 0,
        created_at: nowIso(),
        updated_at: nowIso()
      });

      const session = issueSession(user);
      return { data: { user: sanitizeUser(user), session }, error: null };
    },

    async signInWithPassword({ email, password }) {
      const normalizedEmail = String(email).trim().toLowerCase();
      const user = store.authUsers.find((u) => u.email.toLowerCase() === normalizedEmail);
      if (!user || !bcrypt.compareSync(password, user.password_hash)) {
        return { data: { user: null, session: null }, error: { message: 'Invalid login credentials' } };
      }
      const session = issueSession(user);
      return { data: { user: sanitizeUser(user), session }, error: null };
    },

    async refreshSession({ refresh_token }) {
      const userId = store.sessions.get(refresh_token);
      if (!userId) {
        return { data: { session: null, user: null }, error: { message: 'Invalid refresh token' } };
      }
      const user = store.authUsers.find((u) => u.id === userId);
      if (!user) {
        return { data: { session: null, user: null }, error: { message: 'User not found' } };
      }
      store.sessions.delete(refresh_token);
      const session = issueSession(user);
      return { data: { session, user: sanitizeUser(user) }, error: null };
    },

    async resetPasswordForEmail() {
      return { data: {}, error: null };
    },

    async getUser(token) {
      if (!token || store.revokedTokens.has(token)) {
        return { data: { user: null }, error: { message: 'Invalid token' } };
      }
      try {
        const decoded = jwt.verify(token, MOCK_JWT_SECRET);
        const user = store.authUsers.find((u) => u.id === decoded.sub);
        if (!user) return { data: { user: null }, error: { message: 'User not found' } };
        return { data: { user: sanitizeUser(user) }, error: null };
      } catch (e) {
        return { data: { user: null }, error: { message: 'Invalid or expired token' } };
      }
    },

    admin: {
      async signOut(token) {
        if (token) store.revokedTokens.add(token);
        return { data: {}, error: null };
      },
      async listUsers() {
        return { data: { users: store.authUsers.map(sanitizeUser) }, error: null };
      },
      async getUserById(userId) {
        const user = store.authUsers.find((u) => u.id === userId);
        if (!user) return { data: { user: null }, error: { message: 'User not found' } };
        return { data: { user: sanitizeUser(user) }, error: null };
      },
      async updateUserById(userId, updates = {}) {
        const user = store.authUsers.find((u) => u.id === userId);
        if (!user) return { data: { user: null }, error: { message: 'User not found' } };
        if (updates.password) {
          user.password_hash = bcrypt.hashSync(updates.password, 8);
        }
        return { data: { user: sanitizeUser(user) }, error: null };
      }
    }
  };

  const storage = {
    from(bucket) {
      return {
        async upload(filePath, buffer) {
          store.storage.set(`${bucket}/${filePath}`, buffer);
          return { data: { path: filePath }, error: null };
        },
        async createSignedUrl(filePath) {
          return {
            data: { signedUrl: `/api/v1/mock-storage/${bucket}/${encodeURIComponent(filePath)}` },
            error: null
          };
        }
      };
    }
  };

  const rpc = async (fnName) => {
    if (fnName === 'generate_report_reference') {
      const yr = new Date().getFullYear();
      const count = store.tables.reports.filter((r) => String(r.reference_number).startsWith(`RPT-${yr}-`)).length;
      const seq = String(count + 1).padStart(5, '0');
      return { data: `RPT-${yr}-${seq}`, error: null };
    }
    return { data: null, error: { message: `Unknown RPC: ${fnName}` } };
  };

  const client = {
    from: (table) => makeQueryBuilder(table),
    auth,
    storage,
    rpc
  };

  return { supabaseAnon: client, supabaseAdmin: client };
}

module.exports = { createMockSupabase };
