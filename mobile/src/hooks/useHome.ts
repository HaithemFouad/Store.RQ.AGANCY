import { useQuery } from "@tanstack/react-query";
import { MOCK_HOME_DATA } from "@/mocks/home";
import type { HomeDataPayload } from "@/types/home";

export function useHome() {
  return useQuery<HomeDataPayload>({
    queryKey: ["home"],
    queryFn: async () => {
      // Ready to swap to apiFetch("/store/banners") + static trust badges
      return MOCK_HOME_DATA;
    },
  });
}
