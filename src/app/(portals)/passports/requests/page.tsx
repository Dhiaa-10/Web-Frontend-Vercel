"use client";

import React from "react";
import { UnifiedServiceRequestsView } from "@/components/shared/UnifiedServiceRequestsView";

export default function PassportRequestsPage() {
  return (
    <UnifiedServiceRequestsView
      portalType="passports"
      title="إدارة طلبات جوازات السفر"
      subtitle="استقبال وفحص وتوثيق مرفقات طلبات الجوازات الإلكترونية، الاعتماد، والإصدار المباشر."
    />
  );
}
