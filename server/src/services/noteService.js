const { supabaseAdmin } = require('../config/supabase');
const { notFound, internal } = require('../utils/errors');

/**
 * Return visible notes for a report, ordered by helpfulness descending.
 */
const getNotes = async (reportId, { page = 1, limit = 20 } = {}) => {
  const parsedPage = Math.max(parseInt(page, 10) || 1, 1);
  const parsedLimit = Math.min(parseInt(limit, 10) || 20, 100);
  const from = (parsedPage - 1) * parsedLimit;

  const { data, error, count } = await supabaseAdmin
    .from('community_notes')
    .select(
      'id, report_id, author_id, content, sources, helpful_count, not_helpful_count, status, created_at, updated_at, profiles(full_name)',
      { count: 'exact' }
    )
    .eq('report_id', reportId)
    .eq('status', 'visible')
    .order('helpful_count', { ascending: false })
    .range(from, from + parsedLimit - 1);

  if (error) throw internal(error.message || 'Failed to fetch notes');

  return {
    notes: data || [],
    total: count || 0,
    page: parsedPage,
    limit: parsedLimit
  };
};

/**
 * Insert a new community note and return the created row.
 */
const createNote = async ({ authorId, reportId, content, sources }) => {
  const { data, error } = await supabaseAdmin
    .from('community_notes')
    .insert({
      author_id: authorId,
      report_id: reportId,
      content,
      sources: sources || null
    })
    .select()
    .single();

  if (error) throw internal(error.message || 'Failed to create note');
  return data;
};

/**
 * Update a note's content and/or sources.
 * Throws 404 when the note does not exist or the caller is not the author.
 */
const updateNote = async (noteId, authorId, { content, sources }) => {
  const updates = {};
  if (content !== undefined) updates.content = content;
  if (sources !== undefined) updates.sources = sources;

  const { data, error } = await supabaseAdmin
    .from('community_notes')
    .update(updates)
    .eq('id', noteId)
    .eq('author_id', authorId)
    .select()
    .single();

  if (error || !data) {
    throw notFound('Note not found or you do not own this note');
  }
  return data;
};

/**
 * Upsert a note rating (helpful / not_helpful) for a user, then
 * recalculate both counters on the community_notes row.
 */
const rateNote = async (noteId, userId, rating) => {
  const { error: upsertError } = await supabaseAdmin
    .from('note_ratings')
    .upsert(
      { note_id: noteId, user_id: userId, rating },
      { onConflict: 'note_id,user_id' }
    );

  if (upsertError) throw internal(upsertError.message || 'Failed to rate note');

  // Recalculate counts from source of truth
  const { data: ratings, error: countError } = await supabaseAdmin
    .from('note_ratings')
    .select('rating')
    .eq('note_id', noteId);

  if (countError) throw internal(countError.message || 'Failed to recalculate note ratings');

  const helpful = (ratings || []).filter((r) => r.rating === 'helpful').length;
  const notHelpful = (ratings || []).filter((r) => r.rating === 'not_helpful').length;

  const { error: updateError } = await supabaseAdmin
    .from('community_notes')
    .update({ helpful_count: helpful, not_helpful_count: notHelpful })
    .eq('id', noteId);

  if (updateError) throw internal(updateError.message || 'Failed to update note counts');

  return { note_id: noteId, helpful_count: helpful, not_helpful_count: notHelpful };
};

module.exports = { getNotes, createNote, updateNote, rateNote };
