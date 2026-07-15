"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { adminNav } from "@/config/navigation";
import { cn } from "@/lib/utils";

export function AdminSidebar() {
  const pathname = usePathname();
  return (
    <aside className="hidden w-64 border-r border-line bg-white p-4 md:block">
      <Link href="/admin" className="mb-6 flex items-center gap-3 px-2">
        <span className="grid h-9 w-9 place-items-center rounded-lg bg-ink text-sm font-semibold text-white">灵</span>
        <span className="font-semibold text-ink">Lingxi Admin</span>
      </Link>
      <nav className="space-y-1">
        {adminNav.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "block rounded-lg px-3 py-2 text-sm text-gray-600 transition hover:bg-gray-100 hover:text-ink",
              pathname === item.href && "bg-gray-100 font-medium text-ink",
            )}
          >
            {item.title}
          </Link>
        ))}
      </nav>
    </aside>
  );
}
