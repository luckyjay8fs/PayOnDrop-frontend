export interface SmsResult {
  ok: boolean;
  mode: "live" | "mock";
  to: string;
  messageId?: string;
  error?: string;
}

export async function sendServerSms(
  phone254: string,
  message: string
): Promise<SmsResult> {
  const to = phone254.startsWith("+") ? phone254 : `+${phone254}`;
  const useMockGateway =
    (process.env.USE_MOCK_GATEWAY ?? "true").trim().toLowerCase() === "true";
  const apiKey = process.env.AT_API_KEY?.trim() ?? "";
  const username = process.env.AT_USERNAME?.trim() || "sandbox";
  const senderId = process.env.AT_SENDER_ID?.trim() ?? "";
  const baseUrlOverride = process.env.AT_BASE_URL?.trim() ?? "";

  if (useMockGateway || !apiKey) {
    console.log(`[MOCK SMS -> ${to}] ${message}`);
    return {
      ok: true,
      mode: "mock",
      to,
      messageId: `mock_sms_${Date.now()}`,
    };
  }

  const baseUrl = baseUrlOverride
    ? baseUrlOverride.replace(/\/$/, "")
    : username === "sandbox"
      ? "https://api.sandbox.africastalking.com"
      : "https://api.africastalking.com";

  const params = new URLSearchParams({
    username,
    to,
    message,
  });
  if (senderId) {
    params.set("from", senderId);
  }

  try {
    const res = await fetch(`${baseUrl}/version1/messaging`, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
        apiKey,
      },
      body: params.toString(),
    });

    const data = (await res.json()) as {
      SMSMessageData?: {
        Message?: string;
        Recipients?: Array<{
          statusCode?: number;
          status?: string;
          messageId?: string;
        }>;
      };
    };

    const recipient = data.SMSMessageData?.Recipients?.[0];
    const ok =
      res.ok &&
      Boolean(recipient) &&
      (recipient?.statusCode === 101 ||
        recipient?.statusCode === 100 ||
        recipient?.status?.toLowerCase() === "success");

    if (!ok) {
      return {
        ok: false,
        mode: "live",
        to,
        error:
          recipient?.status ??
          data.SMSMessageData?.Message ??
          `Africa's Talking HTTP ${res.status}`,
      };
    }

    return {
      ok: true,
      mode: "live",
      to,
      messageId: recipient?.messageId,
    };
  } catch (err) {
    return {
      ok: false,
      mode: "live",
      to,
      error: err instanceof Error ? err.message : "Failed to send SMS",
    };
  }
}
