"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const ITEMS = [
  { href: "/", label: "宠物", icon: "🦀" },
  { href: "/diary", label: "日记", icon: "📓" },
  { href: "/diary/new", label: "新建日记", icon: "✍️" },
  { href: "/settings", label: "设置", icon: "⚙️" },
];

export default function Sidebar() {
  const pathname = usePathname();
  return (
    <aside
      className="hidden md:flex w-60 shrink-0 flex-col gap-1 border-r p-4"
      style={{ borderColor: "var(--line)", background: "var(--panel)" }}
    >
      <div className="mb-4 flex items-center gap-2">
        <div className="h-7 w-7 rounded-md" style={{ background: "var(--accent)" }} />
        <div>
          <div className="text-sm font-semibold">Clawd</div>
          <div className="text-[11px]" style={{ color: "var(--ink-soft)" }}>
            你的小螃蟹
          </div>
        </div>
      </div>

      {ITEMS.map((it) => {
        const active =
          it.href === "/"
            ? pathname === "/"
            : pathname === it.href || pathname?.startsWith(it.href + "/");
        return (
          <Link
            key={it.href}
            href={it.href}
            className="flex items-center gap-2 rounded-md px-3 py-2 text-sm transition"
            style={{
              background: active ? "var(--accent-soft)" : "transparent",
              color: active ? "var(--ink)" : "var(--ink-soft)",
            }}
          >
            <span>{it.icon}</span>
            <span>{it.label}</span>
          </Link>
        );
      })}
    </aside>
  );
}
