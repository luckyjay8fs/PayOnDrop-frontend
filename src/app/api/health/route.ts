import { NextResponse } from "next/server";
import { getSupabaseEnv } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const { isConfigured } = getSupabaseEnv();
  if (!isConfigured) {
    return NextResponse.json(
      { ok: false, db: "unconfigured", error: "Supabase env vars missing." },
      { status: 500 }
    );
  }

  try {
    const supabase = await createClient();
    const { error } = await supabase.from("orders").select("id").limit(1);

    if (error) {
      return NextResponse.json(
        { ok: false, db: "error", error: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ ok: true, db: "connected" });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        db: "error",
        error: err instanceof Error ? err.message : "Database check failed.",
      },
      { status: 500 }
    );
  }
}
