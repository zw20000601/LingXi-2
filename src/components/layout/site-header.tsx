"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, LogOut, UserRound } from "lucide-react";
import { siteNav } from "@/config/navigation";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { apiFetch } from "@/lib/api-client";

type HeaderUser = {
  email: string;
  name: string | null;
};

export function SiteHeader() {
  const pathname = usePathname();
  const [user, setUser] = useState<HeaderUser | null>(null);

  useEffect(() => {
    void apiFetch<{ user: HeaderUser }>("/api/auth/me", { cache: "no-store" }).then((result) => {
      if (result.ok) setUser(result.data.user);
      else setUser(null);
    });
  }, [pathname]);

  async function logout() {
    await apiFetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    window.location.href = "/login";
  }

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/94 backdrop-blur">
      <div className="mx-auto flex h-[72px] max-w-[1360px] items-center justify-between gap-3 px-4 lg:px-8">
        <Link href="/" className="flex min-w-[136px] shrink-0 items-center gap-3 lg:w-[180px]" aria-label={siteConfig.name}>
          <span className="grid h-9 w-9 place-items-center rounded-lg bg-accent text-lg font-black text-white shadow-[0_10px_24px_rgba(22,119,255,0.28)]">L</span>
          <span className="text-lg font-bold tracking-tight text-ink">{siteConfig.name}</span>
        </Link>
        <nav className="hidden h-full flex-1 items-center justify-center gap-8 lg:flex">
          {siteNav.map((item) => {
            const href = item.href === "/dashboard" && !user ? "/login" : item.href;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={href}
                className={cn(
                  "relative flex h-full items-center px-1 text-[15px] font-semibold text-ink transition hover:text-accent",
                  active && "text-accent",
                )}
              >
                {item.title}
                {active ? <span className="absolute inset-x-1 bottom-0 h-[3px] rounded-t-full bg-accent" /> : null}
              </Link>
            );
          })}
        </nav>
        <div className="flex min-w-[150px] shrink-0 items-center justify-end gap-2 sm:min-w-[230px] lg:w-[250px]">
          {user ? (
            <>
              <Link href="/dashboard" className="hidden max-w-40 truncate text-sm font-medium text-muted transition hover:text-accent sm:block">
                {user.name ?? user.email}
              </Link>
              <Button size="sm" variant="secondary" onClick={logout} aria-label="退出登录">
                <LogOut className="h-4 w-4" />
              </Button>
            </>
          ) : (
            <Button asChild size="sm" variant="ghost">
              <Link href="/login">登录</Link>
            </Button>
          )}
          <Button asChild size="sm">
            <Link href="/tools">
              开始使用
              <ArrowRight className="h-4 w-4" />
            </Link>
          </Button>
        </div>
      </div>
      <div className="flex gap-2 overflow-x-auto border-t border-line px-4 py-2 lg:hidden">
        {siteNav.map((item) => (
          <Link
            key={item.href}
            href={item.href === "/dashboard" && !user ? "/login" : item.href}
            className={cn(
              "whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold text-muted",
              pathname === item.href && "bg-accent-soft text-accent",
            )}
          >
            {item.title === "个人中心" ? <UserRound className="mr-1 inline h-4 w-4" /> : null}
            {item.title}
          </Link>
        ))}
      </div>
    </header>
  );
}
