export function AdminStatCard({ label, value, delta }: { label: string; value: string; delta: string }) {
  return (
    <div className="rounded-xl border border-line bg-white p-4">
      <p className="text-xs text-muted">{label}</p>
      <div className="mt-3 flex items-end justify-between gap-4">
        <p className="text-2xl font-semibold tracking-tight text-ink">{value}</p>
        <span className="text-xs text-muted">{delta}</span>
      </div>
    </div>
  );
}
