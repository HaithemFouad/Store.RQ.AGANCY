import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/context/AuthContext";
import type {
  CustomerProfileData,
  UpdateProfilePayload,
} from "@/types/profile";

let mockProfileOverrides: Partial<CustomerProfileData> = {};

export function useProfile() {
  const { isLoggedIn, user } = useAuth();

  return useQuery<CustomerProfileData | null>({
    queryKey: ["profile", isLoggedIn, user?.id],
    enabled: isLoggedIn && Boolean(user),
    queryFn: async () => {
      // Ready to swap to apiFetch("/auth/me") when real auth is enabled
      if (!user) return null;
      const parts = user.displayName.trim().split(/\s+/);
      const defaultFirst = parts[0] || "عميل";
      const defaultLast = parts.slice(1).join(" ") || "";

      return {
        id: user.id,
        displayName:
          mockProfileOverrides.displayName ?? user.displayName,
        firstName: mockProfileOverrides.firstName ?? defaultFirst,
        lastName: mockProfileOverrides.lastName ?? defaultLast,
        email: mockProfileOverrides.email ?? user.email,
        phone: mockProfileOverrides.phone ?? user.phone ?? "+201000000000",
        joinedAt: "2026-01-15T10:00:00.000Z",
      };
    },
  });
}

export function useUpdateProfileMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload: UpdateProfilePayload) => {
      // Mock-only profile update; swaps to PATCH /auth/profile later
      const displayName = `${payload.firstName.trim()} ${payload.lastName.trim()}`.trim();
      mockProfileOverrides = {
        ...mockProfileOverrides,
        firstName: payload.firstName.trim(),
        lastName: payload.lastName.trim(),
        displayName,
        phone: payload.phone.trim(),
        email: payload.email.trim(),
      };
      return mockProfileOverrides;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
  });
}
