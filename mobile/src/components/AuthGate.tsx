import type { ReactNode } from "react";
import { useRouter } from "expo-router";
import { EmptyState, Screen } from "@/components/ui";
import { STRINGS } from "@/constants/strings";
import { useAuth } from "@/context/AuthContext";

export type ProtectedTabTarget =
  | "/(tabs)/orders"
  | "/(tabs)/wallet"
  | "/(tabs)/account";

export interface AuthGateProps {
  children: ReactNode;
  redirectTo: ProtectedTabTarget;
}

export function AuthGate({ children, redirectTo }: AuthGateProps) {
  const router = useRouter();
  const { isLoggedIn } = useAuth();

  if (!isLoggedIn) {
    return (
      <Screen contentClassName="flex-1 justify-center">
        <EmptyState
          iconName="lock-closed-outline"
          title={STRINGS.auth.gateTitle}
          subtitle={STRINGS.auth.gateSubtitle}
          actionLabel={STRINGS.auth.loginAction}
          onAction={() =>
            router.push({
              pathname: "/login",
              params: { redirectTo },
            })
          }
        />
      </Screen>
    );
  }

  return <>{children}</>;
}
