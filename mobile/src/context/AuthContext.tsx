import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export interface MockCustomerUser {
  id: string;
  customerCode: string;
  displayName: string;
  email: string;
  phone: string;
  currency: string;
  walletBalance: number;
  tier: string;
}

const DEFAULT_MOCK_USER: MockCustomerUser = {
  id: "mock-customer-1",
  customerCode: "#1042",
  displayName: "عميل تجريبي",
  email: "customer@rqagency.app",
  phone: "+201000000000",
  currency: "EGP",
  walletBalance: 250.0,
  tier: "SILVER",
};

interface AuthContextValue {
  isLoggedIn: boolean;
  user: MockCustomerUser | null;
  loginMock: (override?: Partial<MockCustomerUser>) => void;
  registerMock: (payload: {
    displayName: string;
    email: string;
    phone?: string;
  }) => void;
  logoutMock: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [user, setUser] = useState<MockCustomerUser | null>(null);

  const loginMock = useCallback((override?: Partial<MockCustomerUser>) => {
    setUser({ ...DEFAULT_MOCK_USER, ...(override ?? {}) });
    setIsLoggedIn(true);
  }, []);

  const registerMock = useCallback(
    (payload: { displayName: string; email: string; phone?: string }) => {
      setUser({
        ...DEFAULT_MOCK_USER,
        displayName: payload.displayName,
        email: payload.email,
        phone: payload.phone ?? DEFAULT_MOCK_USER.phone,
        walletBalance: 0,
      });
      setIsLoggedIn(true);
    },
    []
  );

  const logoutMock = useCallback(() => {
    setIsLoggedIn(false);
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      isLoggedIn,
      user,
      loginMock,
      registerMock,
      logoutMock,
    }),
    [isLoggedIn, user, loginMock, registerMock, logoutMock]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
