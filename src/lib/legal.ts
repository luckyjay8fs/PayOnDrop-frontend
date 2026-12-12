export const LEGAL_META = {
  brand: "PayOnDrop",
  domain: "payondrop.com",
  jurisdiction: "International (Governed by the Laws of the Republic of Kenya)",
  lastUpdated: "December 2026",
  supportEmail: "support@payondrop.com",
  legalEmail: "legal@payondrop.com",
} as const;

export interface LegalSection {
  id: string;
  title: string;
  paragraphs: string[];
  bullets?: Array<{ label?: string; text: string }>;
}

export const TERMS_SECTIONS: LegalSection[] = [
  {
    id: "overview",
    title: "1.1 Overview & Role of PayOnDrop",
    paragraphs: [
      'PayOnDrop ("the Platform") is an automated, non-custodial software escrow and payment-link tool operated internationally via payondrop.com, powered by licensed Payment Service Provider Kopo Kopo (K2 Connect V2).',
      "PayOnDrop facilitates secure pay-on-delivery transactions between independent social-commerce sellers and buyers worldwide.",
    ],
    bullets: [
      {
        label: "Zero Dispute Mediation & Seller's Choice of Delivery",
        text: "PayOnDrop is strictly a technology provider. We are not a party to the sale, do not own or inspect any merchandise, do not manage or control how the seller delivers the order (courier, parcel, rider, or pickup — delivery method is solely the seller's choice), and do not mediate post-delivery disputes.",
      },
      {
        label: "Universal Accounts & Optional Guest Buyer Checkout",
        text: "Anyone — individuals, businesses, or organizations using any personal or company email — may create a PayOnDrop account to sell, manage local or international deliveries, and track purchases across separate Selling and Buying dashboards. Buyers may also check out as guests for privacy using their email address (for their 5-digit Release PIN and order link) and phone number.",
      },
      {
        label: "Optional Business / Storefront Showcase",
        text: "Businesses (such as hotels, restaurants, or retail shops) may optionally add a Business Name, Nature of Business, service description, and menu/catalog thumbnails to display on their payment links and buyer emails. PayOnDrop does not independently verify, endorse, or guarantee merchant business claims or hospitality/retail services.",
      },
    ],
  },
  {
    id: "fees",
    title: "1.2 Fees & Payment Processing",
    paragraphs: [
      "Payments are supported via M-Pesa STK Push, Airtel Money Push, and Visa / Mastercard (3D Secure). Mobile money checkouts are processed in Kenyan Shillings (KES), while international Card checkouts may be billed in any supported currency (Section 1.11) with underlying escrow ledger accounting maintained in KES. At checkout, the buyer pays a transparent breakdown:",
    ],
    bullets: [
      {
        label: "Item Price",
        text: "Set by the seller.",
      },
      {
        label: "Delivery Fee",
        text: "Set by the seller. Strictly non-refundable once the order is dispatched (except in confirmed non-delivery cases under Section 1.5).",
      },
      {
        label: "PayOnDrop Buyer Protection Fee",
        text: "KES 0 (Free) for items priced at KES 499 and below; 0.8% of the Item Price for items priced above KES 499. Covers automated escrow holding and PIN security and is non-refundable.",
      },
      {
        label: "Payment Processing Fee (Kopo Kopo)",
        text: "Passed through transparently at Kopo Kopo's standard collection rates on the order subtotal (Item Price + Delivery Fee): 0% up to KES 500; 0.55% for KES 501–36,364; KES 200 flat for KES 36,365+. This fee is non-refundable.",
      },
    ],
  },
  {
    id: "pin-confirmation",
    title: "1.3 Payment Confirmation, Seller Notification & 5-Digit Release PIN",
    paragraphs: [
      "When the buyer completes checkout, funds are held securely in PayOnDrop's Kopo Kopo escrow account until delivery is verified.",
    ],
    bullets: [
      {
        label: "Seller Dispatch Notification",
        text: "PayOnDrop immediately sends an automated email and dashboard notification (plus SMS where configured) confirming that funds are secured in escrow so the seller can dispatch the order using their chosen Courier / Delivery Method. The seller does not receive withdrawable cash until delivery is confirmed.",
      },
      {
        label: "Inspect Before Sharing 5-Digit PIN",
        text: "A unique one-time 5-digit Release PIN is sent to the buyer's email address (whether signed in or checking out as a guest) at zero SMS cost worldwide. The buyer must physically inspect the delivered order before sharing the 5-digit PIN to confirm order delivery.",
      },
      {
        label: "Finality of PIN Verification",
        text: "Sharing or entering the 5-digit PIN confirms full satisfaction with the item. Once verified, Item Price + Delivery Fee are immediately and irreversibly credited to the seller's in-app wallet. No post-PIN refunds or disputes are supported.",
      },
    ],
  },
  {
    id: "rejection",
    title: "1.4 Rejection on Delivery, Returns & Replacement Orders",
    paragraphs: [
      'If the buyer is not satisfied with the order upon inspection at delivery (and before sharing the 5-digit PIN), the buyer must tap "Reject Order on Delivery" on their order link, select a return/replacement preference, and submit a brief rejection reason (minimum 3 characters).',
      "Upon rejection, the seller is notified immediately via SMS and dashboard update, and the rejected order must be returned to the seller or designated delivery contact.",
    ],
    bullets: [
      {
        label: "Option A — Reject Completely & Refund",
        text: "100% of the Item Price is automatically refunded strictly to the buyer's original payment method (the M-Pesa number, Airtel Money number, or card used at checkout). 100% of the Delivery Fee is credited to the seller's in-app wallet.",
      },
      {
        label: "Option B — Request a Replacement Item (Same Order Number)",
        text: "If the buyer opts to receive another or replacement item instead of an immediate refund, 100% of the Item Price remains held safely in escrow under the same Order Number (POD-...) while the first Delivery Fee is credited to the seller. The buyer pays a new Delivery Fee (plus gateway processing fee) on the same order link to reactivate delivery and generate a fresh 5-digit Release PIN.",
      },
      {
        label: "Non-Refundable Fees",
        text: "On any rejected order, the original PayOnDrop Buyer Protection Fee (0.8% where applicable) and Kopo Kopo Payment Processing Fee remain non-refundable.",
      },
    ],
  },
  {
    id: "safety-net",
    title: '1.5 Delivery Window, "Order Not Delivered" Protection & PIN Validity',
    paragraphs: [
      "Every dispatched order includes a built-in 3-Part Safety Net to protect both buyers and sellers:",
    ],
    bullets: [
      {
        label: "24/7 Rolling Delivery Window (2h – 2 Weeks)",
        text: 'PayOnDrop operates 24 hours a day, 7 days a week across all timezones. When creating an escrow link, the seller selects an estimated delivery window between 2 hours (minimum) and 2 weeks / 336 hours (maximum) (e.g. 2 hours, 6 hours, 24-hour cycle / 1 day, 48 hours, 3 days, 1 week, or 2 weeks). Once the seller marks the order as dispatched, the live countdown runs continuously in 24-hour cycles (including nights, weekends, and holidays), and the buyer has that full window to inspect the order and either share the 5-digit Release PIN, tap "Reject Order on Delivery," or tap "Order Not Delivered."',
      },
      {
        label: "PIN Validity & 3-Attempt Lockout",
        text: "Your 5-digit Release PIN is a one-time code valid only while the order is active (paid_held, dispatched, or not_received within the grace period). PIN verification locks after 3 failed attempts to prevent brute-force guessing, and the PIN is permanently wiped once the order is completed, rejected, or refunded.",
      },
      {
        label: "Reporting Non-Delivery & Tiered Grace Period",
        text: 'If the order has not arrived, the buyer must tap "Order Not Delivered" before the seller-selected delivery window expires. This pauses automatic payout and grants the seller a tiered final grace period to complete delivery: 2 hours for 2–6 hour express orders, 6 hours for 7–23 hour orders, 12 hours for 24-hour to 1-week orders, and 24 hours for orders over 1 week up to 2 weeks. If no valid PIN is entered before the grace period expires, PayOnDrop automatically refunds 100% of Item Price + Delivery Fee back to the buyer\'s original payment method (Processing and Buyer Protection fees remain non-refundable).',
      },
      {
        label: "Auto-Release on Silence",
        text: 'Only if the full seller-selected delivery window passes without the buyer entering the PIN, rejecting the order, or tapping "Order Not Delivered" will the system assume successful delivery and release held funds to the seller\'s in-app wallet.',
      },
    ],
  },
  {
    id: "disbursements",
    title: "1.6 Fund Disbursement, Buyer Refunds & Seller Withdrawals",
    paragraphs: [
      "Cleared seller earnings sit in the seller's PayOnDrop in-app wallet for on-demand withdrawal via M-Pesa, Airtel Money, or Card / Bank. Buyer refunds are always returned strictly to the original checkout payment method and are not held as withdrawable buyer wallet cash.",
    ],
    bullets: [
      {
        label: "Minimum Withdrawal",
        text: "KES 100 per withdrawal request.",
      },
      {
        label: "Withdrawal Fee",
        text: "Outbound withdrawals incur Kopo Kopo's standard KES 50 flat transfer fee, automatically deducted from the withdrawn amount (e.g. withdrawing KES 2,200 sends KES 2,150 net).",
      },
      {
        label: "Transfer Speed & Limits",
        text: "Withdrawals are processed via Kopo Kopo's K2 Connect API (up to KES 250,000 per single transfer), subject to mobile network and banking availability.",
      },
    ],
  },
  {
    id: "prohibited",
    title: "1.7 Prohibited Items, Mandatory Item Photos & Acceptable Use",
    paragraphs: [
      "You may not use PayOnDrop to sell, purchase, or deliver illegal goods, weapons, narcotics, counterfeit merchandise, stolen property, or regulated financial instruments. PayOnDrop reserves the right to suspend accounts, deactivate links, or hold funds pending review for suspected fraud or prohibited items.",
    ],
    bullets: [
      {
        label: "Mandatory Visible Item Photos",
        text: "Before generating any PayOnDrop escrow link, sellers must upload at least one clear, accurate, and unedited photograph of the actual item(s) being sold and attest that the listing complies with this Prohibited Items Policy. Any optional Business Showcase or menu/catalog thumbnails must also comply with this policy.",
      },
      {
        label: "Visual Audit & Misrepresentation",
        text: "Uploaded item photos are permanently attached to the order audit record for buyer pre-payment inspection, doorstep verification, and PayOnDrop Admin compliance spot-checks. Using fake, stock, or misleading images to conceal prohibited items results in immediate link deactivation and account suspension.",
      },
      {
        label: "Lawful Cooperation",
        text: "PayOnDrop may review order photos and audit logs to resolve disputes or comply with lawful regulatory and law-enforcement requests where illegal activity is suspected.",
      },
    ],
  },
  {
    id: "liability",
    title: "1.8 Limitation of Liability, Chargebacks & Service Availability",
    paragraphs: [
      "PayOnDrop depends on third-party infrastructure including Safaricom M-Pesa, Airtel Money, Kopo Kopo, card networks (Visa/Mastercard), cloud/email providers, and banking partners. PayOnDrop is not liable for delays, failed callbacks, or service interruptions caused by telco, banking, or payment-network outages.",
      "For international card chargebacks or payment disputes, PayOnDrop provides timestamped audit records (item photos, dispatch logs, email PIN delivery confirmations, and delivery-window timers) to payment processors and reserves the right to offset or recover verified fraudulent chargebacks.",
      "To the maximum extent permitted by applicable law, PayOnDrop's aggregate liability for any claim is limited to the platform fees collected on the relevant order. Nothing in these Terms limits non-waivable statutory consumer rights where prohibited by local law.",
    ],
  },
  {
    id: "governing-law",
    title: "1.9 Governing Law, Amicable Resolution & International Users",
    paragraphs: [
      "Before initiating formal proceedings, both parties agree to contact support@payondrop.com or legal@payondrop.com for good-faith resolution. Subject to mandatory consumer-protection laws that apply in your country of residence, these Terms & Conditions are governed by and construed in accordance with the laws of the Republic of Kenya.",
    ],
  },
  {
    id: "audit-records",
    title: "1.10 Order Numbers, Synchronized Timers & Audit Records",
    paragraphs: [
      "Every transaction is permanently tracked by a unique PayOnDrop Order Number (POD-...) and payment gateway reference, with synchronized seller-selected delivery windows (2 hours to 2 weeks) and tiered grace timers (2h, 6h, 12h, or 24h) plus immutable timestamps visible across the Buyer page, Seller dashboard, and PayOnDrop Admin records for transparent complaint and refund verification.",
    ],
  },
  {
    id: "multi-currency",
    title: "1.11 Multi-Currency Card Payments & FX Refunds",
    paragraphs: [
      "International Buyers paying by credit or debit card may select any supported billing currency (including KES, USD, EUR, GBP, CAD, AUD, AED, ZAR, UGX, TZS, and NGN). PayOnDrop displays the converted total and locked exchange rate at checkout while maintaining the underlying escrow ledger in Kenyan Shillings (KES).",
      "If a multi-currency card order is rejected on delivery or auto-refunded after the applicable grace period (2h, 6h, 12h, or 24h), the eligible refund is returned in the Buyer's original card billing currency using the order's recorded exchange rate (or card-issuer conversion where applicable). Card-issuer foreign transaction fees, if any, are governed by the Buyer's issuing bank.",
    ],
  },
  {
    id: "global-compliance",
    title: "1.12 Global Eligibility, Taxes & Local Compliance",
    paragraphs: [
      "You must be at least 18 years old (or the legal age of majority in your jurisdiction) to use PayOnDrop, and you may not use the Platform in violation of applicable international trade sanctions, export controls, or anti-money-laundering (AML) laws.",
      "Buyers and sellers are solely responsible for complying with local consumer, shipping, customs/import duty, VAT, and tax obligations in their respective countries.",
    ],
  },
];

