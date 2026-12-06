export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const isConfigured =
    Boolean(url && anonKey) &&
    !url?.includes("your-project.supabase.co") &&
    anonKey !== "your-anon-key" &&
    anonKey !== "your-publishable-key";

  return {
    url: url ?? "",
    anonKey: anonKey ?? "",
    isConfigured,
  };
}
