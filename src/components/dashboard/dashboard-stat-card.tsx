export function DashboardStatCard({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="panel rounded-xl p-5">
      <p className="text-sm font-semibold text-muted">{label}</p>
      <p className="mt-3 text-3xl font-bold tracking-tight text-ink">{value}</p>
      <p className="mt-2 text-xs font-medium text-subtle">{note}</p>
    </div>
  );
}
