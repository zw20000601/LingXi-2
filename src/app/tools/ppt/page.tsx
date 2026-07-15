import { ArrowRight, Crown, FilePlus2, UploadCloud } from "lucide-react";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { PageShell } from "@/components/layout/page-shell";
import { RecentUserTasks } from "@/components/tools/recent-user-tasks";
import { Button } from "@/components/ui/button";
import { pptFeatures } from "@/lib/mock-data";
import { PptTaskCreator } from "@/components/tools/tool-task-actions";
import { StatusBadge } from "@/components/shared/status-badge";

export default function PptToolPage() {
  return (
    <>
      <SiteHeader />
      <PageShell>
        <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_420px]">
          <div>
            <h1 className="page-title">处理、提取、生成演示文稿资产</h1>
            <p className="mt-1 max-w-3xl text-sm leading-[22px] text-muted">灵析 Lingxi PPT 工具，帮助你高效处理、提取与生成演示文稿内容，适合汇报、课程、路演等材料整理与复用。</p>

            <div className="large-card mt-6 grid gap-6 md:grid-cols-2">
              <div className="flex items-center gap-5">
                <span className="grid h-20 w-20 place-items-center rounded-2xl bg-accent-soft text-accent">
                  <UploadCloud className="h-10 w-10" />
                </span>
                <div>
                  <h2 className="text-lg font-bold text-ink">上传 PPT / PPTX 文件</h2>
                  <p className="mt-1 text-sm text-muted">支持 .ppt、.pptx 格式，单个文件最大按后端策略校验</p>
                  <Button className="mt-4" size="sm">选择文件</Button>
                  <p className="mt-3 text-xs text-subtle">或拖拽文件到此处</p>
                </div>
              </div>
              <div className="border-line md:border-l md:pl-6">
                <h2 className="text-lg font-bold text-ink">创建新任务</h2>
                <p className="mt-1 text-sm leading-6 text-muted">从空白文稿或模板开始处理。</p>
                <Button className="mt-4" size="sm" variant="secondary">
                  <FilePlus2 className="h-4 w-4" />
                  新建空白 PPT
                </Button>
                <a href="/tools/ppt" className="mt-4 flex items-center gap-2 text-sm font-bold text-accent">从模板创建 <ArrowRight className="h-4 w-4" /></a>
              </div>
            </div>

            <section className="mt-6">
              <h2 className="mb-4 section-title">PPT 工具矩阵</h2>
              <div className="grid items-stretch gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {pptFeatures.map((feature) => {
                  const Icon = feature.icon;
                  return (
                    <div key={feature.name} className="standard-card flex min-h-[210px] flex-col transition hover:border-accent/50">
                      <span className="grid h-12 w-12 place-items-center rounded-xl bg-orange-50 text-orange-600"><Icon className="h-6 w-6" /></span>
                      <div className="mt-4 flex-1">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="truncate font-bold text-ink">{feature.name}</p>
                            <StatusBadge status={feature.active ? "可用" : "开发中"} />
                          </div>
                          <p className="mt-2 line-clamp-2 text-sm leading-5 text-muted">{feature.active ? "已接入真实任务创建与额度闭环。" : "能力预留，后续接入真实处理。"}</p>
                        </div>
                      </div>
                      <div className="mt-auto pt-4">
                        <PptTaskCreator taskName={feature.name} disabled={!feature.active} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="soft-panel mt-6 rounded-xl p-5">
              <h2 className="mb-4 card-title">处理建议</h2>
              <div className="grid gap-3 text-sm text-muted md:grid-cols-4">
                {["转换前检查", "压缩优化", "结构提取", "模板复用"].map((item) => (
                  <p key={item} className="rounded-lg bg-white p-3 font-semibold text-ink">{item}</p>
                ))}
              </div>
            </section>
          </div>

          <aside className="space-y-4">
            <div className="sidebar-card">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-lg font-bold text-ink">页面结构预览</h2>
                <a href="/tools/ppt" className="text-sm font-bold text-accent">示例预览</a>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {Array.from({ length: 4 }).map((_, index) => (
                  <div key={index} className="aspect-[4/3] rounded-lg border border-line bg-white p-2">
                    <span className="rounded bg-slate-300 px-1 text-xs font-bold text-white">{index + 1}</span>
                    <div className="mt-2 h-2 w-2/3 rounded bg-accent-soft" />
                    <div className="mt-2 h-8 rounded bg-wash" />
                  </div>
                ))}
              </div>
            </div>
            <div className="sidebar-card">
              <h2 className="mb-4 text-lg font-bold text-ink">最近处理</h2>
              <RecentUserTasks />
            </div>
            <div className="sidebar-card flex min-h-[230px] flex-col">
              <div className="flex items-center gap-2">
                <Crown className="h-5 w-5 text-accent" />
                <h2 className="font-bold text-ink">会员额度</h2>
                <span className="ml-auto rounded-md bg-accent-soft px-2 py-1 text-xs font-bold text-accent">Pro 会员</span>
              </div>
              <p className="mt-4 text-sm text-muted">额度数据以个人中心实时接口为准</p>
              <p className="mt-3 text-sm text-muted">管理员免额度；普通用户请查看当前可用额度。</p>
              <Button className="mt-auto w-full" variant="secondary">升级会员，解锁更多功能</Button>
            </div>
          </aside>
        </section>
      </PageShell>
      <SiteFooter />
    </>
  );
}
