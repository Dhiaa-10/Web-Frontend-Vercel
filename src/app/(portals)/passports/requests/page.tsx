"use client";

import React from "react";
import { Camera } from "lucide-react";
import { UnifiedServiceRequestsView } from "@/components/shared/UnifiedServiceRequestsView";

export default function PassportRequestsPage() {
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-sky-500/25 bg-sky-500/8 px-4 py-3 text-xs text-sky-950 dark:text-sky-100 flex items-start gap-2.5">
        <Camera className="w-4 h-4 text-sky-600 dark:text-sky-300 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <span className="font-bold">تنبيه صلاحية الصورة الشخصية (5 سنوات و6 أشهر): </span>
          عند إصدار أو تجديد جواز السفر، تُعتمد الصورة المحفوظة للمواطن تلقائياً إذا كانت أحدث من 5 سنوات و6 أشهر. أما إذا كانت الصورة أقدم من 5 سنوات و6 أشهر أو غير متوفرة، فيلزم إرفاق صورة شخصية جديدة ومختلفة قبل الاعتماد والإصدار.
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
