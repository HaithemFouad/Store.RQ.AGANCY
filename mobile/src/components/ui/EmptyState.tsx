import { Ionicons } from "@expo/vector-icons";
import { Text, View } from "react-native";
import { STRINGS } from "@/constants/strings";
import { COLORS } from "@/constants/theme";
import { Button } from "./Button";

export interface EmptyStateProps {
  title?: string;
  subtitle?: string;
  iconName?: keyof typeof Ionicons.glyphMap;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyState({
  title = STRINGS.common.emptyTitle,
  subtitle = STRINGS.common.emptySubtitle,
  iconName = "cube-outline",
  actionLabel,
  onAction,
  className = "",
}: EmptyStateProps) {
  return (
    <View
      className={`items-center justify-center py-12 px-6 gap-3 rounded-2xl bg-surface-container border border-surface-container-highest/50 ${className}`}
    >
      <View className="w-14 h-14 rounded-2xl bg-surface-container-high items-center justify-center">
        <Ionicons name={iconName} size={28} color={COLORS.primaryContainer} />
      </View>
      <Text className="font-bold text-[16px] text-on-surface text-center">
        {title}
      </Text>
      <Text className="font-sans text-[13px] text-on-surface-variant text-center">
        {subtitle}
      </Text>
      {actionLabel && onAction ? (
        <Button
          label={actionLabel}
          onPress={onAction}
          variant="outline"
          className="mt-2"
        />
      ) : null}
    </View>
  );
}
