import { Ionicons } from "@expo/vector-icons";
import { useRouter, type Href } from "expo-router";
import { Pressable, RefreshControl, Text, View } from "react-native";
import { AuthGate } from "@/components/AuthGate";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
} from "@/components/ui";
import { resolveDepositStatusDisplay } from "@/constants/depositStatus";
import { STRINGS } from "@/constants/strings";
import { COLORS } from "@/constants/theme";
import {
  useActiveDeposit,
  useDeposits,
  useWallet,
} from "@/hooks/useWallet";
import { formatEgp } from "@/utils/formatCurrency";

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("ar-EG", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function WalletContent() {
  const router = useRouter();
  const walletQuery = useWallet();
  const depositsQuery = useDeposits();
  const activeDepositQuery = useActiveDeposit();

  const isLoading = walletQuery.isLoading || depositsQuery.isLoading;
  const isError = walletQuery.isError || depositsQuery.isError;
  const isRefreshing =
    walletQuery.isRefetching ||
    depositsQuery.isRefetching ||
    activeDepositQuery.isRefetching;

  const handleRefresh = () => {
    void walletQuery.refetch();
    void depositsQuery.refetch();
    void activeDepositQuery.refetch();
  };

  const handleDepositPress = () => {
    if (activeDepositQuery.data) {
      router.push("/wallet/deposit/active" as Href);
    } else {
      router.push("/wallet/deposit/new" as Href);
    }
  };

  if (isLoading) {
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  }

  if (isError) {
    return (
      <Screen>
        <ErrorState
          message={walletQuery.error?.message || depositsQuery.error?.message}
          onRetry={handleRefresh}
        />
      </Screen>
    );
  }

  const wallet = walletQuery.data?.wallet;
  const transactions = walletQuery.data?.transactions ?? [];
  const deposits = depositsQuery.data ?? [];

  return (
    <Screen
      scrollProps={{
        refreshControl: (
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={handleRefresh}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        ),
      }}
    >
      <Text className="font-extrabold text-[22px] text-on-surface text-right">
        {STRINGS.wallet.screenTitle}
      </Text>

      <Card className="gap-4 bg-surface-container-high border border-primary/25">
        <View className="flex-row items-center justify-between">
          <View className="gap-1">
            <Text className="text-[13px] text-on-surface-variant text-right">
              {STRINGS.wallet.balanceLabel}
            </Text>
            <Text className="font-extrabold text-[26px] text-primary text-right">
              {formatEgp(wallet?.balance ?? 0)}
            </Text>
          </View>
          <View className="w-12 h-12 rounded-2xl bg-primary/15 items-center justify-center">
            <Ionicons name="wallet-outline" size={24} color={COLORS.primary} />
          </View>
        </View>

        <Button
          label={STRINGS.wallet.depositButton}
          onPress={handleDepositPress}
        />
      </Card>

      {deposits.length === 0 && transactions.length === 0 ? (
        <EmptyState
          iconName="wallet-outline"
          title={STRINGS.wallet.emptyTitle}
          subtitle={STRINGS.wallet.emptySubtitle}
        />
      ) : (
        <>
          {deposits.length > 0 ? (
            <View className="gap-2.5">
              <Text className="font-extrabold text-[16px] text-on-surface text-right">
                {STRINGS.wallet.recentDepositsTitle}
              </Text>
              {deposits.map((dep) => {
                const statusMeta = resolveDepositStatusDisplay(dep.status);
                return (
                  <Pressable
                    key={dep.id}
                    onPress={() =>
                      router.push(`/wallet/deposit/${dep.id}` as Href)
                    }
                    className="active:opacity-85"
                  >
                    <Card className="gap-2 p-3.5">
                      <View className="flex-row items-center justify-between gap-2">
                        <View className="flex-1 gap-0.5">
                          <Text className="font-bold text-[14px] text-on-surface text-right">
                            {dep.paymentMethod}
                          </Text>
                          <Text className="text-[12px] text-on-surface-variant text-right">
                            {dep.depositNumber}
                          </Text>
                        </View>
                        <Badge
                          label={statusMeta.label}
                          tone={statusMeta.tone}
                        />
                      </View>
                      <View className="flex-row items-center justify-between pt-2 border-t border-surface-container-highest">
                        <Text className="text-[12px] text-on-surface-variant">
                          {formatShortDate(dep.createdAt)}
                        </Text>
                        <Text className="font-extrabold text-[15px] text-primary">
                          {formatEgp(dep.amount)}
                        </Text>
                      </View>
                    </Card>
                  </Pressable>
                );
              })}
            </View>
          ) : null}

          {transactions.length > 0 ? (
            <View className="gap-2.5">
              <Text className="font-extrabold text-[16px] text-on-surface text-right">
                {STRINGS.wallet.recentTransactionsTitle}
              </Text>
              {transactions.map((tx) => {
                const isCredit = tx.direction === "credit";
                return (
                  <Card key={tx.id} className="gap-1.5 p-3.5">
                    <View className="flex-row items-center justify-between gap-2">
                      <Text
                        className="flex-1 font-bold text-[13px] text-on-surface text-right"
                        numberOfLines={1}
                      >
                        {tx.description ||
                          (isCredit
                            ? STRINGS.wallet.creditLabel
                            : STRINGS.wallet.debitLabel)}
                      </Text>
                      <Text
                        className={`font-extrabold text-[14px] ${
                          isCredit ? "text-tertiary" : "text-error"
                        }`}
                      >
                        {`${isCredit ? "+" : "-"} ${formatEgp(tx.amount)}`}
                      </Text>
                    </View>
                    <View className="flex-row items-center justify-between">
                      <Text className="text-[11px] text-on-surface-variant">
                        {formatShortDate(tx.createdAt)}
                      </Text>
                      {tx.referenceId ? (
                        <Text className="text-[11px] text-on-surface-variant">
                          {tx.referenceId}
                        </Text>
                      ) : null}
                    </View>
                  </Card>
                );
              })}
            </View>
          ) : null}
        </>
      )}
    </Screen>
  );
}

export default function WalletTabScreen() {
  return (
    <AuthGate redirectTo="/(tabs)/wallet">
      <WalletContent />
    </AuthGate>
  );
}
