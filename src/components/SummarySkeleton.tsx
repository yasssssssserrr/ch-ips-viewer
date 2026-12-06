import { Skeleton } from "./ui/skeleton";

export function SummarySkeleton() {
  return (
    <div className="space-y-4" role="status" aria-busy="true" aria-live="polite" data-testid="skeleton">
      <span className="sr-only">…</span>
      <div className="rounded-lg border border-line bg-surface p-6"><Skeleton className="h-7 w-56" /><div className="mt-4 grid gap-3 sm:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-9" />)}</div></div>
      <div className="rounded-lg border border-line bg-surface p-6"><Skeleton className="h-6 w-48" /><div className="mt-4 grid gap-6 lg:grid-cols-2">{[0, 1].map((c) => <div key={c} className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className={i === 0 ? "h-16" : "h-5"} />)}</div>)}</div></div>
    </div>
  );
}
