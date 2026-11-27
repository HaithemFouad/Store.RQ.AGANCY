import { Ionicons } from "@expo/vector-icons";
import { useQueryClient } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { AppState, Image, Pressable, Text, View } from "react-native";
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
import { useDeposit, useUploadDepositReceiptMutation } from "@/hooks/useWallet";
import { DEPOSIT_EXPIRY_MS } from "@/mocks/wallet";
import { formatEgp } from "@/utils/formatCurrency";

const MAX_RECEIPT_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);

function computeRemainingMs(
  expiresAt: string | null,
  createdAt: string
): number {
  const targetMs = expiresAt
    ? new Date(expiresAt).getTime()
    : new Date(createdAt).getTime() + DEPOSIT_EXPIRY_MS;
  if (Number.isNaN(targetMs)) return 0;
  return Math.max(0, targetMs - Date.now());
}

function formatCountdown(ms: number): string {
  const totalSeconds = Math.ceil(ms / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function DepositDetailsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();

  const depositQuery = useDeposit(id);
  const uploadMutation = useUploadDepositReceiptMutation();
  const deposit = depositQuery.data;

  const [remainingMs, setRemainingMs] = useState<number>(0);
  const [copied, setCopied] = useState(false);
  const [selectedImageUri, setSelectedImageUri] = useState<string | null>(null);
  const [receiptError, setReceiptError] = useState<string | null>(null);

  useEffect(() => {
    if (!deposit || deposit.status !== "pending") {
      setRemainingMs(0);
      return;
    }

    const syncTimer = () => {
      const next = computeRemainingMs(deposit.expiresAt, deposit.createdAt);
      setRemainingMs(next);
      if (next <= 0) {
        void queryClient.invalidateQueries({ queryKey: ["deposit", id] });
        void queryClient.invalidateQueries({ queryKey: ["deposits"] });
        void queryClient.invalidateQueries({ queryKey: ["activeDeposit"] });
      }
    };

    syncTimer();
    const interval = setInterval(syncTimer, 1000);
    const appStateSub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        syncTimer();
      }
    });

    return () => {
      clearInterval(interval);
      appStateSub.remove();
    };
  }, [deposit, id, queryClient]);

  const effectiveStatus = useMemo(() => {
    if (!deposit) return "expired" as const;
    if (deposit.status === "pending" && remainingMs <= 0) {
      return "expired" as const;
    }
    return deposit.status;
  }, [deposit, remainingMs]);

  const handleCopyReceiver = async (value: string) => {
    await Clipboard.setStringAsync(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const validateAndSelectAsset = (asset: ImagePicker.ImagePickerAsset) => {
    if (asset.mimeType && !ALLOWED_MIME_TYPES.has(asset.mimeType.toLowerCase())) {
      setReceiptError(STRINGS.deposit.invalidImageType);
      return;
    }
    if (typeof asset.fileSize === "number" && asset.fileSize > MAX_RECEIPT_BYTES) {
      setReceiptError(STRINGS.deposit.imageTooLarge);
      return;
    }
    setReceiptError(null);
    setSelectedImageUri(asset.uri);
  };

  const handlePickFromGallery = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      setReceiptError(STRINGS.deposit.permissionGalleryDenied);
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: false,
      quality: 0.85,
    });
    if (!result.canceled && result.assets[0]) {
      validateAndSelectAsset(result.assets[0]);
    }
  };

  const handlePickFromCamera = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setReceiptError(STRINGS.deposit.permissionCameraDenied);
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      allowsEditing: false,
      quality: 0.85,
    });
    if (!result.canceled && result.assets[0]) {
      validateAndSelectAsset(result.assets[0]);
    }
  };

  const handleUploadReceipt = async () => {
    if (!deposit || !selectedImageUri) return;
    setReceiptError(null);
    try {
      await uploadMutation.mutateAsync({
        depositId: deposit.id,
        receiptUri: selectedImageUri,
      });
      setSelectedImageUri(null);
    } catch (err) {
      setReceiptError(
        err instanceof Error ? err.message : STRINGS.common.errorFallback
      );
    }
  };

  if (depositQuery.isLoading) {
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  }

  if (depositQuery.isError) {
    return (
      <Screen>
        <ErrorState
          message={depositQuery.error?.message}
          onRetry={() => void depositQuery.refetch()}
        />
      </Screen>
    );
  }

  if (!deposit) {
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
          title={STRINGS.deposit.notFoundTitle}
          subtitle={STRINGS.deposit.notFoundSubtitle}
          actionLabel={STRINGS.common.back}
          onAction={() => router.back()}
        />
      </Screen>
    );
  }

  const statusMeta = resolveDepositStatusDisplay(effectiveStatus);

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

        <Badge label={statusMeta.label} tone={statusMeta.tone} />
      </View>

      <Text className="font-extrabold text-[20px] text-on-surface text-right">
        {STRINGS.deposit.detailsTitle}
      </Text>

      <Card className="gap-3">
        <Text className="text-[13px] text-on-surface-variant text-right leading-5">
          {statusMeta.description}
        </Text>

        <View className="h-px bg-surface-container-highest" />

        <View className="flex-row items-center justify-between">
          <Text className="text-[12px] text-on-surface-variant">
            {STRINGS.deposit.requestNumberLabel}
          </Text>
          <Text className="font-bold text-[13px] text-on-surface">
            {deposit.depositNumber}
          </Text>
        </View>

        <View className="flex-row items-center justify-between">
          <Text className="text-[12px] text-on-surface-variant">
            {STRINGS.deposit.methodLabel}
          </Text>
          <Text className="font-bold text-[13px] text-on-surface">
            {deposit.paymentMethod}
          </Text>
        </View>

        <View className="flex-row items-center justify-between">
          <Text className="text-[12px] text-on-surface-variant">
            {STRINGS.deposit.amountSummaryLabel}
          </Text>
          <Text className="font-extrabold text-[17px] text-primary">
            {formatEgp(deposit.amount)}
          </Text>
        </View>

        {deposit.senderNumber ? (
          <View className="flex-row items-center justify-between">
            <Text className="text-[12px] text-on-surface-variant">
              {STRINGS.deposit.senderSummaryLabel}
            </Text>
            <Text className="font-bold text-[13px] text-on-surface">
              {deposit.senderNumber}
            </Text>
          </View>
        ) : null}
      </Card>

      {effectiveStatus === "pending" ? (
        <Card className="gap-2 items-center border border-primary/40 bg-surface-container-high">
          <Text className="text-[12px] text-on-surface-variant">
            {STRINGS.deposit.countdownTitle}
          </Text>
          <Text className="font-extrabold text-[28px] text-primary">
            {formatCountdown(remainingMs)}
          </Text>
        </Card>
      ) : null}

      {deposit.receiverAccount ? (
        <Card className="gap-2.5">
          <Text className="font-extrabold text-[15px] text-on-surface text-right">
            {STRINGS.deposit.receiverSectionTitle}
          </Text>
          {deposit.receiverTitle ? (
            <Text className="text-[12px] text-on-surface-variant text-right">
              {deposit.receiverTitle}
            </Text>
          ) : null}
          <View className="flex-row items-center justify-between gap-2 p-3 rounded-xl bg-surface-container-lowest">
            <Text
              selectable
              className="flex-1 font-extrabold text-[14px] text-on-surface text-left"
            >
              {deposit.receiverAccount}
            </Text>
            <Pressable
              onPress={() => void handleCopyReceiver(deposit.receiverAccount ?? "")}
              className="flex-row items-center gap-1 px-3 py-1.5 rounded-xl bg-primary"
            >
              <Ionicons
                name={copied ? "checkmark-outline" : "copy-outline"}
                size={14}
                color={COLORS.onPrimary}
              />
              <Text className="font-bold text-[12px] text-on-primary">
                {copied
                  ? STRINGS.deposit.copiedReceiver
                  : STRINGS.deposit.copyReceiver}
              </Text>
            </Pressable>
          </View>
        </Card>
      ) : null}

      {effectiveStatus === "rejected" && deposit.rejectionReason ? (
        <Card className="gap-1.5 border border-error/50 bg-error-container/20">
          <Text className="font-extrabold text-[14px] text-error text-right">
            {STRINGS.deposit.rejectionReasonTitle}
          </Text>
          <Text className="text-[13px] text-on-surface text-right leading-5">
            {deposit.rejectionReason}
          </Text>
        </Card>
      ) : null}

      {effectiveStatus === "pending" ? (
        <Card className="gap-3">
          <Text className="font-extrabold text-[15px] text-on-surface text-right">
            {STRINGS.deposit.receiptSectionTitle}
          </Text>

          <View className="flex-row gap-2.5">
            <View className="flex-1">
              <Button
                label={STRINGS.deposit.pickFromGallery}
                variant="secondary"
                onPress={() => void handlePickFromGallery()}
              />
            </View>
            <View className="flex-1">
              <Button
                label={STRINGS.deposit.pickFromCamera}
                variant="secondary"
                onPress={() => void handlePickFromCamera()}
              />
            </View>
          </View>

          {selectedImageUri ? (
            <View className="gap-3">
              <Image
                source={{ uri: selectedImageUri }}
                className="w-full h-48 rounded-2xl bg-surface-container-high"
                resizeMode="cover"
              />
              <Button
                label={STRINGS.deposit.uploadReceiptAction}
                loading={uploadMutation.isPending}
                onPress={() => void handleUploadReceipt()}
              />
            </View>
          ) : null}

          {receiptError ? (
            <Text className="text-[12px] text-error text-right">
              {receiptError}
            </Text>
          ) : null}
        </Card>
      ) : deposit.receiptUrl ? (
        <Card className="gap-2 border border-tertiary/40">
          <View className="flex-row items-center gap-2">
            <Ionicons
              name="checkmark-circle"
              size={18}
              color={COLORS.tertiary}
            />
            <Text className="font-bold text-[13px] text-tertiary">
              {STRINGS.deposit.receiptUploadedLabel}
            </Text>
          </View>
          {deposit.receiptUrl.startsWith("file://") ||
          deposit.receiptUrl.startsWith("content://") ? (
            <Image
              source={{ uri: deposit.receiptUrl }}
              className="w-full h-40 rounded-2xl bg-surface-container-high"
              resizeMode="cover"
            />
          ) : null}
        </Card>
      ) : null}

      {effectiveStatus === "expired" ? (
        <Button
          label={STRINGS.deposit.createNewAfterExpiry}
          onPress={() => router.replace("/wallet/deposit/new" as Href)}
        />
      ) : null}
    </Screen>
  );
}
