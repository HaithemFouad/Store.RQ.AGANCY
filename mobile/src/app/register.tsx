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

export default function RegisterScreen() {
  const router = useRouter();
  const { redirectTo } = useLocalSearchParams<{ redirectTo?: string }>();
  const { registerMock } = useAuth();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);

  const handleRegister = () => {
    const cleanName = fullName.trim();
    const cleanEmail = email.trim();
    if (!cleanName) {
      setErrorText(STRINGS.auth.validationRequiredName);
      return;
    }
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setErrorText(STRINGS.auth.validationRequiredEmail);
      return;
    }
    if (password.length < 6) {
      setErrorText(STRINGS.auth.validationRequiredPassword);
      return;
    }

    setErrorText(null);
    registerMock({
      displayName: cleanName,
      email: cleanEmail,
      phone: phone.trim() || undefined,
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
          {STRINGS.auth.registerTitle}
        </Text>
        <Text className="font-sans text-[13px] text-on-surface-variant text-right">
          {STRINGS.auth.registerSubtitle}
        </Text>
      </View>

      <Card variant="elevated" className="gap-4">
        <Input
          label={STRINGS.auth.fullName}
          placeholder={STRINGS.auth.fullNamePlaceholder}
          value={fullName}
          onChangeText={setFullName}
        />

        <Input
          label={STRINGS.auth.email}
          placeholder={STRINGS.auth.emailPlaceholder}
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
        />

        <Input
          label={STRINGS.auth.phone}
          placeholder={STRINGS.auth.phonePlaceholder}
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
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
          label={STRINGS.auth.registerAction}
          onPress={handleRegister}
          fullWidth
        />

        <Button
          label={STRINGS.auth.hasAccountPrompt}
          variant="ghost"
          onPress={() =>
            router.replace({
              pathname: "/login",
              params: redirectTo ? { redirectTo } : undefined,
            })
          }
          fullWidth
        />
      </Card>
    </Screen>
  );
}
