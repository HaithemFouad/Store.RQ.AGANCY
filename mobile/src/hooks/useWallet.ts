import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createMockDeposit,
  getActiveMockDeposit,
  getMockDepositById,
  MOCK_PAYMENT_METHODS,
  MOCK_WALLET_SUMMARY,
  MOCK_WALLET_TRANSACTIONS,
  syncMockDepositsExpiry,
  uploadMockDepositReceipt,
} from "@/mocks/wallet";
import type { DepositRequest, PaymentMethodItem } from "@/types/deposit";
import type { CustomerWalletLedgerResponse } from "@/types/wallet";

export function useWallet() {
  return useQuery<CustomerWalletLedgerResponse>({
    queryKey: ["wallet"],
    queryFn: async () => {
      // Ready to swap to apiFetch("/wallet/ledger") when real auth is enabled
      return {
        wallet: MOCK_WALLET_SUMMARY,
        transactions: MOCK_WALLET_TRANSACTIONS,
      };
    },
  });
}

export function usePaymentMethods() {
  return useQuery<PaymentMethodItem[]>({
    queryKey: ["paymentMethods"],
    queryFn: async () => {
      // Ready to swap to apiFetch("/payment-methods")
      return MOCK_PAYMENT_METHODS;
    },
  });
}

export function useDeposits() {
  return useQuery<DepositRequest[]>({
    queryKey: ["deposits"],
    queryFn: async () => {
      // Ready to swap to apiFetch("/deposits/my")
      return syncMockDepositsExpiry();
    },
  });
}

export function useActiveDeposit() {
  return useQuery<DepositRequest | null>({
    queryKey: ["activeDeposit"],
    queryFn: async () => {
      // Ready to swap to apiFetch("/deposits/active")
      return getActiveMockDeposit();
    },
  });
}

export function useDeposit(id: string | undefined) {
  return useQuery<DepositRequest | null>({
    queryKey: ["deposit", id],
    enabled: Boolean(id),
    queryFn: async () => {
      // Ready to swap to apiFetch(`/deposits/${id}`)
      return id ? getMockDepositById(id) : null;
    },
  });
}

export function useCreateDepositMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (params: {
      paymentMethodId: string;
      amount: number;
      senderNumber: string;
    }) => createMockDeposit(params),
    onSuccess: (created) => {
      queryClient.setQueryData(["deposit", created.id], created);
      void queryClient.invalidateQueries({ queryKey: ["deposits"] });
      void queryClient.invalidateQueries({ queryKey: ["activeDeposit"] });
    },
  });
}

export function useUploadDepositReceiptMutation() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (params: { depositId: string; receiptUri: string }) =>
      uploadMockDepositReceipt(params),
    onSuccess: (updated) => {
      queryClient.setQueryData(["deposit", updated.id], updated);
      void queryClient.invalidateQueries({ queryKey: ["deposits"] });
      void queryClient.invalidateQueries({ queryKey: ["activeDeposit"] });
    },
  });
}
