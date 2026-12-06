import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const cronSecret = process.env.CRON_SECRET?.trim();
  if (cronSecret) {
    const authHeader = request.headers.get("authorization") ?? "";
    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";
  const headers: HeadersInit = {};
  if (cronSecret) {
    headers.Authorization = `Bearer ${cronSecret}`;
  }

  try {
    const res = await fetch(`${apiUrl}/api/cron/auto-release`, {
      method: "POST",
      headers,
      cache: "no-store",
    });

    const payload = await res.json();
    return NextResponse.json(payload, { status: res.status });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to reach backend auto-release cron endpoint.",
      },
      { status: 502 }
    );
  }
}
