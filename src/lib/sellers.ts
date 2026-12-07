import type { SupabaseClient, User } from "@supabase/supabase-js";

/**
 * Ensures a public.profiles row exists for the signed-in user.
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
    const fullName =
      typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : null;

    await supabase
      .from("profiles")
      .upsert(
        { id: user.id, full_name: fullName, mpesa_phone: phone },
        { onConflict: "id", ignoreDuplicates: true }
      );
  } catch {
    // Non-fatal: profile creation should never block sign-in.
  }
}
