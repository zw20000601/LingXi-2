import { Crown, Gauge, History, KeyRound } from "lucide-react";

export function MembershipSection() {
  return (
    <section className="standard-card grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {[
        { icon: Gauge, title: "额度充足", text: "充足的处理额度，满足高频使用需求" },
        { icon: Crown, title: "会员特权", text: "专属高速通道，更多并发与高级功能" },
        { icon: History, title: "历史记录", text: "任务记录长期保存，随时查看下载" },
        { icon: KeyRound, title: "API 接入", text: "提供稳定 API，轻松集成到你的应用" },
      ].map((item, index) => {
        const Icon = item.icon;
        return (
          <div key={item.title} className="flex min-h-[72px] gap-3 border-line sm:border-r sm:pr-4 sm:last:border-r-0">
            <Icon className={`h-8 w-8 shrink-0 ${index === 1 ? "text-success" : index === 2 ? "text-violet-600" : "text-accent"}`} />
            <div>
              <p className="font-bold text-ink">{item.title}</p>
              <p className="mt-1 text-xs leading-5 text-muted">{item.text}</p>
            </div>
          </div>
        );
      })}
    </section>
  );
}