export const PRIVACY_SECTIONS: LegalSection[] = [
  {
    id: "data-collect",
    title: "2.1 Data We Collect (Global Privacy Standards)",
    paragraphs: [
      "PayOnDrop is committed to protecting your personal data worldwide in alignment with international privacy frameworks, including the EU/UK GDPR, California CCPA/CPRA, the Kenya Data Protection Act, 2019, and equivalent global data-protection laws.",
    ],
    bullets: [
      {
        label: "Contact & Payment Details",
        text: "International and local phone numbers for buyers, sellers, and designated delivery contacts, plus seller payout details (M-Pesa, Airtel Money, or Card/Bank destination).",
      },
      {
        label: "Seller & Optional Business Profile Data",
        text: "Names, email addresses, and optional Business / Storefront Showcase details (business name, nature of business, service note, and menu/catalog thumbnails) provided by sellers.",
      },
      {
        label: "Order & Audit Data",
        text: "Item descriptions, mandatory item photos uploaded by sellers, compliance attestations, pricing, payment references, rejection reasons, and timestamped order events.",
      },
    ],
  },
  {
    id: "data-use",
    title: "2.2 Legal Bases & How We Use Your Data",
    paragraphs: [
      "We process your personal data strictly on lawful bases — contractual necessity (operating escrow and delivery verification), legal/AML/anti-fraud obligations, and legitimate interest in platform security:",
    ],
    bullets: [
      {
        label: "Payment Processing & Refunds",
        text: "Initiating checkout payments, processing seller withdrawals, and routing buyer refunds strictly back to the original payment method via Kopo Kopo.",
      },
      {
        label: "Transactional Alerts & 5-Digit Release PINs",
        text: "Sending automated email notifications (5-digit Release PINs to the buyer's email address—signed-in or guest—live delivery-window and tiered grace timer alerts, and seller escrow confirmations) and optional SMS alerts for local delivery coordination.",
      },
      {
        label: "Audit Trail & Safety Compliance",
        text: "Maintaining an immutable log of order events and seller-uploaded item photos to enforce the seller-selected delivery window (2h–2 weeks), tiered grace period (2h, 6h, 12h, or 24h), doorstep rejection rules, and prohibited-items compliance.",
      },
    ],
  },
  {
    id: "security-sharing",
    title: "2.3 Data Security, Cross-Border Transfers & Retention",
    paragraphs: [
      "We apply strict technical safeguards to protect transaction integrity and user privacy across borders:",
    ],
    bullets: [
      {
        label: "No Selling of Personal Data",
        text: "We never sell, rent, or trade your phone numbers, email addresses, or personal data to marketers, data brokers, or third parties.",
      },
      {
        label: "PIN Encryption & Data Retention",
        text: "Your 5-digit Release PIN is stored exclusively as a cryptographic SHA-256 hash and is permanently wiped from the database once the order is completed, rejected, or refunded. Financial ledger records and order-photo audit logs are retained only as long as required for fraud prevention, chargeback defense, and statutory tax/accounting laws.",
      },
      {
        label: "Cross-Border Infrastructure Partners",
        text: "To serve buyers and sellers globally, data is encrypted in transit (TLS) and processed only with essential infrastructure partners — Supabase (database & auth), Kopo Kopo (payment processing & payouts), and transactional email/SMS providers — strictly as needed to complete your transaction.",
      },
    ],
  },
  {
    id: "cookies",
    title: "2.4 Cookies & Session Storage",
    paragraphs: [
      "PayOnDrop uses strictly necessary authentication cookies (via Supabase Auth) and local UI preference storage (such as theme and currency display) to keep the Platform functional and secure. We do not use third-party advertising or cross-site behavioral tracking cookies.",
    ],
  },
  {
    id: "rights-contact",
    title: "2.5 Your Global Privacy Rights",
    paragraphs: [
      "Regardless of your country or region, you have the right to request access to, correction of, export (portability) of, restriction/objection to processing of, or deletion of your personal data, subject to mandatory financial ledger, AML, and fraud-prevention retention requirements. You also have the right to lodge a complaint with your local data protection authority. For privacy inquiries or data requests, contact us at support@payondrop.com or legal@payondrop.com.",
    ],
  },
];

