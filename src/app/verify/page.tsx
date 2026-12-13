import React, { Suspense } from "react";
import VerificationView from "./VerificationView";

export const metadata = {
  title: "التحقق من صحة الوثائق الرسمية | منظومة هويتي",
  description: "بوابة التحقق من صحة وسريان الوثائق الصادرة عن منظومة هويتي",
};

interface VerifyPageProps {
  searchParams: Promise<{ payload?: string }>;
}

export default async function VerifyPage({ searchParams }: VerifyPageProps) {
  const params = await searchParams;
  return (
    <Suspense
      fallback={
        <div className="hw-canvas min-h-screen flex items-center justify-center p-6 font-arabic">
          <div className="hw-glass-card rounded-xl px-7 py-5 flex items-center gap-3 text-sm font-bold text-[#163D42] dark:text-[#F1F6F4]">
            <span className="w-2.5 h-2.5 rounded-full bg-[#147A77] animate-ping" />
            <span>جاري التحميل...</span>
          </div>
        </div>
      }
    >
      <VerificationView initialPayload={params.payload} />
    </Suspense>
  );
}
