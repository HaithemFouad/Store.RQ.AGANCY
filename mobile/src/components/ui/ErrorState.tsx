import { Ionicons } from "@expo/vector-icons";
import { Text, View } from "react-native";
import { STRINGS } from "@/constants/strings";
import { COLORS } from "@/constants/theme";
import { Button } from "./Button";

export interface ErrorStateProps {
  title?: string;
  message?: string;
  retryLabel?: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({
  title = STRINGS.common.errorTitle,
  message = STRINGS.common.errorFallback,
  retryLabel = STRINGS.common.retry,
  onRetry,
  className = "",
}: ErrorStateProps) {
  return (
    <View
      className={`items-center justify-center py-12 px-6 gap-3 rounded-2xl bg-error-container/15 border border-error/30 ${className}`}
    >
      <View className="w-14 h-14 rounded-2xl bg-error-container/30 items-center justify-center">
        <Ionicons name="alert-circle-outline" size={28} color={COLORS.error} />
      </View>
      <Text className="font-bold text-[16px] text-error text-center">
        {title}
      </Text>
      <Text className="font-sans text-[13px] text-on-surface-variant text-center">
        {message}
      </Text>
      {onRetry ? (
        <Button
          label={retryLabel}
          onPress={onRetry}
          variant="outline"
          className="mt-2"
        />
      ) : null}
    </View>
  );
}
