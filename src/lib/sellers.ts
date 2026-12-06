import type { SupabaseClient, User } from "@supabase/supabase-js";

/**
 * Ensures a public.sellers profile row exists for the signed-in user.
 * Safe to call repeatedly; failures (e.g. table not yet created) are ignored.
 */
export async function ensureSellerProfile(
  supabase: SupabaseClient,
  user: User
): Promise<void> {
  try {
    const phone =
      typeof user.user_metadata?.phone === "string"
        ? user.user_metadata.phone
        : null;

    await supabase
      .from("sellers")
      .upsert(
        { id: user.id, email: user.email ?? null, phone },
        { onConflict: "id", ignoreDuplicates: true }
      );
  } catch {
    // Non-fatal: profile creation should never block sign-in.
  }
}
