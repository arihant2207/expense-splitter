export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="grouped-surface divide-y divide-[#E5E5EA] animate-pulse" aria-hidden="true">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-slate-200/80" />
            <div className="space-y-2">
              <div className="h-3.5 w-28 rounded bg-slate-200/80" />
              <div className="h-3 w-36 rounded bg-slate-200/60" />
            </div>
          </div>
          <div className="h-4 w-16 rounded bg-slate-200/80" />
        </div>
      ))}
    </div>
  );
}

export function HeroSkeleton() {
  return (
    <div className="animate-pulse py-2 space-y-3" aria-hidden="true">
      <div className="h-4 w-28 rounded bg-slate-300/70" />
      <div className="h-12 w-52 rounded-lg bg-slate-300/70" />
      <div className="h-4 w-40 rounded bg-slate-300/60" />
    </div>
  );
}
