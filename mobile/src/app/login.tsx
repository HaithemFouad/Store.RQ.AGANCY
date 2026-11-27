import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter, type Href } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Button, Card, Input, Screen } from "@/components/ui";
import { STRINGS } from "@/constants/strings";
import { COLORS } from "@/constants/theme";
import { useAuth } from "@/context/AuthContext";

function resolvePostAuthTarget(redirectTo?: string): Href {
  if (
    redirectTo === "/(tabs)/orders" ||
    redirectTo === "/(tabs)/wallet" ||
    redirectTo === "/(tabs)/account" ||
    redirectTo === "/(tabs)/products"
  ) {
    return redirectTo;
  }
  if (redirectTo?.startsWith("/products/")) {
    return redirectTo as Href;
  }
  return "/(tabs)";
}

export default function LoginScreen() {
  const router = useRouter();
  const { redirectTo } = useLocalSearchParams<{ redirectTo?: string }>();
  const { loginMock } = useAuth();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const handleLogin = () => {
    const trimmed = identifier.trim();
    if (!trimmed) {
      setErrorText(STRINGS.auth.validationRequiredIdentifier);
      return;
    }
    if (password.length < 6) {
      setErrorText(STRINGS.auth.validationRequiredPassword);
      return;
    }

    setErrorText(null);
    loginMock({
      email: trimmed.includes("@") ? trimmed : "customer@rqagency.app",
      displayName: trimmed.includes("@") ? trimmed.split("@")[0] : trimmed,
    });
    router.replace(resolvePostAuthTarget(redirectTo));
  };

  return (
    <Screen keyboardAware>
      <View className="flex-row items-center justify-between pt-2">
        <Pressable
          onPress={() => router.back()}
          className="flex-row items-center gap-1 py-1.5 px-3 rounded-xl bg-surface-container"
        >
          <Ionicons name="arrow-forward" size={18} color={COLORS.onSurface} />
          <Text className="font-bold text-[13px] text-on-surface">
            {STRINGS.common.back}
          </Text>
        </Pressable>
        <Text className="font-extrabold text-[18px] text-primary">
          {STRINGS.appName}
        </Text>
      </View>

      <View className="gap-1 pt-2">
        <Text className="font-extrabold text-[24px] text-on-surface text-right">
          {STRINGS.auth.loginTitle}
        </Text>
        <Text className="font-sans text-[13px] text-on-surface-variant text-right">
          {STRINGS.auth.loginSubtitle}
        </Text>
      </View>

      <Card variant="elevated" className="gap-4">
        <Input
          label={STRINGS.auth.emailOrUsername}
          placeholder={STRINGS.auth.emailPlaceholder}
          value={identifier}
          onChangeText={setIdentifier}
          autoCapitalize="none"
          keyboardType="email-address"
        />

        <Input
          label={STRINGS.auth.password}
          placeholder={STRINGS.auth.passwordPlaceholder}
          value={password}
          onChangeText={setPassword}
          secureTextEntry={!showPassword}
          leftAdornment={
            <Pressable onPress={() => setShowPassword((prev) => !prev)}>
              <Ionicons
                name={showPassword ? "eye-off-outline" : "eye-outline"}
                size={20}
                color={COLORS.outline}
              />
            </Pressable>
          }
        />

        {errorText ? (
          <Text className="font-semibold text-[12px] text-error text-right">
            {errorText}
          </Text>
        ) : null}

        <Button
          label={STRINGS.auth.loginAction}
          onPress={handleLogin}
          fullWidth
        />

        <Button
          label={STRINGS.auth.noAccountPrompt}
          variant="ghost"
          onPress={() =>
            router.replace({
              pathname: "/register",
              params: redirectTo ? { redirectTo } : undefined,
            })
          }
          fullWidth
        />
      </Card>
    </Screen>
  );
}
