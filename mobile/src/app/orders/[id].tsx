import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, RefreshControl, Text, View } from "react-native";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
} from "@/components/ui";
import {
  resolveOrderStatusDisplay,
  type OrderBadgeTone,
} from "@/constants/orderStatus";
import { STRINGS } from "@/constants/strings";
import { COLORS } from "@/constants/theme";
import { useOrder } from "@/hooks/useOrders";

function formatOrderDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("ar-EG", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatPrice(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

function getStatusDescription(tone: OrderBadgeTone): string {
  switch (tone) {
    case "success":
      return STRINGS.orders.statusDescriptionSuccess;
    case "warning":
      return STRINGS.orders.statusDescriptionWarning;
    case "danger":
      return STRINGS.orders.statusDescriptionDanger;
    case "neutral":
      return STRINGS.orders.statusDescriptionNeutral;
  }
}

export default function OrderDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const orderQuery = useOrder(id);
  const order = orderQuery.data;

  const [copied, setCopied] = useState(false);

  const handleCopyDelivery = async (text: string) => {
    await Clipboard.setStringAsync(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (orderQuery.isLoading) {
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  }

  if (orderQuery.isError) {
    return (
      <Screen>
        <ErrorState
          message={orderQuery.error?.message}
          onRetry={() => void orderQuery.refetch()}
        />
      </Screen>
    );
  }

  if (!order) {
    return (
      <Screen>
        <View className="flex-row items-center justify-between">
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
        <EmptyState
          iconName="receipt-outline"
          title={STRINGS.orders.notFoundTitle}
          subtitle={STRINGS.orders.notFoundSubtitle}
          actionLabel={STRINGS.common.back}
          onAction={() => router.back()}
        />
      </Screen>
    );
  }

  const statusDisplay = resolveOrderStatusDisplay(
    order.status,
    order.statusLabelAr
  );
  const isPending = statusDisplay.tone === "warning";

  return (
    <Screen
      scrollProps={{
        refreshControl: (
          <RefreshControl
            refreshing={orderQuery.isRefetching}
            onRefresh={() => void orderQuery.refetch()}
            tintColor={COLORS.primary}
            colors={[COLORS.primary]}
          />
        ),
      }}
    >
      <View className="flex-row items-center justify-between">
        <Pressable
          onPress={() => router.back()}
          className="flex-row items-center gap-1 py-1.5 px-3 rounded-xl bg-surface-container"
        >
          <Ionicons name="arrow-forward" size={18} color={COLORS.onSurface} />
          <Text className="font-bold text-[13px] text-on-surface">
            {STRINGS.common.back}
          </Text>
        </Pressable>

        <Badge label={statusDisplay.label} tone={statusDisplay.tone} />
      </View>

      <Card className="gap-3">
        <View className="flex-row items-center justify-between">
          <Text className="text-[12px] text-on-surface-variant">
            {STRINGS.orders.orderNumberLabel}
          </Text>
          <Text className="font-extrabold text-[14px] text-primary">
            {order.orderNumber}
          </Text>
        </View>

        <Text className="text-[13px] text-on-surface-variant text-right">
          {getStatusDescription(statusDisplay.tone)}
        </Text>

        <View className="h-px bg-surface-container-highest" />

        <View className="gap-2">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[12px] text-on-surface-variant">
              {STRINGS.orders.productLabel}
            </Text>
            <Text className="font-bold text-[14px] text-on-surface text-left">
              {order.productName}
            </Text>
          </View>

          {order.packageName ? (
            <View className="flex-row items-center justify-between gap-2">
              <Text className="text-[12px] text-on-surface-variant">
                {STRINGS.orders.packageLabel}
              </Text>
              <Text className="font-bold text-[13px] text-on-surface">
                {order.packageName}
              </Text>
            </View>
          ) : null}

          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[12px] text-on-surface-variant">
              {STRINGS.orders.quantityLabel}
            </Text>
            <Text className="font-bold text-[13px] text-on-surface">
              {String(order.quantity)}
            </Text>
          </View>

          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[12px] text-on-surface-variant">
              {STRINGS.orders.priceLabel}
            </Text>
            <Text className="font-extrabold text-[16px] text-primary">
              {`${formatPrice(order.finalPrice)} ${STRINGS.common.currencyEgp}`}
            </Text>
          </View>

          <View className="flex-row items-center justify-between gap-2">
            <Text className="text-[12px] text-on-surface-variant">
              {STRINGS.orders.dateLabel}
            </Text>
            <Text className="text-[12px] text-on-surface">
              {formatOrderDateTime(order.createdAt)}
            </Text>
          </View>
        </View>
      </Card>

      {order.customerInputs && order.customerInputs.length > 0 ? (
        <Card className="gap-2.5">
          <Text className="font-extrabold text-[15px] text-on-surface text-right">
            {STRINGS.orders.customerInputsTitle}
          </Text>
          {order.customerInputs.map((entry, idx) => (
            <View
              key={`${entry.label}-${idx}`}
              className="flex-row items-center justify-between gap-2 py-1 border-b border-surface-container-highest last:border-b-0"
            >
              <Text className="text-[12px] text-on-surface-variant">
                {entry.label}
              </Text>
              <Text className="font-bold text-[13px] text-on-surface">
                {entry.value}
              </Text>
            </View>
          ))}
        </Card>
      ) : null}

      {order.status === "completed" && order.replayApi ? (
        <Card className="gap-3 border border-tertiary/50 bg-surface-container-high">
          <View className="flex-row items-center justify-between">
            <Text className="font-extrabold text-[15px] text-tertiary">
              {STRINGS.orders.deliveryTitle}
            </Text>
            <Pressable
              onPress={() => void handleCopyDelivery(order.replayApi ?? "")}
              className="flex-row items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary"
            >
              <Ionicons
                name={copied ? "checkmark-outline" : "copy-outline"}
                size={14}
                color={COLORS.onPrimary}
              />
              <Text className="font-bold text-[12px] text-on-primary">
                {copied ? STRINGS.orders.copiedCode : STRINGS.orders.copyCode}
              </Text>
            </Pressable>
          </View>

          <View className="p-3 rounded-xl bg-surface-container-lowest">
            <Text
              selectable
              className="font-bold text-[14px] text-on-surface text-center"
            >
              {order.replayApi}
            </Text>
          </View>
        </Card>
      ) : null}

      {(order.status === "failed" || order.status === "cancelled") &&
      order.failureReason ? (
        <Card className="gap-1.5 border border-error/50 bg-error-container/20">
          <Text className="font-extrabold text-[14px] text-error text-right">
            {STRINGS.orders.failureReasonTitle}
          </Text>
          <Text className="text-[13px] text-on-surface text-right leading-5">
            {order.failureReason}
          </Text>
        </Card>
      ) : null}

      {order.status === "refunded" ? (
        <Card className="gap-1.5 border border-outline/40 bg-surface-container-high">
          <Text className="font-extrabold text-[14px] text-on-surface text-right">
            {STRINGS.orders.refundedBannerTitle}
          </Text>
          <Text className="text-[13px] text-on-surface-variant text-right leading-5">
            {STRINGS.orders.refundedBannerSubtitle}
          </Text>
        </Card>
      ) : null}

      {order.notes.length > 0 ? (
        <Card className="gap-2">
          <Text className="font-extrabold text-[14px] text-on-surface text-right">
            {STRINGS.orders.notesTitle}
          </Text>
          {order.notes.map((note, idx) => (
            <Text
              key={`note-${idx}`}
              className="text-[13px] text-on-surface-variant text-right leading-5"
            >
              {`• ${note}`}
            </Text>
          ))}
        </Card>
      ) : null}

      {isPending ? (
        <Button
          label={STRINGS.orders.refreshStatus}
          variant="secondary"
          loading={orderQuery.isRefetching}
          onPress={() => void orderQuery.refetch()}
        />
      ) : null}
    </Screen>
  );
}
