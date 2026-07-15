import { Grid2X2, PlayCircle, SlidersHorizontal } from "lucide-react";

export function WorkflowSection() {
  const steps = [
    { title: "选择工具", text: "从常用的工具中选择所需功能。", icon: Grid2X2 },
    { title: "设置参数", text: "根据需求设置参数，灵活配置。", icon: SlidersHorizontal },
    { title: "开始处理", text: "一键开始处理，快速获得结果。", icon: PlayCircle },
  ];

  return (
    <section className="min-w-0">
      <h2 className="mb-4 section-title">三步完成处理</h2>
      <div className="grid items-stretch gap-3 sm:grid-cols-3">
        {steps.map((item, index) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="compact-card relative flex min-h-[166px] flex-col">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-accent text-xs font-bold text-white">{index + 1}</span>
              <Icon className="mt-4 h-7 w-7 text-accent" />
              <h3 className="mt-3 text-sm font-bold text-ink">{item.title}</h3>
              <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted">{item.text}</p>
              {index < steps.length - 1 ? <span className="absolute -right-3 top-1/2 hidden text-lg text-accent lg:block">→</span> : null}
            </div>
          );
        })}
      </div>
    </section>
  );
}
