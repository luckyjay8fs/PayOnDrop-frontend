import type { Metadata } from "next";
import { LegalDocumentLayout } from "@/components/LegalDocumentLayout";
import { PRIVACY_SECTIONS } from "@/lib/legal";

export const metadata: Metadata = {
  title: "Privacy Policy | PayOnDrop",
  description:
    "PayOnDrop Privacy Policy in compliance with the Kenya Data Protection Act, 2019.",
};

export default function PrivacyPage() {
  return (
    <LegalDocumentLayout
      activeTab="privacy"
      title="Privacy Policy"
      subtitle="How PayOnDrop collects, protects, and uses transaction data in compliance with the Kenya Data Protection Act, 2019."
      sections={PRIVACY_SECTIONS}
    />
  );
}
