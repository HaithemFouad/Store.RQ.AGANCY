import { ActivityIndicator, Text, View } from "react-native";
import { STRINGS } from "@/constants/strings";
import { COLORS } from "@/constants/theme";

export interface LoadingStateProps {
  message?: string;
  className?: string;
}

export function LoadingState({
  message = STRINGS.common.loading,
  className = "",
}: LoadingStateProps) {
  return (
    <View
      className={`flex-1 items-center justify-center py-12 px-6 gap-3 ${className}`}
    >
      <ActivityIndicator size="large" color={COLORS.primaryContainer} />
      <Text className="font-medium text-[14px] text-on-surface-variant text-center">
        {message}
      </Text>
    </View>
  );
}
