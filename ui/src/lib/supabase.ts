import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

let client: SupabaseClient | null = null;

/**
 * Browser Supabase client for the staff dashboard, or null when Fixzeo.Admin/ui/.env.local is missing.
 * Uses the publishable key: what staff may change is decided by the database (RLS and staff-only
 * functions), never by this app.
 */
export function getSupabase(): SupabaseClient | null {
  if (!url || !key) return null;
  client ??= createClient(url, key, {
    auth: { persistSession: true, storageKey: "fixzeo-admin-auth" },
  });
  return client;
}

/** Staff roles come from app_metadata.roles, set on the server only. */
export function isStaff(
  appMetadata: Record<string, unknown> | undefined,
): boolean {
  const roles = appMetadata?.roles;
  return (
    Array.isArray(roles) && (roles.includes("admin") || roles.includes("ops"))
  );
}
