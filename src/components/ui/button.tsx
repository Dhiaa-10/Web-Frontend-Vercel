"use client";

import React from "react";
import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?:
    | "primary"
    | "secondary"
    | "outline"
    | "ghost"
    | "danger"
    | "success"
    | "coral";
  size?: "sm" | "md" | "lg";
  isLoading?: boolean;
  startIcon?: React.ReactNode;
  endIcon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = "primary",
      size = "md",
      isLoading = false,
      disabled,
      startIcon,
      endIcon,
      children,
      ...props
    },
    ref
  ) => {
    const baseStyles =
      "inline-flex items-center justify-center font-semibold transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#052F31] disabled:opacity-60 disabled:cursor-not-allowed select-none rounded-xl cursor-pointer active:scale-[0.98]";

    const variantStyles: Record<NonNullable<ButtonProps["variant"]>, string> = {
      primary:
        "bg-gradient-to-b from-[#0E555A] to-[#0C4A4E] text-white hover:from-[#0C4A4E] hover:to-[#052F31] focus-visible:ring-[#147A77] shadow-[0_8px_20px_-8px_rgba(12,74,78,0.55)] dark:from-[#178A86] dark:to-[#147A77] dark:hover:from-[#199994] dark:hover:to-[#178A86]",
      secondary:
        "bg-[#147A77] text-white hover:bg-[#103F43] focus-visible:ring-[#178A86] shadow-sm dark:bg-[#0C4A4E] dark:text-[#BFE5DF] dark:hover:bg-[#103F43]",
      outline:
        "border border-[#E7EEEB] dark:border-[#BFE5DF]/18 bg-white/80 dark:bg-[#07383B]/70 backdrop-blur-md text-[#163D42] dark:text-[#F1F6F4] hover:bg-[#F1F6F4] dark:hover:bg-[#0C4A4E]/70 hover:border-[#147A77]/40 dark:hover:border-[#BFE5DF]/35 focus-visible:ring-[#178A86] shadow-xs",
      ghost:
        "bg-transparent text-[#163D42] dark:text-[#BFE5DF] hover:bg-[#F1F6F4]/80 dark:hover:bg-[#0C4A4E]/50 hover:text-[#0C4A4E] dark:hover:text-white focus-visible:ring-[#178A86]",
      danger:
        "bg-[#B76648] text-white hover:bg-[#9E5236] focus-visible:ring-[#B76648] shadow-sm",
      success:
        "bg-[#126B58] text-white hover:bg-[#0E5445] focus-visible:ring-[#126B58] shadow-sm",
      coral:
        "rounded-full bg-gradient-to-r from-[#FF6B35] via-[#F97316] to-[#EA580C] text-white hover:brightness-105 focus-visible:ring-[#F97316] shadow-[0_10px_24px_-10px_rgba(234,88,12,0.65)]",
    };

    const sizeStyles = {
      sm: "text-xs px-3.5 py-1.5 gap-1.5",
      md: "text-sm px-4 py-2.5 gap-2",
      lg: "text-base px-5 py-3 gap-2.5",
    };

    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(
          baseStyles,
          variantStyles[variant],
          sizeStyles[size],
          className
        )}
        {...props}
      >
        {isLoading ? (
          <Loader2 className="w-4 h-4 animate-spin shrink-0" />
        ) : (
          startIcon && <span className="shrink-0">{startIcon}</span>
        )}
        <span>{children}</span>
        {!isLoading && endIcon && <span className="shrink-0">{endIcon}</span>}
      </button>
    );
  }
);

Button.displayName = "Button";
