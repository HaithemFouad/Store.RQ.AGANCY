import type { ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  View,
  type ScrollViewProps,
} from "react-native";
import { SafeAreaView, type Edge } from "react-native-safe-area-context";

export interface ScreenProps {
  children: ReactNode;
  scroll?: boolean;
  edges?: Edge[];
  keyboardAware?: boolean;
  contentClassName?: string;
  scrollProps?: Omit<ScrollViewProps, "children">;
}

export function Screen({
  children,
  scroll = true,
  edges = ["top", "left", "right"],
  keyboardAware = false,
  contentClassName = "",
  scrollProps,
}: ScreenProps) {
  const body = scroll ? (
    <ScrollView
      className="flex-1"
      contentContainerClassName={`p-4 pb-8 gap-4 ${contentClassName}`}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      {...scrollProps}
    >
      {children}
    </ScrollView>
  ) : (
    <View className={`flex-1 p-4 ${contentClassName}`}>{children}</View>
  );

  const wrapped = keyboardAware ? (
    <KeyboardAvoidingView
      className="flex-1"
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      {body}
    </KeyboardAvoidingView>
  ) : (
    body
  );

  return (
    <SafeAreaView edges={edges} className="flex-1 bg-surface">
      {wrapped}
    </SafeAreaView>
  );
}
