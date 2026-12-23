/* Leave empty = DEMO MODE (simulated data, no login).
   For the real database, paste your Supabase Project URL and ANON (publishable) key.
   The anon key is safe to publish because supabase/schema.sql turns on Row Level Security.
   NEVER paste the service_role / secret key here. */
window.CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: '',
  TARIFF_EGP_PER_KWH: 2.0   // an assumption: change to the official tariff you cite
};
