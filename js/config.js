// Power Guard Configuration
window.CONFIG = {
  SUPABASE_URL: 'https://pzuxakllbowkkidgxyyk.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_06a6CvMf8UFLcjAhn8-XEQ_ecIqJCbR',
  TARIFF_EGP_PER_KWH: 2.0
};

  // Secret role codes for instant frontend demo mode (mirrored in supabase/schema.sql)
  ACCESS_CODES: {
    INSPECTOR: 'PG-INSP-2026',
    ENGINEER: 'PG-ENG-2026'
  },

  // Sustainability constants (Egypt grid estimate, prototype only)
  CO2_KG_PER_KWH: 0.40,
  EGP_PER_KWH: 2.00,
  BASELINE_DAYS: 30,
  RECENT_DAYS: 14,
  ALERT_THRESHOLD_PCT: 3.5
};
