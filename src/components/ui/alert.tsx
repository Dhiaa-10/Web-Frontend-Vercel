import React from "react";
import { cn } from "@/lib/utils";
import { AlertCircle, CheckCircle2, Info, AlertTriangle } from "lucide-react";

export interface AlertProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "info" | "success" | "warning" | "danger";
  title?: string;
}

export function Alert({
  className,
  variant = "info",
  title,
  children,
  ...props
}: AlertProps) {
  const icons = {
    info: <Info className="w-5 h-5 text-[#437CA4] dark:text-sky-300 shrink-0 mt-0.5" />,
    success: <CheckCircle2 className="w-5 h-5 text-[#126B58] dark:text-emerald-300 shrink-0 mt-0.5" />,
    warning: <AlertTriangle className="w-5 h-5 text-[#9A762D] dark:text-amber-300 shrink-0 mt-0.5" />,
    danger: <AlertCircle className="w-5 h-5 text-[#B76648] dark:text-rose-300 shrink-0 mt-0.5" />,
  };

  const variantStyles = {
    info: "bg-[#EAF4FB]/90 border-[#BCE0F7] text-[#163D42] dark:bg-sky-950/40 dark:border-sky-700/35 dark:text-[#E6F1EE]",
    success: "bg-[#E5F7EE]/90 border-[#A8E2C7] text-[#163D42] dark:bg-emerald-950/40 dark:border-emerald-700/35 dark:text-[#E6F1EE]",
    warning: "bg-[#FFF3D8]/90 border-[#FCE1A8] text-[#163D42] dark:bg-amber-950/40 dark:border-amber-700/35 dark:text-[#E6F1EE]",
    danger: "bg-[#FFF0E7]/90 border-[#FACDC0] text-[#163D42] dark:bg-rose-950/40 dark:border-rose-700/35 dark:text-[#E6F1EE]",
  };

  return (
    <div
      role="alert"
      className={cn(
        "flex items-start gap-3 p-4 rounded-2xl border backdrop-blur-md text-sm shadow-xs",
        variantStyles[variant],
        className
      )}
      {...props}
    >
      {icons[variant]}
      <div className="flex-1">
        {title && <h5 className="font-bold mb-1 leading-none">{title}</h5>}
        <div className="text-xs leading-relaxed opacity-90">{children}</div>
      </div>
    </div>
  );
}
