import React, { Suspense } from "react";
import VerificationView from "../VerificationView";

export const metadata = {
  title: "التحقق من الوثيقة | منظومة هويتي",
  description:
    "التحقق المباشر من صحة وسريان الوثيقة الرسمية عبر منظومة هويتي الوطنية الموحدة",
};

interface VerifyPayloadPageProps {
  params: Promise<{ payload: string }>;
}

function safeDecodePayload(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export default async function VerifyPayloadPage({
  params,
}: VerifyPayloadPageProps) {
  const { payload } = await params;
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FBFBF8] flex items-center justify-center text-sm font-semibold text-[#456A6D] font-arabic">
          جاري التحقق من الوثيقة...
        </div>
      }
    >
      <VerificationView initialPayload={safeDecodePayload(payload)} />
    </Suspense>
  );
}
