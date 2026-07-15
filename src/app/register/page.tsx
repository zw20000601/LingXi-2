import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { RegisterForm } from "@/components/auth/register-form";
import { siteConfig } from "@/config/site";

export default function RegisterPage() {
  return (
    <main className="grid min-h-[100dvh] bg-white lg:grid-cols-[0.92fr_1.08fr]">
      <section className="flex items-center px-6 py-12 md:px-14">
        <div className="w-full max-w-md">
          <Link href="/" className="mb-10 flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-lg bg-accent text-lg font-black text-white">L</span>
            <span className="font-bold text-ink">{siteConfig.name}</span>
          </Link>
          <h1 className="text-3xl font-bold tracking-tight text-ink">创建灵析账户</h1>
          <p className="mt-3 text-sm leading-6 text-muted">注册后自动登录，并获得默认体验额度。</p>
          <RegisterForm />
          <div className="mt-5 text-sm text-muted">
            已有账号？<Link href="/login" className="font-semibold text-accent hover:underline">去登录</Link>
          </div>
        </div>
      </section>
      <section className="hidden border-l border-line bg-wash p-14 lg:flex lg:items-center">
        <div className="max-w-lg">
          <p className="text-sm font-bold text-accent">Lingxi Account</p>
          <h2 className="mt-4 text-4xl font-bold leading-tight tracking-tight text-ink">把额度、记录和工具任务集中管理</h2>
          <div className="mt-8 space-y-4">
            {["默认创建基础额度", "session 使用 httpOnly cookie", "后续自然接入会员与团队空间"].map((item) => (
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