export const HOW_IT_WORKS_STEPS = [
  {
    step: "Step 1: Pay Safely via Checkout Link",
    body: "The seller sends you a PayOnDrop checkout link showing the item photo, item price, and delivery fee. You pay via M-Pesa, Airtel Money, or Card. Your money is held safely in escrow — the seller gets an instant notification confirming payment is secured so they can dispatch your order, but cannot withdraw the cash yet.",
  },
  {
    step: "Step 2: Receive & Inspect Your Order",
    body: "The seller dispatches your order using their chosen Courier / Delivery Method, and you receive a secret 5-digit Release PIN in your signed-in email plus the live delivery countdown (2 hours minimum up to 2 weeks maximum, set by the seller). When your order arrives, open the package and inspect the item thoroughly while keeping your PIN private.",
  },
  {
    step: "Step 3: Release, Reject, or Report Non-Delivery",
    body: "Happy with the order? Share your 5-digit PIN upon delivery to release funds to the seller. Not what you ordered? Keep your PIN secret, tap 'Reject Order on Delivery', return the order, and choose either an automatic refund of the Item Price or a replacement order (new delivery fee + 0.8% protection fee apply). Order never arrived? Tap 'Order Not Delivered' before the delivery window ends for a final seller grace period (2h, 6h, 12h, or 24h based on the delivery window) and automatic full refund if still undelivered.",
  },
] as const;
