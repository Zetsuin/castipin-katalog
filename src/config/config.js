/**
 * CastipIn Configuration
 * NOTE: The anon key is a public key intended for browser usage.
 * NEVER place the service_role key here!
 */
export const config = {
  // Supabase project URL and anon public key (safe for browser usage):
  SUPABASE_URL: import.meta.env?.VITE_SUPABASE_URL || "https://vvxayqicqhnygirtaemt.supabase.co",
  SUPABASE_ANON_KEY: import.meta.env?.VITE_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InZ2eGF5cWljcWhueWdpcnRhZW10Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTc1OTM3NjIsImV4cCI6MjExMzE2OTc2Mn0.84fOR7rHfMDoSoltR9Z3dIJJYlUaczNokRiJJ44OQlc",

  // WhatsApp destination number (international format without '+' or leading '0', e.g., '6281234567890')
  WHATSAPP_PHONE: import.meta.env?.VITE_WHATSAPP_PHONE || "6282221737350",

  // Storage bucket name
  STORAGE_BUCKET: import.meta.env?.VITE_STORAGE_BUCKET || "item-images"
};

// Global backward compatibility
if (typeof window !== "undefined") {
  window.CASTIPIN_CONFIG = config;
}

export default config;
