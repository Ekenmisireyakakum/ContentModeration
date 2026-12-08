const { createClient } = require('@supabase/supabase-js');
const { createMockSupabase } = require('./mockSupabase');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const isValidSupabaseUrl = (val) => {
  if (!val || typeof val !== 'string') return false;
  if (!/^https?:\/\/.+/i.test(val.trim())) return false;
  if (val.includes('your_supabase') || val.includes('your-project')) return false;
  return true;
};

const isRealKey = (val) => {
  if (!val || typeof val !== 'string') return false;
  const trimmed = val.trim();
  return trimmed.length > 0 && !trimmed.startsWith('your_');
};

let supabaseAnon;
let supabaseAdmin;

if (isValidSupabaseUrl(supabaseUrl) && isRealKey(supabaseAnonKey) && isRealKey(supabaseServiceRoleKey)) {
  try {
    // Client for user-facing operations (acts with the publishable/anon key)
    supabaseAnon = createClient(supabaseUrl.trim(), supabaseAnonKey.trim());

    // Admin client with the service role key — bypasses RLS, privileged operations only
    supabaseAdmin = createClient(supabaseUrl.trim(), supabaseServiceRoleKey.trim(), {
      auth: {
        autoRefreshToken: false,
        persistSession: false
      }
    });
  } catch (err) {
    console.warn('[AI Studio] Failed to initialize Supabase client, falling back to in-memory stub:', err.message);
    ({ supabaseAnon, supabaseAdmin } = createMockSupabase());
  }
} else {
  console.warn('[AI Studio] Supabase env vars not configured (or placeholder values) — using in-memory Supabase stub');
  ({ supabaseAnon, supabaseAdmin } = createMockSupabase());
}

module.exports = { supabaseAnon, supabaseAdmin };
