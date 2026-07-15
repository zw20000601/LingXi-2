import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { LoginForm } from "@/components/auth/login-form";
import { siteConfig } from "@/config/site";

export default function LoginPage() {
  return (
    <main className="grid min-h-[100dvh] bg-white lg:grid-cols-[0.92fr_1.08fr]">
      <section className="flex items-center px-6 py-12 md:px-14">
        <div className="w-full max-w-md">
          <Link href="/" className="mb-10 flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-accent text-lg font-black text-white">L</span>
            <span className="font-bold text-ink">{siteConfig.name}</span>
          </Link>
          <h1 className="text-3xl font-bold tracking-tight text-ink">登录你的工具工作台</h1>
          <p className="mt-3 text-sm leading-6 text-muted">使用本地测试账号登录，后续可接入短信、第三方登录和会员体系。</p>
          <LoginForm />
          <div className="mt-5 flex justify-between text-sm text-muted">
            <Link href="/register" className="font-semibold hover:text-accent">注册入口</Link>
            <Link href="/login" className="font-semibold hover:text-accent">忘记密码</Link>
          </div>
        </div>
      </section>
      <section className="hidden border-l border-line bg-wash p-14 lg:flex lg:items-center">
        <div className="max-w-lg">
          <p className="text-sm font-bold text-accent">Lingxi Workspace</p>
          <h2 className="mt-4 text-4xl font-bold leading-tight tracking-tight text-ink">把高频处理任务收进同一个入口</h2>
          <div className="mt-8 space-y-4">
            {["统一记录视频、文档和 PPT 使用历史", "额度、会员、卡密兑换后续自然接入", "后台配置和数据看板保持独立管理"].map((item) => (
              <div key={item} className="flex gap-3 rounded-xl border border-line bg-white p-4 shadow-soft">
                <CheckCircle2 className="mt-0.5 h-5 w-5 text-accent" />
                <span className="text-sm font-medium text-muted">{item}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
