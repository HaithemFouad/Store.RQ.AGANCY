import { DigitalCardsGridSkeleton } from "@/components/store/StorefrontProductSkeletons";

export default function DigitalCardsLoading() {
  return (
    <div className="min-h-screen bg-surface px-4 md:px-8 py-10 max-w-[1400px] mx-auto space-y-6">
      <div className="h-10 w-64 rounded-xl bg-surface-container-high animate-pulse" />
      <div className="h-12 w-full rounded-xl bg-surface-container animate-pulse" />
      <DigitalCardsGridSkeleton count={8} />
    </div>
  );
}
