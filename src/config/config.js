/**
 * CastipIn Configuration
 * NOTE: The anon key is a public key intended for browser usage.
 * NEVER place the service_role key here!
 */
export const config = {
  // Replace with your real Supabase project URL and anon public key:
  SUPABASE_URL: "https://your-project-id.supabase.co",
  SUPABASE_ANON_KEY: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.dummy_anon_key",

  // WhatsApp destination number (international format without '+' or leading '0', e.g., '6281234567890')
  WHATSAPP_PHONE: "6281234567890",

  // Storage bucket name
  STORAGE_BUCKET: "item-images"
};

// Global backward compatibility
if (typeof window !== "undefined") {
  window.CASTIPIN_CONFIG = config;
}

export default config;
