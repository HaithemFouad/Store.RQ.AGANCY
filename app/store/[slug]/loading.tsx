import { GamesGridSkeleton } from "@/components/store/StorefrontProductSkeletons";

export default function StoreSectionLoading() {
  return (
    <div className="min-h-screen bg-surface px-4 md:px-8 py-10 max-w-[1400px] mx-auto space-y-6">
      <div className="rounded-3xl bg-surface-container border border-secondary-container/25 p-6 md:p-8 animate-pulse space-y-3">
        <div className="h-8 w-56 rounded-xl bg-surface-container-high" />
        <div className="h-4 w-96 max-w-full rounded bg-surface-container-highest" />
      </div>
      <div className="h-12 w-full rounded-xl bg-surface-container animate-pulse" />
      <GamesGridSkeleton count={8} />
    </div>
  );
}
