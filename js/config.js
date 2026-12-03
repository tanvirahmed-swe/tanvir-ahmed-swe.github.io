/* =====================================================================
   Site configuration — connects the blog and admin panel to Supabase.

   Paste the two values from your Supabase project:
   Supabase dashboard → Project Settings → API (or "Data API"):
     - Project URL           → supabaseUrl
     - anon / public key     → supabaseAnonKey

   The anon key is MEANT to be public: it only allows what the database
   rules in supabase/setup.sql allow (everyone may read posts; only the
   admin account may write). Never put a password or the "service_role"
   key in this file.
   ===================================================================== */
window.SITE_CONFIG = {
  supabaseUrl: '',        // e.g. 'https://abcdefghijklmnop.supabase.co'
  supabaseAnonKey: '',    // e.g. 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9....'
  photoBucket: 'blog-photos',
};
