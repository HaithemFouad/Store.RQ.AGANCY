import { useState, type ReactNode } from "react";
import { Text, TextInput, View, type TextInputProps } from "react-native";
import { COLORS } from "@/constants/theme";

export interface InputProps extends TextInputProps {
  label?: string;
  error?: string | null;
  hint?: string;
  leftAdornment?: ReactNode;
  rightAdornment?: ReactNode;
  containerClassName?: string;
}

export function Input({
  label,
  error,
  hint,
  leftAdornment,
  rightAdornment,
  containerClassName = "",
  className = "",
  onFocus,
  onBlur,
  ...rest
}: InputProps) {
  const [focused, setFocused] = useState(false);

  const borderClass = error
    ? "border-error"
    : focused
      ? "border-primary-container"
      : "border-surface-container-highest";

  return (
    <View className={`gap-1.5 ${containerClassName}`}>
      {label ? (
        <Text className="font-semibold text-[13px] text-on-surface text-right">
          {label}
        </Text>
      ) : null}

      <View
        className={`flex-row items-center h-12 px-3.5 rounded-xl bg-surface-container-low border ${borderClass} gap-2`}
      >
        {rightAdornment ? <View>{rightAdornment}</View> : null}
        <TextInput
          placeholderTextColor={COLORS.outline}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          className={`flex-1 font-sans text-[14px] text-on-surface text-right ${className}`}
          {...rest}
        />
        {leftAdornment ? <View>{leftAdornment}</View> : null}
      </View>

      {error ? (
        <Text className="font-medium text-[11px] text-error text-right">
          {error}
        </Text>
      ) : hint ? (
        <Text className="font-sans text-[11px] text-on-surface-variant text-right">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
