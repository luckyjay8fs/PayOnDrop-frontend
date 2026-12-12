import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "PayOnDrop — Secure Pay-on-Delivery Escrow";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          background:
            "linear-gradient(135deg, #F8FAFC 0%, #ECFDF5 55%, #FFFFFF 100%)",
          fontFamily: "system-ui, -apple-system, sans-serif",
          padding: "48px",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            width: "152px",
            height: "152px",
            borderRadius: "40px",
            background: "linear-gradient(135deg, #10B981 0%, #059669 52%, #0F172A 100%)",
            boxShadow: "0 20px 50px rgba(5, 150, 105, 0.25)",
          }}
        >
          <svg width="104" height="104" viewBox="0 0 64 64" fill="none">
            <circle cx="32" cy="30" r="22" fill="#FFFFFF" />
            <path
              d="M32 17 44 23.5v13L32 43 20 36.5v-13L32 17Z"
              stroke="#0F172A"
              strokeWidth="2.6"
              strokeLinejoin="round"
              fill="#ECFDF5"
            />
            <path
              d="M20 23.5 32 30l12-6.5M32 30v13"
              stroke="#0F172A"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="42" cy="19" r="7" fill="#059669" stroke="#FFFFFF" strokeWidth="2" />
            <path
              d="m38.8 19.2 2.2 2.2 4.2-4.4"
              stroke="#FFFFFF"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>

        <div
          style={{
            display: "flex",
            marginTop: "28px",
            fontSize: "76px",
            fontWeight: 900,
            letterSpacing: "-0.03em",
          }}
        >
          <span style={{ color: "#0F172A" }}>Pay</span>
          <span style={{ color: "#059669" }}>OnDrop</span>
        </div>

        <div
          style={{
            marginTop: "12px",
            fontSize: "24px",
            fontWeight: 700,
            letterSpacing: "0.2em",
            color: "#475569",
          }}
        >
          SECURE PAY-ON-DELIVERY ESCROW
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "12px",
            marginTop: "32px",
            padding: "12px 26px",
            borderRadius: "999px",
            backgroundColor: "#0F172A",
            color: "#FFFFFF",
            fontSize: "22px",
            fontWeight: 700,
          }}
        >
          <span>payondrop.com</span>
          <span style={{ color: "#34D399" }}>•</span>
          <span style={{ color: "#A7F3D0" }}>Verified 5-Digit Release PIN</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
