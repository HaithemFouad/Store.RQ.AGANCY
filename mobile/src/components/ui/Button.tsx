import {
  ActivityIndicator,
  Pressable,
  Text,
  type PressableProps,
} from "react-native";
import { COLORS } from "@/constants/theme";

export type ButtonVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "danger"
  | "ghost";

export interface ButtonProps extends Omit<PressableProps, "children"> {
  label: string;
  variant?: ButtonVariant;
  loading?: boolean;
  fullWidth?: boolean;
  className?: string;
}

const VARIANT_CONTAINER: Record<ButtonVariant, string> = {
  primary: "bg-primary-container",
  secondary: "bg-secondary-container",
  outline: "bg-transparent border border-outline-variant",
  danger: "bg-error-container",
  ghost: "bg-transparent",
};

const VARIANT_TEXT: Record<ButtonVariant, string> = {
  primary: "text-on-primary-container",
  secondary: "text-on-secondary-container",
  outline: "text-on-surface",
  danger: "text-on-error-container",
  ghost: "text-primary",
};

export function Button({
  label,
  variant = "primary",
  loading = false,
  disabled = false,
  fullWidth = false,
  className = "",
  ...rest
}: ButtonProps) {
  const isDisabled = disabled || loading;
  const spinnerColor =
    variant === "primary" ? COLORS.onPrimaryContainer : COLORS.onSurface;

  return (
    <Pressable
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      className={`h-12 px-5 rounded-xl flex-row items-center justify-center gap-2 ${
        VARIANT_CONTAINER[variant]
      } ${fullWidth ? "w-full" : ""} ${isDisabled ? "opacity-55" : "active:opacity-85"} ${className}`}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator size="small" color={spinnerColor} />
      ) : (
        <Text
          className={`font-bold text-[14px] text-center ${VARIANT_TEXT[variant]}`}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
}
