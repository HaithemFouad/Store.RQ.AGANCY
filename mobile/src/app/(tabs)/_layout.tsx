import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";
import { STRINGS } from "@/constants/strings";
import { COLORS, FONTS } from "@/constants/theme";

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.primaryContainer,
        tabBarInactiveTintColor: COLORS.outline,
        tabBarStyle: {
          backgroundColor: COLORS.surfaceContainerLow,
          borderTopColor: COLORS.surfaceContainerHighest,
          borderTopWidth: 1,
          height: 64,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontFamily: FONTS.bold,
          fontSize: 11,
        },
        sceneStyle: {
          backgroundColor: COLORS.surface,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: STRINGS.tabs.home,
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="home-outline"
              size={size}
              color={typeof color === "string" ? color : COLORS.outline}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="products"
        options={{
          title: STRINGS.tabs.products,
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="grid-outline"
              size={size}
              color={typeof color === "string" ? color : COLORS.outline}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="orders"
        options={{
          title: STRINGS.tabs.orders,
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="receipt-outline"
              size={size}
              color={typeof color === "string" ? color : COLORS.outline}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="wallet"
        options={{
          title: STRINGS.tabs.wallet,
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="wallet-outline"
              size={size}
              color={typeof color === "string" ? color : COLORS.outline}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="account"
        options={{
          title: STRINGS.tabs.account,
          tabBarIcon: ({ color, size }) => (
            <Ionicons
              name="person-outline"
              size={size}
              color={typeof color === "string" ? color : COLORS.outline}
            />
          ),
        }}
      />
    </Tabs>
  );
}
