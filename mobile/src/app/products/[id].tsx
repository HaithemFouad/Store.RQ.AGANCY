import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Image, Pressable, Text, View, type KeyboardTypeOptions } from "react-native";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  LoadingState,
  Screen,
} from "@/components/ui";
import { STRINGS } from "@/constants/strings";
import { COLORS } from "@/constants/theme";
import { useAuth } from "@/context/AuthContext";
import { useProduct } from "@/hooks/useProducts";
import type {
  ProductFieldKind,
  PublicStoreProductField,
  PublicStoreProductPackage,
} from "@/types/product";

function formatPrice(value: number): string {
  return Number.isInteger(value) ? String(value) : value.toFixed(2);
}

function getKeyboardType(kind: ProductFieldKind): KeyboardTypeOptions {
  switch (kind) {
    case "quantity":
    case "amount":
    case "number":
      return "numeric";
    case "egypt_phone":
      return "phone-pad";
    case "email":
      return "email-address";
    default:
      return "default";
  }
}

export default function ProductDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { isLoggedIn } = useAuth();

  const productQuery = useProduct(id);
  const product = productQuery.data;

  const [selectedServerId, setSelectedServerId] = useState<string | null>(null);
  const [selectedPackageId, setSelectedPackageId] = useState<string | null>(
    null
  );
  const [fieldValues, setFieldValues] = useState<Record<string, string>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [packageError, setPackageError] = useState<string | null>(null);
  const [showLoginPrompt, setShowLoginPrompt] = useState(false);
  const [mockConfirmed, setMockConfirmed] = useState<{
    packageName?: string;
    totalPrice: number;
  } | null>(null);

  const isServerFirst = product?.openingType === "server_first";
  const isPackagesMode =
    !isServerFirst && product?.pricingType === "packages";

  const servers = useMemo(() => product?.servers ?? [], [product?.servers]);

  const activePackages: PublicStoreProductPackage[] = useMemo(() => {
    if (!product) return [];
    if (isServerFirst) {
      const server = servers.find((s) => s.id === selectedServerId);
      return (server?.packages ?? [])
        .filter((p) => p.isActive)
        .sort((a, b) => a.order - b.order);
    }
    if (isPackagesMode) {
      return (product.packages ?? [])
        .filter((p) => p.isActive)
        .sort((a, b) => a.order - b.order);
    }
    return [];
  }, [isPackagesMode, isServerFirst, product, selectedServerId, servers]);

  useEffect(() => {
    if (!product) return;
    if (isServerFirst && servers.length > 0 && !selectedServerId) {
      const firstServer = servers[0];
      setSelectedServerId(firstServer.id);
      const firstPkg = firstServer.packages.find((p) => p.isActive);
      setSelectedPackageId(firstPkg?.id ?? null);
    } else if (isPackagesMode && !selectedPackageId) {
      const firstPkg = (product.packages ?? [])
        .filter((p) => p.isActive)
        .sort((a, b) => a.order - b.order)[0];
      if (firstPkg) setSelectedPackageId(firstPkg.id);
    }
  }, [isPackagesMode, isServerFirst, product, selectedPackageId, selectedServerId, servers]);

  const selectedPackage = useMemo(
    () => activePackages.find((p) => p.id === selectedPackageId) ?? null,
    [activePackages, selectedPackageId]
  );

  const sortedFields = useMemo(
    () => [...(product?.fields ?? [])].sort((a, b) => a.order - b.order),
    [product?.fields]
  );

  const finalPrice = useMemo(() => {
    if (!product) return 0;
    if (isServerFirst || isPackagesMode) {
      return selectedPackage?.sellPrice ?? product.sellPrice;
    }
    return product.singlePrice?.sellPrice ?? product.sellPrice;
  }, [isPackagesMode, isServerFirst, product, selectedPackage]);

  const handleSelectServer = (serverId: string) => {
    setSelectedServerId(serverId);
    setPackageError(null);
    setMockConfirmed(null);
    const server = servers.find((s) => s.id === serverId);
    const firstPkg = server?.packages
      .filter((p) => p.isActive)
      .sort((a, b) => a.order - b.order)[0];
    setSelectedPackageId(firstPkg?.id ?? null);
  };

  const handleFieldChange = (fieldId: string, value: string) => {
    setFieldValues((prev) => ({ ...prev, [fieldId]: value }));
    setMockConfirmed(null);
    if (fieldErrors[fieldId]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[fieldId];
        return next;
      });
    }
  };

  const validateForm = (): boolean => {
    const nextErrors: Record<string, string> = {};
    let valid = true;

    if ((isServerFirst || isPackagesMode) && !selectedPackage) {
      setPackageError(STRINGS.products.selectPackageError);
      valid = false;
    } else {
      setPackageError(null);
    }

    for (const field of sortedFields) {
      const raw = (fieldValues[field.id] ?? "").trim();
      if (field.required && !raw) {
        nextErrors[field.id] = STRINGS.products.fieldRequiredError;
        valid = false;
        continue;
      }

      if (raw && field.validationPattern) {
        try {
          const regex = new RegExp(field.validationPattern);
          if (!regex.test(raw)) {
            nextErrors[field.id] = STRINGS.products.fieldPatternError;
            valid = false;
            continue;
          }
        } catch {
          // Ignore malformed regex from data
        }
      }

      if (
        raw &&
        (field.kind === "quantity" ||
          field.kind === "amount" ||
          field.kind === "number")
      ) {
        const num = Number(raw);
        if (Number.isNaN(num)) {
          nextErrors[field.id] = STRINGS.products.fieldPatternError;
          valid = false;
          continue;
        }
        if (typeof field.min === "number" && num < field.min) {
          nextErrors[field.id] = `${STRINGS.products.fieldPatternError} (${field.min}+)`;
          valid = false;
          continue;
        }
        if (typeof field.max === "number" && num > field.max) {
          nextErrors[field.id] = `${STRINGS.products.fieldPatternError} (≤ ${field.max})`;
          valid = false;
          continue;
        }
      }
    }

    setFieldErrors(nextErrors);
    return valid;
  };

  const handleBuy = () => {
    if (!product) return;

    if (!isLoggedIn) {
      setShowLoginPrompt(true);
      return;
    }

    if (!validateForm()) return;

    setShowLoginPrompt(false);
    setMockConfirmed({
      packageName: selectedPackage?.name,
      totalPrice: finalPrice,
    });
  };

  const handleOpenLogin = () => {
    if (!product) return;
    const redirectTarget = `/products/${product.id}`;
    router.push({
      pathname: "/login",
      params: { redirectTo: redirectTarget },
    } as Href);
  };

  const renderDynamicField = (field: PublicStoreProductField) => {
    const value = fieldValues[field.id] ?? "";
    const error = fieldErrors[field.id];
    const labelText = field.required ? `${field.label} *` : field.label;

    if (field.kind === "select" && field.options?.length) {
      return (
        <View key={field.id} className="gap-1.5">
          <Text className="font-bold text-[13px] text-on-surface text-right">
            {labelText}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {field.options.map((option) => {
              const selected = value === option;
              return (
                <Pressable
                  key={option}
                  onPress={() => handleFieldChange(field.id, option)}
                  className={`px-3.5 py-2.5 rounded-xl border ${
                    selected
                      ? "bg-primary border-primary"
                      : "bg-surface-container border-outline"
                  }`}
                >
                  <Text
                    className={`font-bold text-[12px] ${
                      selected ? "text-on-primary" : "text-on-surface"
                    }`}
                  >
                    {option}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {error ? (
            <Text className="text-[12px] text-error text-right">{error}</Text>
          ) : null}
        </View>
      );
    }

    return (
      <Input
        key={field.id}
        label={labelText}
        value={value}
        onChangeText={(text) => handleFieldChange(field.id, text)}
        placeholder={field.placeholder}
        keyboardType={getKeyboardType(field.kind)}
        multiline={field.kind === "notes"}
        numberOfLines={field.kind === "notes" ? 3 : 1}
        error={error}
      />
    );
  };

  if (productQuery.isLoading) {
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  }

  if (productQuery.isError) {
    return (
      <Screen>
        <ErrorState
          message={productQuery.error?.message}
          onRetry={() => void productQuery.refetch()}
        />
      </Screen>
    );
  }

  if (!product) {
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
          iconName="cube-outline"
          title={STRINGS.products.notFoundTitle}
          subtitle={STRINGS.products.notFoundSubtitle}
          actionLabel={STRINGS.common.back}
          onAction={() => router.back()}
        />
      </Screen>
    );
  }

  const isInstant =
    product.fulfillment === "auto" || product.fulfillment === "api";

  return (
    <Screen keyboardAware>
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

        <Badge
          label={
            product.isAvailableForPurchase
              ? STRINGS.products.availableBadge
              : STRINGS.products.unavailableBadge
          }
          tone={product.isAvailableForPurchase ? "success" : "danger"}
        />
      </View>

      <Card className="gap-3">
        <View className="flex-row items-center gap-3">
          {product.logo ? (
            <Image
              source={{ uri: product.logo }}
              className="w-16 h-16 rounded-2xl bg-surface-container-high"
              resizeMode="cover"
            />
          ) : (
            <View className="w-16 h-16 rounded-2xl bg-surface-container-high items-center justify-center">
              <Ionicons
                name="game-controller-outline"
                size={30}
                color={COLORS.primary}
              />
            </View>
          )}

          <View className="flex-1 gap-1">
            <Text className="font-extrabold text-[18px] text-on-surface text-right">
              {product.name}
            </Text>
            <View className="flex-row items-center gap-1.5">
              <Ionicons
                name={isInstant ? "flash-outline" : "time-outline"}
                size={14}
                color={isInstant ? COLORS.tertiary : COLORS.onSurfaceVariant}
              />
              <Text className="text-[12px] text-on-surface-variant">
                {isInstant
                  ? STRINGS.products.instantDelivery
                  : STRINGS.products.manualDelivery}
              </Text>
            </View>
          </View>
        </View>

        <Text className="text-[13px] text-on-surface-variant text-right leading-5">
          {product.description}
        </Text>
      </Card>

      {isServerFirst ? (
        <View className="gap-2">
          <Text className="font-extrabold text-[15px] text-on-surface text-right">
            {STRINGS.products.selectServerTitle}
          </Text>
          <View className="flex-row flex-wrap gap-2">
            {servers.map((server) => {
              const active = selectedServerId === server.id;
              return (
                <Pressable
                  key={server.id}
                  onPress={() => handleSelectServer(server.id)}
                  className={`px-4 py-2.5 rounded-xl border ${
                    active
                      ? "bg-primary border-primary"
                      : "bg-surface-container border-outline"
                  }`}
                >
                  <Text
                    className={`font-bold text-[13px] ${
                      active ? "text-on-primary" : "text-on-surface"
                    }`}
                  >
                    {server.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {isServerFirst || isPackagesMode ? (
        <View className="gap-2">
          <Text className="font-extrabold text-[15px] text-on-surface text-right">
            {STRINGS.products.selectPackageTitle}
          </Text>

          <View className="gap-2.5">
            {activePackages.map((pkg) => {
              const active = selectedPackageId === pkg.id;
              return (
                <Pressable
                  key={pkg.id}
                  onPress={() => {
                    setSelectedPackageId(pkg.id);
                    setPackageError(null);
                    setMockConfirmed(null);
                  }}
                >
                  <Card
                    className={`flex-row items-center justify-between p-3.5 border ${
                      active ? "border-primary bg-surface-container-high" : "border-outline"
                    }`}
                  >
                    <View className="flex-1 gap-0.5">
                      <Text className="font-bold text-[14px] text-on-surface text-right">
                        {pkg.name}
                      </Text>
                      {pkg.bonus ? (
                        <Text className="text-[11px] text-tertiary text-right">
                          {pkg.bonus}
                        </Text>
                      ) : null}
                    </View>
                    <Text className="font-extrabold text-[14px] text-primary">
                      {`${formatPrice(pkg.sellPrice)} ${STRINGS.common.currencyEgp}`}
                    </Text>
                  </Card>
                </Pressable>
              );
            })}
          </View>

          {packageError ? (
            <Text className="text-[12px] text-error text-right">
              {packageError}
            </Text>
          ) : null}
        </View>
      ) : null}

      {sortedFields.length > 0 ? (
        <Card className="gap-3.5">
          <Text className="font-extrabold text-[15px] text-on-surface text-right">
            {STRINGS.products.customerFieldsTitle}
          </Text>
          {sortedFields.map(renderDynamicField)}
        </Card>
      ) : null}

      <Card className="flex-row items-center justify-between">
        <Text className="font-bold text-[14px] text-on-surface-variant">
          {STRINGS.products.selectedPriceLabel}
        </Text>
        <Text className="font-extrabold text-[20px] text-primary">
          {`${formatPrice(finalPrice)} ${STRINGS.common.currencyEgp}`}
        </Text>
      </Card>

      {showLoginPrompt && !isLoggedIn ? (
        <Card className="gap-3 border border-primary/50">
          <View className="gap-1">
            <Text className="font-extrabold text-[15px] text-on-surface text-right">
              {STRINGS.products.loginToBuyTitle}
            </Text>
            <Text className="text-[12px] text-on-surface-variant text-right">
              {STRINGS.products.loginToBuySubtitle}
            </Text>
          </View>
          <Button
            label={STRINGS.auth.loginAction}
            onPress={handleOpenLogin}
          />
        </Card>
      ) : null}

      {mockConfirmed ? (
        <Card className="gap-2 border border-tertiary/60 bg-surface-container-high">
          <View className="flex-row items-center gap-2">
            <Ionicons name="checkmark-circle" size={20} color={COLORS.tertiary} />
            <Text className="font-extrabold text-[15px] text-tertiary text-right">
              {STRINGS.products.mockOrderSuccessTitle}
            </Text>
          </View>
          <Text className="text-[12px] text-on-surface-variant text-right leading-5">
            {STRINGS.products.mockOrderSuccessSubtitle}
          </Text>
          <Text className="font-bold text-[13px] text-on-surface text-right">
            {mockConfirmed.packageName
              ? `${mockConfirmed.packageName} — ${formatPrice(mockConfirmed.totalPrice)} ${STRINGS.common.currencyEgp}`
              : `${formatPrice(mockConfirmed.totalPrice)} ${STRINGS.common.currencyEgp}`}
          </Text>
          <Button
            label={STRINGS.products.viewMyOrdersAction}
            variant="secondary"
            onPress={() => router.push("/(tabs)/orders")}
          />
        </Card>
      ) : null}

      <Button
        label={
          product.isAvailableForPurchase
            ? STRINGS.products.buyAction
            : STRINGS.products.unavailableBadge
        }
        onPress={handleBuy}
        disabled={!product.isAvailableForPurchase}
      />
    </Screen>
  );
}
