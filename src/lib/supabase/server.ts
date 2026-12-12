import { createServerClient, type CookieOptions } from "@supabase/ssr";
import {
  createClient as createSupabaseClient,
  type SupabaseClient,
} from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { getSupabaseEnv } from "./config";

let cachedServiceRoleClient: SupabaseClient | null = null;

export async function createClient() {
  const cookieStore = await cookies();
  const { url, anonKey } = getSupabaseEnv();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(
        cookiesToSet: { name: string; value: string; options: CookieOptions }[]
      ) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Called from a Server Component where setting cookies is a no-op.
        }
      },
    },
  });
}

/**
 * Server-only Supabase client using SUPABASE_SERVICE_ROLE_KEY (bypasses RLS
 * for admin-verified aggregate ledger & reconciliation queries).
 */
export function createServiceRoleClient(): SupabaseClient {
  if (cachedServiceRoleClient) {
    return cachedServiceRoleClient;
  }
  const { url, anonKey } = getSupabaseEnv();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() || anonKey;
  cachedServiceRoleClient = createSupabaseClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
  return cachedServiceRoleClient;
}
