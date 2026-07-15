import { usageRecords } from "@/lib/mock-data";

export function UsageRecordList() {
  return (
    <div className="panel rounded-xl p-5">
      {usageRecords.map((record) => (
        <div key={`${record.tool}-${record.time}`} className="flex items-center justify-between border-b border-line py-3 last:border-0">
          <div>
            <p className="text-sm font-medium text-ink">{record.tool}</p>
            <p className="mt-1 text-xs text-muted">{record.detail}</p>
          </div>
          <p className="text-xs text-muted">{record.time}</p>
        </div>
      ))}
    </div>
  );
}
