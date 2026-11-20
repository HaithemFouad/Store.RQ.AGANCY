import { Suspense } from "react";
import { StoreLoadingScreen } from "@/components/layout/StoreLoadingScreen";

export default function Loading() {
  return (
    <Suspense fallback={null}>
      <StoreLoadingScreen isStaticFallback />
    </Suspense>
  );
}
