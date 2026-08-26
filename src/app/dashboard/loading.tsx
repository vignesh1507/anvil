export default function DashboardLoading() {
  return (
    <div className="mx-auto w-full max-w-[104rem] px-5 py-10">
      <div className="h-8 w-64 animate-pulse rounded-lg bg-ink-850" />
      <div className="mt-2 h-4 w-48 animate-pulse rounded bg-ink-850/70" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div
            key={index}
            className="h-40 animate-pulse rounded-card border border-ink-800 bg-ink-900/50"
          />
        ))}
      </div>
    </div>
  );
}
