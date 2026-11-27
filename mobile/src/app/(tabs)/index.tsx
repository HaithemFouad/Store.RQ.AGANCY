import { Ionicons } from "@expo/vector-icons";
import { useRouter, type Href } from "expo-router";
import {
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
  LoadingState,
  Screen,
} from "@/components/ui";
import { STRINGS } from "@/constants/strings";
import { COLORS } from "@/constants/theme";
import { useAuth } from "@/context/AuthContext";
import { useHome } from "@/hooks/useHome";
import { useProducts, useSections } from "@/hooks/useProducts";
import { useWallet } from "@/hooks/useWallet";
import { formatEgp } from "@/utils/formatCurrency";

export default function HomeTabScreen() {
  const router = useRouter();
  const { isLoggedIn, user } = useAuth();

  const homeQuery = useHome();
  const sectionsQuery = useSections();
  const productsQuery = useProducts({});
  const walletQuery = useWallet();

  const isLoading =
    homeQuery.isLoading ||
    sectionsQuery.isLoading ||
    productsQuery.isLoading;
  const isError =
    homeQuery.isError || sectionsQuery.isError || productsQuery.isError;
  const isRefreshing =
    homeQuery.isRefetching ||
    sectionsQuery.isRefetching ||
    productsQuery.isRefetching ||
    (isLoggedIn && walletQuery.isRefetching);

  const handleRefresh = () => {
    void homeQuery.refetch();
    void sectionsQuery.refetch();
    void productsQuery.refetch();
    if (isLoggedIn) {
      void walletQuery.refetch();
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
          message={
            homeQuery.error?.message ||
            sectionsQuery.error?.message ||
            productsQuery.error?.message
          }
          onRetry={handleRefresh}
        />
      </Screen>
    );
  }

  const home = homeQuery.data;
  const sections = sectionsQuery.data ?? [];
  const featuredProducts = (productsQuery.data ?? []).slice(0, 4);
  const walletBalance = walletQuery.data?.wallet.balance ?? 0;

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
      <View className="gap-1">
        <Text className="font-extrabold text-[22px] text-on-surface text-right">
          {isLoggedIn && user
            ? `${STRINGS.home.userWelcomePrefix} ${user.displayName}`
            : STRINGS.home.guestWelcome}
        </Text>
        <Text className="text-[13px] text-on-surface-variant text-right">
          {STRINGS.home.subtitle}
        </Text>
      </View>

      {isLoggedIn ? (
        <Pressable
          onPress={() => router.push("/(tabs)/wallet")}
          className="active:opacity-85"
        >
          <Card className="flex-row items-center justify-between bg-surface-container-high border border-primary/25 p-4">
            <View className="gap-1">
              <Text className="text-[12px] text-on-surface-variant text-right">
                {STRINGS.home.walletCardTitle}
              </Text>
              <Text className="font-extrabold text-[20px] text-primary text-right">
                {formatEgp(walletBalance)}
              </Text>
              <Text className="text-[11px] text-on-surface-variant text-right">
                {STRINGS.home.openWalletHint}
              </Text>
            </View>
            <View className="w-11 h-11 rounded-2xl bg-primary/15 items-center justify-center">
              <Ionicons name="wallet-outline" size={22} color={COLORS.primary} />
            </View>
          </Card>
        </Pressable>
      ) : null}

      {home?.announcementText ? (
        <Card className="flex-row items-center gap-2.5 p-3 bg-surface-container-high">
          <Badge label={STRINGS.home.instantBadge} tone="warning" />
          <Text
            className="flex-1 text-[12px] text-on-surface text-right"
            numberOfLines={2}
          >
            {home.announcementText}
          </Text>
        </Card>
      ) : null}

      {home && home.banners.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="flex-row gap-3"
        >
          {home.banners.map((banner) => (
            <Pressable
              key={banner.id}
              onPress={() => {
                if (banner.linkUrl) {
                  router.push(banner.linkUrl as Href);
                }
              }}
              className="w-72 active:opacity-85"
            >
              <Card className="gap-2 p-4 bg-surface-container-high border border-primary/20">
                {banner.badgeText ? (
                  <View className="self-start">
                    <Badge label={banner.badgeText} tone="success" />
                  </View>
                ) : null}
                <Text className="font-extrabold text-[15px] text-on-surface text-right">
                  {banner.title}
                </Text>
                <Text className="text-[12px] text-on-surface-variant text-right leading-5">
                  {banner.subtitle}
                </Text>
              </Card>
            </Pressable>
          ))}
        </ScrollView>
      ) : null}

      {home && home.trustBadges.length > 0 ? (
        <View className="flex-row gap-2">
          {home.trustBadges.map((badge) => (
            <Card
              key={badge.id}
              className="flex-1 items-center gap-1.5 p-2.5"
            >
              <Ionicons
                name={badge.iconName}
                size={18}
                color={COLORS.tertiary}
              />
              <Text
                className="text-[11px] font-bold text-on-surface text-center"
                numberOfLines={2}
              >
                {badge.label}
              </Text>
            </Card>
          ))}
        </View>
      ) : null}

      {sections.length === 0 && featuredProducts.length === 0 ? (
        <EmptyState
          iconName="storefront-outline"
          title={STRINGS.home.emptyTitle}
          subtitle={STRINGS.home.emptySubtitle}
        />
      ) : (
        <>
          {sections.length > 0 ? (
            <View className="gap-2.5">
              <View className="flex-row items-center justify-between">
                <Text className="font-extrabold text-[16px] text-on-surface">
                  {STRINGS.home.categoriesTitle}
                </Text>
                <Pressable onPress={() => router.push("/(tabs)/products")}>
                  <Text className="font-bold text-[12px] text-primary">
                    {STRINGS.home.viewAllProducts}
                  </Text>
                </Pressable>
              </View>

              <View className="flex-row flex-wrap gap-2.5">
                {sections.map((section) => (
                  <Pressable
                    key={section.id}
                    onPress={() => router.push("/(tabs)/products")}
                    className="w-[48%] active:opacity-85"
                  >
                    <Card className="gap-1.5 p-3.5">
                      <Text
                        className="font-extrabold text-[14px] text-on-surface text-right"
                        numberOfLines={1}
                      >
                        {section.name}
                      </Text>
                      <Text
                        className="text-[11px] text-on-surface-variant text-right"
                        numberOfLines={2}
                      >
                        {section.description}
                      </Text>
                    </Card>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : null}

          {featuredProducts.length > 0 ? (
            <View className="gap-2.5">
              <View className="flex-row items-center justify-between">
                <Text className="font-extrabold text-[16px] text-on-surface">
                  {STRINGS.home.featuredProductsTitle}
                </Text>
                <Pressable onPress={() => router.push("/(tabs)/products")}>
                  <Text className="font-bold text-[12px] text-primary">
                    {STRINGS.home.viewAllProducts}
                  </Text>
                </Pressable>
              </View>

              {featuredProducts.map((product) => (
                <Pressable
                  key={product.id}
                  onPress={() => router.push(`/products/${product.id}`)}
                  className="active:opacity-85"
                >
                  <Card className="flex-row items-center gap-3 p-3.5">
                    {product.logo ? (
                      <Image
                        source={{ uri: product.logo }}
                        className="w-12 h-12 rounded-xl bg-surface-container-high"
                        resizeMode="cover"
                      />
                    ) : (
                      <View className="w-12 h-12 rounded-xl bg-surface-container-high items-center justify-center">
                        <Ionicons
                          name="game-controller-outline"
                          size={22}
                          color={COLORS.primary}
                        />
                      </View>
                    )}

                    <View className="flex-1 gap-0.5">
                      <Text
                        className="font-extrabold text-[14px] text-on-surface text-right"
                        numberOfLines={1}
                      >
                        {product.name}
                      </Text>
                      <Text
                        className="text-[11px] text-on-surface-variant text-right"
                        numberOfLines={1}
                      >
                        {product.description}
                      </Text>
                    </View>

                    <Text className="font-extrabold text-[13px] text-primary">
                      {formatEgp(product.sellPrice)}
                    </Text>
                  </Card>
                </Pressable>
              ))}
            </View>
          ) : null}
        </>
      )}
    </Screen>
  );
}
