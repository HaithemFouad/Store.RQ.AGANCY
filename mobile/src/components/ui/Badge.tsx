import { Text, View } from "react-native";
import type { OrderBadgeTone } from "@/constants/orderStatus";

export type BadgeTone = OrderBadgeTone | "primary";

export interface BadgeProps {
  label: string;
  tone?: BadgeTone;
  className?: string;
}

const TONE_CLASSES: Record<BadgeTone, { bg: string; text: string }> = {
  success: {
    bg: "bg-tertiary-container/20 border border-tertiary/30",
    text: "text-tertiary",
  },
  warning: {
    bg: "bg-primary-container/20 border border-primary-container/40",
    text: "text-primary-container",
  },
  danger: {
    bg: "bg-error-container/30 border border-error/30",
    text: "text-error",
  },
  neutral: {
    bg: "bg-surface-container-highest border border-outline-variant/40",
    text: "text-on-surface-variant",
  },
  primary: {
    bg: "bg-secondary-container/40 border border-secondary/30",
    text: "text-secondary",
  },
};

export function Badge({ label, tone = "neutral", className = "" }: BadgeProps) {
  const styles = TONE_CLASSES[tone];
  return (
    <View
      className={`self-start px-2.5 py-1 rounded-full ${styles.bg} ${className}`}
    >
      <Text className={`font-bold text-[11px] ${styles.text}`}>{label}</Text>
    </View>
  );
}
