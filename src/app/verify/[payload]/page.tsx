import React, { Suspense } from "react";
import VerificationView from "../VerificationView";

export const metadata = {
  title: "التحقق من الوثيقة | منظومة هويتي",
  description: "التحقق من صحة وسريان الوثيقة الرسمية عبر منظومة هويتي",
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
        <div className="hw-canvas min-h-screen flex items-center justify-center p-6 font-arabic">
          <div className="hw-glass-card rounded-xl px-7 py-5 flex items-center gap-3 text-sm font-bold text-[#163D42] dark:text-[#F1F6F4]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#147A77] animate-ping" />
            <span>جاري التحقق من الوثيقة...</span>
          </div>
        </div>
      }
    >
      <VerificationView initialPayload={safeDecodePayload(payload)} />
    </Suspense>
  );
}
