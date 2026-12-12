"use client";

import React from "react";
import { UnifiedServiceRequestsView } from "@/components/shared/UnifiedServiceRequestsView";

export default function CivilRequestsPage() {
  return (
    <UnifiedServiceRequestsView
      portalType="civil-registry"
      title="إدارة طلبات السجل المدني"
      subtitle="مراجعة وتدقيق معاملات المواطنين الواردة من التطبيق أو الفرع، توثيق المرفقات، والاعتماد والإصدار."
    />
  );
}
