// Public settings only. The publishable key is safe in a web page: row-level security protects the data.
// Legacy Studio lives at apsframes12.github.io/legacy-studio/, the same address as Legacy ARM and ProgramFit,
// so one sign-in works across all three.
export const SUPABASE_URL = 'https://vjfmgwshksvrwzeufgtf.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_EQAbk-kvdyF48vTxjY6bdA_fvrD7hY8';
export const ARM_URL = '../legacy-crm/';
export const PF_URL = '../programfit/';
export const V = '1';

// Google Drive (optional). Public IDs from a free Google Cloud project, restricted to apsframes12.github.io.
// Setup steps are in the README. Leave empty and the Drive buttons explain how to turn it on.
export const GOOGLE = { clientId: '', apiKey: '' };
