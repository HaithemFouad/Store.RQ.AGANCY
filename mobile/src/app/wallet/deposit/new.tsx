import { Ionicons } from "@expo/vector-icons";
import { useRouter, type Href } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import {
  Button,
  Card,
  ErrorState,
  Input,
  LoadingState,
  Screen,
} from "@/components/ui";
import { STRINGS } from "@/constants/strings";
import { COLORS } from "@/constants/theme";
import {
  useActiveDeposit,
  useCreateDepositMutation,
  usePaymentMethods,
} from "@/hooks/useWallet";
import { formatEgp } from "@/utils/formatCurrency";

const EGYPTIAN_MOBILE_REGEX = /^01[0125]\d{8}$/;

export default function NewDepositScreen() {
  const router = useRouter();
  const activeQuery = useActiveDeposit();
  const methodsQuery = usePaymentMethods();
  const createMutation = useCreateDepositMutation();

  const methods = useMemo(
    () => methodsQuery.data ?? [],
    [methodsQuery.data]
  );

  const [selectedMethodId, setSelectedMethodId] = useState<string | null>(null);
  const [amountText, setAmountText] = useState("");
  const [senderNumber, setSenderNumber] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (methods.length > 0 && !selectedMethodId) {
      setSelectedMethodId(methods[0].id);
    }
  }, [methods, selectedMethodId]);

  const selectedMethod = useMemo(
    () => methods.find((m) => m.id === selectedMethodId) ?? null,
    [methods, selectedMethodId]
  );

  if (activeQuery.isLoading || methodsQuery.isLoading) {
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  }

  if (activeQuery.isError || methodsQuery.isError) {
    return (
      <Screen>
        <ErrorState
          message={
            activeQuery.error?.message || methodsQuery.error?.message
          }
          onRetry={() => {
            void activeQuery.refetch();
            void methodsQuery.refetch();
          }}
        />
      </Screen>
    );
  }

  // Enforce single active deposit rule: do not open a new form if one is active
  if (activeQuery.data) {
    const active = activeQuery.data;
    return (
      <Screen contentClassName="flex-1 justify-center">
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
          <Button
            label={STRINGS.deposit.viewActiveAction}
            onPress={() =>
              router.replace(`/wallet/deposit/${active.id}` as Href)
            }
          />
        </Card>
      </Screen>
    );
  }

  const handleSubmit = async () => {
    if (!selectedMethod) return;

    const cleanAmount = Number(amountText.trim());
    if (!amountText.trim() || Number.isNaN(cleanAmount) || cleanAmount <= 0) {
      setFormError(STRINGS.deposit.invalidAmountError);
      return;
    }

    if (cleanAmount < selectedMethod.minAmount) {
      setFormError(
        `${STRINGS.deposit.minAmountError}: ${formatEgp(selectedMethod.minAmount)}`
      );
      return;
    }

    if (cleanAmount > selectedMethod.maxAmount) {
      setFormError(
        `${STRINGS.deposit.maxAmountError}: ${formatEgp(selectedMethod.maxAmount)}`
      );
      return;
    }

    const cleanSender = senderNumber.trim();
    if (!cleanSender) {
      setFormError(STRINGS.deposit.senderRequiredError);
      return;
    }

    if (
      selectedMethod.requiresEgyptianMobile &&
      !EGYPTIAN_MOBILE_REGEX.test(cleanSender)
    ) {
      setFormError(STRINGS.deposit.invalidEgyptianMobileError);
      return;
    }

    setFormError(null);
    try {
      const created = await createMutation.mutateAsync({
        paymentMethodId: selectedMethod.id,
        amount: cleanAmount,
        senderNumber: cleanSender,
      });
      router.replace(`/wallet/deposit/${created.id}` as Href);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : STRINGS.common.errorFallback
      );
    }
  };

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
      </View>

      <Text className="font-extrabold text-[22px] text-on-surface text-right">
        {STRINGS.deposit.newTitle}
      </Text>

      <View className="gap-2.5">
        <Text className="font-extrabold text-[15px] text-on-surface text-right">
          {STRINGS.deposit.selectMethodTitle}
        </Text>

        {methods.map((method) => {
          const active = method.id === selectedMethodId;
          return (
            <Pressable
              key={method.id}
              onPress={() => {
                setSelectedMethodId(method.id);
                setFormError(null);
              }}
            >
              <Card
                className={`gap-1 p-3.5 border ${
                  active
                    ? "border-primary bg-surface-container-high"
                    : "border-outline"
                }`}
              >
                <View className="flex-row items-center justify-between">
                  <Text className="font-extrabold text-[14px] text-on-surface">
                    {method.name}
                  </Text>
                  <Text className="text-[11px] text-primary font-bold">
                    {`${formatEgp(method.minAmount)} - ${formatEgp(method.maxAmount)}`}
                  </Text>
                </View>
                <Text className="text-[12px] text-on-surface-variant text-right">
                  {method.subtitle}
                </Text>
              </Card>
            </Pressable>
          );
        })}
      </View>

      <Card className="gap-4">
        <Input
          label={STRINGS.deposit.amountLabel}
          value={amountText}
          onChangeText={(t) => {
            setAmountText(t);
            setFormError(null);
          }}
          placeholder={STRINGS.deposit.amountPlaceholder}
          keyboardType="numeric"
        />

        <Input
          label={STRINGS.deposit.senderLabel}
          value={senderNumber}
          onChangeText={(t) => {
            setSenderNumber(t);
            setFormError(null);
          }}
          placeholder={STRINGS.deposit.senderPlaceholder}
          keyboardType={
            selectedMethod?.requiresEgyptianMobile ? "phone-pad" : "default"
          }
        />

        {formError ? (
          <Text className="text-[12px] text-error text-right">{formError}</Text>
        ) : null}

        <Button
          label={STRINGS.deposit.createAction}
          loading={createMutation.isPending}
          onPress={() => void handleSubmit()}
        />
      </Card>
    </Screen>
  );
}
