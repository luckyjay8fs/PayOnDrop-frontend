import { createServiceRoleClient } from "@/lib/supabase/server";

export interface EmailResult {
  ok: boolean;
  mode: "live" | "mock";
  to: string;
  id?: string;
  error?: string;
}

export async function resolveRegisteredUserEmail(
  serviceClient: ReturnType<typeof createServiceRoleClient>,
  userId: string | null | undefined
): Promise<string | null> {
  if (!userId) return null;
  try {
    const { data, error } = await serviceClient.auth.admin.getUserById(userId);
    if (error || !data.user?.email) return null;
    return data.user.email;
  } catch {
    return null;
  }
}

export async function sendServerEmail(params: {
  to: string;
  subject: string;
  text: string;
}): Promise<EmailResult> {
  const useMockGateway =
    (process.env.USE_MOCK_GATEWAY ?? "true").trim().toLowerCase() === "true";
  const resendKey = process.env.RESEND_API_KEY?.trim() ?? "";
  const emailFrom =
    process.env.EMAIL_FROM?.trim() || "PayOnDrop <notifications@payondrop.com>";

  if (useMockGateway || !resendKey) {
    console.log(
      `[MOCK EMAIL -> ${params.to}] Subject: ${params.subject} | ${params.text}`
    );
    return {
      ok: true,
      mode: "mock",
      to: params.to,
      id: `mock_email_${Date.now()}`,
    };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${resendKey}`,
      },
      body: JSON.stringify({
        from: emailFrom,
        to: [params.to],
        subject: params.subject,
        text: params.text,
      }),
    });

    const data = (await res.json()) as { id?: string; message?: string };
    if (!res.ok) {
      return {
        ok: false,
        mode: "live",
        to: params.to,
        error: data.message ?? `Email HTTP ${res.status}`,
      };
    }

    return {
      ok: true,
      mode: "live",
      to: params.to,
      id: data.id,
    };
  } catch (err) {
    return {
      ok: false,
      mode: "live",
      to: params.to,
      error: err instanceof Error ? err.message : "Failed to send email.",
    };
  }
}
