"use client";

import { createContext, use, useCallback, useState } from "react";

/**
 * Shared frontend registration state across:
 * 1. `/register` (firstName, lastName, email, username, password, agreedToTerms)
 * 2. `/complete-information` (countryName, countryFlag, countryDialCode, phoneNumber, currency, referralCode)
 * 3. `/email-confirmation` (email display, inline email edit, OTP code)
 *
 * NOTE (Frontend-Only Prototype):
 * - Sensitive fields like `password` are kept strictly in React memory state and NEVER exposed in URL query params.
 * - Persistent account storage, password hashing, and server-side validation will be implemented in the backend phase.
 */
export interface RegistrationFormData {
  firstName: string;
  lastName: string;
  email: string;
  username: string;
  password: string;
  agreedToTerms: boolean;
  countryName: string;
  countryFlag: string;
  countryDialCode: string;
  phoneNumber: string;
  currency: string;
  referralCode: string;
}

export interface RegistrationContextValue {
  data: RegistrationFormData;
  updateData: (partial: Partial<RegistrationFormData>) => void;
  resetData: () => void;
}

const INITIAL_REGISTRATION_DATA: RegistrationFormData = {
  firstName: "",
  lastName: "",
  email: "",
  username: "",
  password: "",
  agreedToTerms: false,
  countryName: "مصر",
  countryFlag: "🇪🇬",
  countryDialCode: "+20",
  phoneNumber: "",
  currency: "USD",
  referralCode: "",
};

const RegistrationContext = createContext<RegistrationContextValue | null>(
  null
);

export function RegistrationProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [data, setData] = useState<RegistrationFormData>(
    INITIAL_REGISTRATION_DATA
  );

  const updateData = useCallback((partial: Partial<RegistrationFormData>) => {
    setData((prev) => ({ ...prev, ...partial }));
  }, []);

  const resetData = useCallback(() => {
    setData(INITIAL_REGISTRATION_DATA);
  }, []);

  return (
    <RegistrationContext value={{ data, updateData, resetData }}>
      {children}
    </RegistrationContext>
  );
}

export function useRegistration() {
  const context = use(RegistrationContext);
  if (!context) {
    throw new Error(
      "useRegistration must be used within a RegistrationProvider"
    );
  }
  return context;
}
