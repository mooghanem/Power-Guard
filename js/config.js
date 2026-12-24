/* Leave empty = DEMO MODE (simulated data, no login).
   For the real database, paste your Supabase Project URL and ANON (publishable) key.
   The anon key is safe to publish because supabase/schema.sql turns on Row Level Security.
   NEVER paste the service_role / secret key here. */
window.CONFIG = {
  SUPABASE_URL: 'https://pzuxakllbowkkidgxyyk.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_06a6CvMf8UFLcjAhn8-XEQ_ecIqJCbR',
  TARIFF_EGP_PER_KWH: 2.0,  // an assumption: change to the official tariff you cite
  CO2_KG_PER_KWH: 0.40      // Egypt grid, IEA 2025 figure
};
