import { Ionicons } from "@expo/vector-icons";
import { useRouter, type Href } from "expo-router";
import { useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { AuthGate } from "@/components/AuthGate";
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
} from "@/components/ui";
import { resolveOrderStatusDisplay } from "@/constants/orderStatus";
import { STRINGS } from "@/constants/strings";
import { COLORS } from "@/constants/theme";
import { useOrders, type OrdersFilterGroup } from "@/hooks/useOrders";
import type { CustomerOrder } from "@/types/order";

const FILTER_OPTIONS: { key: OrdersFilterGroup; label: string }[] = [
  { key: "all", label: STRINGS.orders.filterAll },
  { key: "success", label: STRINGS.orders.filterSuccess },
  { key: "warning", label: STRINGS.orders.filterWarning },
  { key: "danger", label: STRINGS.orders.filterDanger },
  { key: "neutral", label: STRINGS.orders.filterNeutral },
];

function formatOrderDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("ar-EG", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatPrice(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

function OrdersListContent() {
  const router = useRouter();
  const [filter, setFilter] = useState<OrdersFilterGroup>("all");
  const ordersQuery = useOrders(filter);
  const orders = ordersQuery.data ?? [];

  const renderOrderCard = ({ item }: { item: CustomerOrder }) => {
    const statusDisplay = resolveOrderStatusDisplay(
      item.status,
      item.statusLabelAr
    );

    return (
      <Pressable
        onPress={() => router.push(`/orders/${item.id}` as Href)}
        className="mb-3 active:opacity-85"
      >
        <Card className="gap-2.5 p-4">
          <View className="flex-row items-start justify-between gap-2">
            <View className="flex-1 gap-0.5">
              <Text
                className="font-extrabold text-[15px] text-on-surface text-right"
                numberOfLines={1}
              >
                {item.productName}
              </Text>
              {item.packageName ? (
                <Text
                  className="text-[12px] text-on-surface-variant text-right"
                  numberOfLines={1}
                >
                  {item.packageName}
                </Text>
              ) : null}
            </View>

            <Badge label={statusDisplay.label} tone={statusDisplay.tone} />
          </View>

          <View className="flex-row items-center justify-between pt-2 border-t border-surface-container-highest">
            <View className="flex-row items-center gap-1.5">
              <Ionicons
                name="calendar-outline"
                size={13}
                color={COLORS.onSurfaceVariant}
              />
              <Text className="text-[12px] text-on-surface-variant">
                {formatOrderDate(item.createdAt)}
              </Text>
            </View>

            <Text className="font-extrabold text-[15px] text-primary">
              {`${formatPrice(item.finalPrice)} ${STRINGS.common.currencyEgp}`}
            </Text>
          </View>
        </Card>
      </Pressable>
    );
  };

  return (
    <Screen scroll={false} contentClassName="gap-3 pb-0">
      <View className="gap-3">
        <Text className="font-extrabold text-[22px] text-on-surface text-right">
          {STRINGS.orders.screenTitle}
        </Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="flex-row gap-2 py-0.5"
        >
          {FILTER_OPTIONS.map((option) => {
            const active = filter === option.key;
            return (
              <Pressable
                key={option.key}
                onPress={() => setFilter(option.key)}
                className={`px-3.5 py-2 rounded-xl border ${
                  active
                    ? "bg-primary border-primary"
                    : "bg-surface-container border-outline"
                }`}
              >
                <Text
                  className={`font-bold text-[12px] ${
                    active ? "text-on-primary" : "text-on-surface"
                  }`}
                >
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {ordersQuery.isLoading ? (
        <LoadingState />
      ) : ordersQuery.isError ? (
        <ErrorState
          message={ordersQuery.error?.message}
          onRetry={() => void ordersQuery.refetch()}
        />
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => item.id}
          renderItem={renderOrderCard}
          showsVerticalScrollIndicator={false}
          contentContainerClassName="pb-6 pt-1 flex-grow"
          refreshControl={
            <RefreshControl
              refreshing={ordersQuery.isRefetching}
              onRefresh={() => void ordersQuery.refetch()}
              tintColor={COLORS.primary}
              colors={[COLORS.primary]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              iconName="receipt-outline"
              title={STRINGS.orders.emptyTitle}
              subtitle={STRINGS.orders.emptySubtitle}
            />
          }
        />
      )}
    </Screen>
  );
}

export default function OrdersTabScreen() {
  return (
    <AuthGate redirectTo="/(tabs)/orders">
      <OrdersListContent />
    </AuthGate>
  );
}
