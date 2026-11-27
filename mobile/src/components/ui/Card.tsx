import type { ReactNode } from "react";
import { View, type ViewProps } from "react-native";

export type CardVariant = "default" | "elevated" | "outlined";

export interface CardProps extends ViewProps {
  children: ReactNode;
  variant?: CardVariant;
  className?: string;
}

const VARIANT_CLASSES: Record<CardVariant, string> = {
  default: "bg-surface-container border border-surface-container-highest/60",
  elevated: "bg-surface-container-high border border-surface-bright/40",
  outlined: "bg-surface-container-low border border-outline-variant",
};

export function Card({
  children,
  variant = "default",
  className = "",
  ...rest
}: CardProps) {
  return (
    <View
      className={`rounded-2xl p-4 ${VARIANT_CLASSES[variant]} ${className}`}
      {...rest}
    >
      {children}
    </View>
  );
}
