"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { BentoCard } from "@/components/motion";

export default function AuditLogsRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/admin");
  }, [router]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6">
      <BentoCard className="rounded-xl px-8 py-7 flex flex-col items-center justify-center gap-3 text-[#456A6D] dark:text-[#8E9B9D]">
        <Loader2 className="w-7 h-7 animate-spin text-[#147A77] dark:text-[#178A86]" />
        <p className="text-xs font-semibold">جاري التحويل إلى لوحة القيادة المركزية...</p>
      </BentoCard>
    </div>
  );
}
