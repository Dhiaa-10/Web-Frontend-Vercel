import React, { Suspense } from "react";
import VerificationView from "./VerificationView";

export const metadata = {
  title: "التحقق من صحة الوثائق الرسمية | منظومة هويتي",
  description:
    "بوابة التحقق الفوري من صحة وسريان الوثائق الرسمية الصادرة عن منظومة هويتي الوطنية الموحدة",
};

interface VerifyPageProps {
  searchParams: Promise<{ payload?: string }>;
}

export default async function VerifyPage({ searchParams }: VerifyPageProps) {
  const params = await searchParams;
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FBFBF8] flex items-center justify-center text-sm font-semibold text-[#456A6D] font-arabic">
          جاري التحميل...
        </div>
      }
    >
      <VerificationView initialPayload={params.payload} />
    </Suspense>
  );
}
