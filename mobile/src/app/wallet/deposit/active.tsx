import { Ionicons } from "@expo/vector-icons";
import { useRouter, type Href } from "expo-router";
import { Pressable, Text, View } from "react-native";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  LoadingState,
  Screen,
} from "@/components/ui";
import { resolveDepositStatusDisplay } from "@/constants/depositStatus";
import { STRINGS } from "@/constants/strings";
import { COLORS } from "@/constants/theme";
import { useActiveDeposit } from "@/hooks/useWallet";
import { formatEgp } from "@/utils/formatCurrency";

export default function ActiveDepositNoticeScreen() {
  const router = useRouter();
  const activeQuery = useActiveDeposit();
  const activeDeposit = activeQuery.data;

  if (activeQuery.isLoading) {
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  }

  return (
    <Screen contentClassName="flex-1 justify-center">
      <View className="flex-row items-center justify-between mb-2">
        <Pressable
          onPress={() => router.back()}
          className="flex-row items-center gap-1 py-1.5 px-3 rounded-xl bg-surface-container"
        >
          <Ionicons name="arrow-forward" size={18} color={COLORS.onSurface} />
          <Text className="font-bold text-[13px] text-on-surface">
            {STRINGS.common.back}
          </Text>
        </Pressable>
      </View>

      {activeDeposit ? (
        <Card className="gap-4 p-5">
          <View className="items-center gap-2">
            <View className="w-14 h-14 rounded-2xl bg-primary/15 items-center justify-center">
              <Ionicons
                name="time-outline"
                size={28}
                color={COLORS.primary}
              />
            </View>
            <Text className="font-extrabold text-[18px] text-on-surface text-center">
              {STRINGS.deposit.activeTitle}
            </Text>
            <Text className="text-[13px] text-on-surface-variant text-center leading-5">
              {STRINGS.deposit.activeSubtitle}
            </Text>
          </View>

          <View className="p-3.5 rounded-xl bg-surface-container-high gap-2">
            <View className="flex-row items-center justify-between">
              <Text className="text-[12px] text-on-surface-variant">
                {STRINGS.deposit.requestNumberLabel}
              </Text>
              <Text className="font-bold text-[13px] text-on-surface">
                {activeDeposit.depositNumber}
              </Text>
            </View>
            <View className="flex-row items-center justify-between">
              <Text className="text-[12px] text-on-surface-variant">
                {STRINGS.deposit.amountSummaryLabel}
              </Text>
              <Text className="font-extrabold text-[14px] text-primary">
                {formatEgp(activeDeposit.amount)}
              </Text>
            </View>
            <View className="flex-row items-center justify-between">
              <Text className="text-[12px] text-on-surface-variant">
                {STRINGS.deposit.methodLabel}
              </Text>
              <Badge
                label={resolveDepositStatusDisplay(activeDeposit.status).label}
                tone={resolveDepositStatusDisplay(activeDeposit.status).tone}
              />
            </View>
          </View>

          <Button
            label={STRINGS.deposit.viewActiveAction}
            onPress={() =>
              router.replace(`/wallet/deposit/${activeDeposit.id}` as Href)
            }
          />
        </Card>
      ) : (
        <EmptyState
          iconName="checkmark-circle-outline"
          title={STRINGS.deposit.newTitle}
          subtitle={STRINGS.deposit.countdownExpired}
          actionLabel={STRINGS.deposit.createNewAfterExpiry}
          onAction={() => router.replace("/wallet/deposit/new" as Href)}
        />
      )}
    </Screen>
  );
}
