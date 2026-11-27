import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import * as Linking from "expo-linking";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { AuthGate } from "@/components/AuthGate";
import {
  Button,
  Card,
  ErrorState,
  Input,
  LoadingState,
  Screen,
} from "@/components/ui";
import { EXTERNAL_LINKS } from "@/constants/links";
import { STRINGS } from "@/constants/strings";
import { COLORS } from "@/constants/theme";
import { useAuth } from "@/context/AuthContext";
import { useProfile, useUpdateProfileMutation } from "@/hooks/useProfile";

function formatJoinedDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("ar-EG", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function AccountContent() {
  const router = useRouter();
  const { logoutMock } = useAuth();
  const profileQuery = useProfile();
  const updateProfileMutation = useUpdateProfileMutation();

  const [isEditing, setIsEditing] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [saveNotice, setSaveNotice] = useState<string | null>(null);

  const profile = profileQuery.data;

  useEffect(() => {
    if (profile) {
      setFirstName(profile.firstName);
      setLastName(profile.lastName);
      setPhone(profile.phone);
      setEmail(profile.email);
    }
  }, [profile]);

  const handleOpenExternalLink = async (url: string) => {
    try {
      const supported = await Linking.canOpenURL(url);
      if (!supported) {
        Alert.alert(STRINGS.common.errorTitle, STRINGS.account.linkOpenError);
        return;
      }
      await Linking.openURL(url);
    } catch {
      Alert.alert(STRINGS.common.errorTitle, STRINGS.account.linkOpenError);
    }
  };

  const handleSaveProfile = async () => {
    setSaveNotice(null);
    await updateProfileMutation.mutateAsync({
      firstName,
      lastName,
      phone,
      email,
    });
    setIsEditing(false);
    setSaveNotice(STRINGS.account.saveProfileSuccess);
  };

  const handleLogoutPress = () => {
    Alert.alert(
      STRINGS.account.logoutConfirmTitle,
      STRINGS.account.logoutConfirmMessage,
      [
        { text: STRINGS.common.cancel, style: "cancel" },
        {
          text: STRINGS.auth.logoutAction,
          style: "destructive",
          onPress: () => logoutMock(),
        },
      ]
    );
  };

  if (profileQuery.isLoading) {
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  }

  if (profileQuery.isError || !profile) {
    return (
      <Screen>
        <ErrorState
          message={profileQuery.error?.message}
          onRetry={() => void profileQuery.refetch()}
        />
      </Screen>
    );
  }

  const appVersion = Constants.expoConfig?.version ?? "1.0.0";

  return (
    <Screen keyboardAware>
      <Text className="font-extrabold text-[22px] text-on-surface text-right">
        {STRINGS.account.screenTitle}
      </Text>

      <Card className="gap-3">
        <View className="flex-row items-center gap-3">
          <View className="w-14 h-14 rounded-2xl bg-primary/15 items-center justify-center">
            <Ionicons name="person-outline" size={26} color={COLORS.primary} />
          </View>
          <View className="flex-1 gap-0.5">
            <Text className="font-extrabold text-[17px] text-on-surface text-right">
              {profile.displayName}
            </Text>
            <Text className="text-[12px] text-on-surface-variant text-right">
              {profile.email}
            </Text>
          </View>
        </View>

        <View className="h-px bg-surface-container-highest" />

        <View className="gap-2">
          <View className="flex-row items-center justify-between">
            <Text className="text-[12px] text-on-surface-variant">
              {STRINGS.account.phoneLabel}
            </Text>
            <Text className="font-bold text-[13px] text-on-surface">
              {profile.phone}
            </Text>
          </View>

          <View className="flex-row items-center justify-between">
            <Text className="text-[12px] text-on-surface-variant">
              {STRINGS.account.joinedAtLabel}
            </Text>
            <Text className="text-[12px] text-on-surface">
              {formatJoinedDate(profile.joinedAt)}
            </Text>
          </View>
        </View>

        <Button
          label={
            isEditing ? STRINGS.common.cancel : STRINGS.account.editProfileTitle
          }
          variant="secondary"
          onPress={() => {
            setIsEditing((prev) => !prev);
            setSaveNotice(null);
          }}
        />
      </Card>

      {saveNotice ? (
        <Card className="border border-tertiary/50 bg-surface-container-high">
          <Text className="font-bold text-[13px] text-tertiary text-right">
            {saveNotice}
          </Text>
        </Card>
      ) : null}

      {isEditing ? (
        <Card className="gap-3.5">
          <Text className="font-extrabold text-[15px] text-on-surface text-right">
            {STRINGS.account.editProfileTitle}
          </Text>
          <Input
            label={STRINGS.account.firstNameLabel}
            value={firstName}
            onChangeText={setFirstName}
          />
          <Input
            label={STRINGS.account.lastNameLabel}
            value={lastName}
            onChangeText={setLastName}
          />
          <Input
            label={STRINGS.account.phoneLabel}
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
          />
          <Input
            label={STRINGS.account.emailLabel}
            value={email}
            onChangeText={setEmail}
            keyboardType="email-address"
          />
          <Button
            label={STRINGS.common.save}
            loading={updateProfileMutation.isPending}
            onPress={() => void handleSaveProfile()}
          />
        </Card>
      ) : null}

      <View className="gap-2">
        <Text className="font-extrabold text-[15px] text-on-surface text-right">
          {STRINGS.account.shortcutsTitle}
        </Text>
        <View className="flex-row gap-2.5">
          <Pressable
            onPress={() => router.push("/(tabs)/orders")}
            className="flex-1 active:opacity-85"
          >
            <Card className="items-center gap-1.5 p-4">
              <Ionicons
                name="receipt-outline"
                size={22}
                color={COLORS.primary}
              />
              <Text className="font-bold text-[13px] text-on-surface">
                {STRINGS.account.myOrdersShortcut}
              </Text>
            </Card>
          </Pressable>

          <Pressable
            onPress={() => router.push("/(tabs)/wallet")}
            className="flex-1 active:opacity-85"
          >
            <Card className="items-center gap-1.5 p-4">
              <Ionicons
                name="wallet-outline"
                size={22}
                color={COLORS.primary}
              />
              <Text className="font-bold text-[13px] text-on-surface">
                {STRINGS.account.myWalletShortcut}
              </Text>
            </Card>
          </Pressable>
        </View>
      </View>

      <Card className="gap-1 p-2">
        <Text className="font-extrabold text-[14px] text-on-surface text-right px-2 pt-1.5 pb-1">
          {STRINGS.account.linksTitle}
        </Text>

        <Pressable
          onPress={() => void handleOpenExternalLink(EXTERNAL_LINKS.support)}
          className="flex-row items-center justify-between p-3 rounded-xl active:bg-surface-container-high"
        >
          <View className="flex-row items-center gap-2.5">
            <Ionicons
              name="chatbubbles-outline"
              size={18}
              color={COLORS.onSurfaceVariant}
            />
            <Text className="font-bold text-[13px] text-on-surface">
              {STRINGS.account.supportLink}
            </Text>
          </View>
          <Ionicons
            name="open-outline"
            size={16}
            color={COLORS.onSurfaceVariant}
          />
        </Pressable>

        <Pressable
          onPress={() => void handleOpenExternalLink(EXTERNAL_LINKS.terms)}
          className="flex-row items-center justify-between p-3 rounded-xl active:bg-surface-container-high"
        >
          <View className="flex-row items-center gap-2.5">
            <Ionicons
              name="document-text-outline"
              size={18}
              color={COLORS.onSurfaceVariant}
            />
            <Text className="font-bold text-[13px] text-on-surface">
              {STRINGS.account.termsLink}
            </Text>
          </View>
          <Ionicons
            name="open-outline"
            size={16}
            color={COLORS.onSurfaceVariant}
          />
        </Pressable>

        <Pressable
          onPress={() => void handleOpenExternalLink(EXTERNAL_LINKS.privacy)}
          className="flex-row items-center justify-between p-3 rounded-xl active:bg-surface-container-high"
        >
          <View className="flex-row items-center gap-2.5">
            <Ionicons
              name="shield-outline"
              size={18}
              color={COLORS.onSurfaceVariant}
            />
            <Text className="font-bold text-[13px] text-on-surface">
              {STRINGS.account.privacyLink}
            </Text>
          </View>
          <Ionicons
            name="open-outline"
            size={16}
            color={COLORS.onSurfaceVariant}
          />
        </Pressable>
      </Card>

      <Button
        label={STRINGS.auth.logoutAction}
        variant="danger"
        onPress={handleLogoutPress}
      />

      <Text className="text-[11px] text-on-surface-variant text-center pb-2">
        {`${STRINGS.account.appVersionLabel}: v${appVersion}`}
      </Text>
    </Screen>
  );
}

export default function AccountTabScreen() {
  return (
    <AuthGate redirectTo="/(tabs)/account">
      <AccountContent />
    </AuthGate>
  );
}
