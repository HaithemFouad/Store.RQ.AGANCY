"use client";

import type { InputHTMLAttributes } from "react";
import { useSafeInput } from "@/hooks/useSafeInput";
import { SAFE_TEXT_DEFAULTS } from "@/lib/validation/safe-input.constants";

interface SafeTextInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> {
  value: string;
  onValueChange: (val: string) => void;
  allow?: string;
  maxLength?: number;
  hintClassName?: string;
}

export function SafeTextInput({
  value,
  onValueChange,
  allow = "",
  maxLength = SAFE_TEXT_DEFAULTS.searchMax,
  hintClassName = "mt-1 text-[11px] font-bold text-amber-400",
  ...rest
}: SafeTextInputProps) {
  const { hint, inputProps } = useSafeInput({
    value,
    onChange: onValueChange,
    allow,
    maxLength,
  });

  return (
    <div className="w-full">
      <input {...rest} {...inputProps} />
      {hint && <p className={hintClassName}>{hint}</p>}
    </div>
  );
}
