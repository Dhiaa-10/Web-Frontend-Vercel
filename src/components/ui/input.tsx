"use client";

import React from "react";
import { cn } from "@/lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
  startIcon?: React.ReactNode;
  endIcon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      className,
      type = "text",
      label,
      error,
      helperText,
      startIcon,
      endIcon,
      id,
      disabled,
      ...props
    },
    ref
  ) => {
    const inputId = id || (label ? label.replace(/\s+/g, "-").toLowerCase() : undefined);

    return (
      <div className="w-full space-y-1.5 text-right">
        {label && (
          <label
            htmlFor={inputId}
            className="block text-sm font-medium text-[#163D42] dark:text-[#E6F1EE] select-none"
          >
            {label}
            {props.required && <span className="text-[#B76648] ms-1">*</span>}
          </label>
        )}
        <div className="relative flex items-center">
          {startIcon && (
            <div className="absolute start-3.5 flex items-center pointer-events-none text-[#6D898A] dark:text-[#BFE5DF]/70">
              {startIcon}
            </div>
          )}
          <input
            id={inputId}
            ref={ref}
            type={type}
            disabled={disabled}
            className={cn(
              "w-full rounded-xl border bg-white/85 dark:bg-[#07383B]/80 backdrop-blur-md px-3.5 py-2.5 text-sm text-[#163D42] dark:text-[#F1F6F4] placeholder:text-[#6D898A] dark:placeholder:text-[#BFE5DF]/50 transition-all duration-200",
              "focus:outline-none focus:ring-3 focus:ring-[#178A86]/20 focus:border-[#178A86] dark:focus:border-[#BFE5DF]/50 dark:focus:ring-[#BFE5DF]/15",
              "disabled:bg-[#F1F6F4] dark:disabled:bg-[#042426] disabled:text-[#6D898A] disabled:cursor-not-allowed",
              error
                ? "border-[#B76648] focus:border-[#B76648] focus:ring-[#B76648]/20 bg-[#FFF0E7]/30 dark:bg-rose-950/25"
                : "border-[#E7EEEB] dark:border-[#BFE5DF]/18 hover:border-[#147A77]/50 dark:hover:border-[#BFE5DF]/30",
              startIcon ? "ps-10" : "ps-3.5",
              endIcon ? "pe-10" : "pe-3.5",
              className
            )}
            {...props}
          />
          {endIcon && (
            <div className="absolute end-3.5 flex items-center text-[#6D898A] dark:text-[#BFE5DF]/70">
              {endIcon}
            </div>
          )}
        </div>
        {error ? (
          <p className="text-xs text-[#B76648] dark:text-rose-300 font-medium">{error}</p>
        ) : helperText ? (
          <p className="text-xs text-[#456A6D] dark:text-[#BFE5DF]/70">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = "Input";
