import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import {
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  Screen,
} from "@/components/ui";
import { STRINGS } from "@/constants/strings";
import { COLORS } from "@/constants/theme";
import { useProducts, useSections } from "@/hooks/useProducts";
import type { PublicStoreProduct } from "@/types/product";

function formatPrice(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

function getDisplayPriceInfo(product: PublicStoreProduct): {
  prefix: string | null;
  priceText: string;
} {
  if (product.openingType === "server_first" && product.servers?.length) {
    const prices = product.servers
      .flatMap((s) => s.packages)
      .filter((p) => p.isActive)
      .map((p) => p.sellPrice);
    const min = prices.length ? Math.min(...prices) : product.sellPrice;
    return {
      prefix: STRINGS.products.startingFrom,
      priceText: `${formatPrice(min)} ${STRINGS.common.currencyEgp}`,
    };
  }

  if (product.pricingType === "packages" && product.packages?.length) {
    const prices = product.packages
      .filter((p) => p.isActive)
      .map((p) => p.sellPrice);
    const min = prices.length ? Math.min(...prices) : product.sellPrice;
    return {
      prefix: STRINGS.products.startingFrom,
      priceText: `${formatPrice(min)} ${STRINGS.common.currencyEgp}`,
    };
  }

  const single = product.singlePrice?.sellPrice ?? product.sellPrice;
  return {
    prefix: null,
    priceText: `${formatPrice(single)} ${STRINGS.common.currencyEgp}`,
  };
}

export default function ProductsTabScreen() {
  const router = useRouter();
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    null
  );
  const [searchQuery, setSearchQuery] = useState("");

  const sectionsQuery = useSections();
  const productsQuery = useProducts({
    sectionId: selectedSectionId,
    search: searchQuery,
  });

  const sections = sectionsQuery.data ?? [];
  const products = useMemo(
    () => productsQuery.data ?? [],
    [productsQuery.data]
  );

  const isRefreshing =
    productsQuery.isRefetching || sectionsQuery.isRefetching;

  const handleRefresh = () => {
    void sectionsQuery.refetch();
    void productsQuery.refetch();
  };

  const renderProductCard = ({ item }: { item: PublicStoreProduct }) => {
    const { prefix, priceText } = getDisplayPriceInfo(item);
    const isInstant = item.fulfillment === "auto" || item.fulfillment === "api";

    return (
      <Pressable
        onPress={() => router.push(`/products/${item.id}`)}
        className="mb-3 active:opacity-85"
      >
        <Card className="flex-row items-center gap-3 p-3.5">
          {item.logo ? (
            <Image
              source={{ uri: item.logo }}
              className="w-14 h-14 rounded-2xl bg-surface-container-high"
              resizeMode="cover"
            />
          ) : (
            <View className="w-14 h-14 rounded-2xl bg-surface-container-high items-center justify-center">
              <Ionicons
                name="game-controller-outline"
                size={26}
                color={COLORS.primary}
              />
            </View>
          )}

          <View className="flex-1 gap-1">
            <View className="flex-row items-center justify-between gap-2">
              <Text
                className="flex-1 font-extrabold text-[15px] text-on-surface text-right"
                numberOfLines={1}
              >
                {item.name}
              </Text>
              <Badge
                label={
                  item.isAvailableForPurchase
                    ? STRINGS.products.availableBadge
                    : STRINGS.products.unavailableBadge
                }
                tone={item.isAvailableForPurchase ? "success" : "danger"}
              />
            </View>

            <Text
              className="text-[12px] text-on-surface-variant text-right"
              numberOfLines={1}
            >
              {item.description}
            </Text>

            <View className="flex-row items-center justify-between mt-1">
              <View className="flex-row items-center gap-1">
                {prefix ? (
                  <Text className="text-[11px] text-on-surface-variant">
                    {prefix}
                  </Text>
                ) : null}
                <Text className="font-extrabold text-[14px] text-primary">
                  {priceText}
                </Text>
              </View>

              <View className="flex-row items-center gap-1">
                <Ionicons
                  name={isInstant ? "flash-outline" : "time-outline"}
                  size={13}
                  color={isInstant ? COLORS.tertiary : COLORS.onSurfaceVariant}
                />
                <Text className="text-[11px] text-on-surface-variant">
                  {isInstant
                    ? STRINGS.products.instantDelivery
                    : STRINGS.products.manualDelivery}
                </Text>
              </View>
            </View>
          </View>
        </Card>
      </Pressable>
    );
  };

  return (
    <Screen scroll={false} contentClassName="gap-3 pb-0">
      <View className="gap-3">
        <Text className="font-extrabold text-[22px] text-on-surface text-right">
          {STRINGS.products.screenTitle}
        </Text>

        <Input
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder={STRINGS.products.searchPlaceholder}
          returnKeyType="search"
          rightAdornment={
            searchQuery ? (
              <Pressable onPress={() => setSearchQuery("")} hitSlop={8}>
                <Ionicons
                  name="close-circle"
                  size={18}
                  color={COLORS.onSurfaceVariant}
                />
              </Pressable>
            ) : (
              <Ionicons
                name="search-outline"
                size={18}
                color={COLORS.onSurfaceVariant}
              />
            )
          }
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="flex-row gap-2 py-0.5"
        >
          <Pressable
            onPress={() => setSelectedSectionId(null)}
            className={`px-3.5 py-2 rounded-xl border ${
              selectedSectionId === null
                ? "bg-primary border-primary"
                : "bg-surface-container border-outline"
            }`}
          >
            <Text
              className={`font-bold text-[12px] ${
                selectedSectionId === null
                  ? "text-on-primary"
                  : "text-on-surface"
              }`}
            >
              {STRINGS.products.allCategories}
            </Text>
          </Pressable>

          {sections.map((section) => {
            const active = selectedSectionId === section.id;
            return (
              <Pressable
                key={section.id}
                onPress={() => setSelectedSectionId(section.id)}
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
                  {section.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {productsQuery.isLoading ? (
        <LoadingState />
      ) : productsQuery.isError ? (
        <ErrorState
          message={productsQuery.error?.message}
          onRetry={() => void productsQuery.refetch()}
        />
      ) : (
        <FlatList
          data={products}
          keyExtractor={(item) => item.id}
          renderItem={renderProductCard}
          showsVerticalScrollIndicator={false}
          contentContainerClassName="pb-6 pt-1 flex-grow"
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
              tintColor={COLORS.primary}
              colors={[COLORS.primary]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              iconName="search-outline"
              title={STRINGS.products.emptySearchTitle}
              subtitle={STRINGS.products.emptySearchSubtitle}
            />
          }
        />
      )}
    </Screen>
  );
}
