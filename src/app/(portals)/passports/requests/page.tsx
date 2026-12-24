"use client";

import React from "react";
import { Camera } from "lucide-react";
import { ServiceIconTile } from "@/components/ui";
import { UnifiedServiceRequestsView } from "@/components/shared/UnifiedServiceRequestsView";

export default function PassportRequestsPage() {
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-[#E2EAE7] dark:border-white/[0.08] bg-white dark:bg-[#192022] px-4 py-3 text-xs text-[#163D42] dark:text-[#F4F7F7] flex items-start gap-3">
        <ServiceIconTile icon={Camera} tone="info" size="sm" />
        <div className="leading-relaxed">
          <span className="font-bold text-[#163D42] dark:text-white">تنبيه صلاحية الصورة الشخصية (5 سنوات و6 أشهر): </span>
          <span className="text-[#456A6D] dark:text-[#8E9B9D]">
            عند إصدار أو تجديد جواز السفر، تُعتمد الصورة المحفوظة للمواطن تلقائياً إذا كانت أحدث من 5 سنوات و6 أشهر. أما إذا كانت الصورة أقدم من 5 سنوات و6 أشهر أو غير متوفرة، فيلزم إرفاق صورة شخصية جديدة ومختلفة قبل الاعتماد والإصدار.
          </span>
        </div>
      </div>

      <UnifiedServiceRequestsView
        portalType="passports"
        title="إدارة طلبات جوازات السفر"
        subtitle="استقبال وفحص وتوثيق مرفقات طلبات الجوازات الإلكترونية، الاعتماد، والإصدار المباشر."
      />
    </div>
  );
}
