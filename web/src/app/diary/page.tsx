"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { listEntries, DiaryEntry } from "@/lib/db";

function formatDate(ts: number) {
  const d = new Date(ts);
  const today = new Date();
  const sameDay =
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate();
  if (sameDay)
    return `今天 ${d.getHours().toString().padStart(2, "0")}:${d
      .getMinutes()
      .toString()
      .padStart(2, "0")}`;
  return `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, "0")}-${d
    .getDate()
    .toString()
    .padStart(2, "0")}`;
}

export default function DiaryListPage() {
  const [entries, setEntries] = useState<DiaryEntry[] | null>(null);

  useEffect(() => {
    listEntries().then(setEntries).catch(() => setEntries([]));
  }, []);

  return (
    <>
      <div
        className="flex items-center justify-between border-b px-6 py-4"
        style={{ borderColor: "var(--line)", background: "var(--panel)" }}
      >
        <div>
          <div className="text-base font-medium">日记</div>
          <div className="text-[11px]" style={{ color: "var(--ink-soft)" }}>
            ta 都会被记得。
          </div>
        </div>
        <Link
          href="/diary/new"
          className="rounded-full px-4 py-2 text-sm font-medium text-white"
          style={{ background: "var(--accent)" }}
        >
          ✍️ 新建
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="mx-auto max-w-2xl">
          {entries === null && (
            <div className="text-sm" style={{ color: "var(--ink-soft)" }}>
              加载中……
            </div>
          )}
          {entries && entries.length === 0 && (
            <div
              className="rounded-xl border border-dashed p-8 text-center text-sm"
              style={{ borderColor: "var(--line)", color: "var(--ink-soft)" }}
            >
              还没有日记。
              <br />
              <Link
                href="/diary/new"
                className="mt-3 inline-block text-sm font-medium underline"
                style={{ color: "var(--accent)" }}
              >
                写下今天的第一篇
              </Link>
            </div>
          )}
          <div className="flex flex-col gap-3">
            {entries?.map((e) => (
              <Link
                key={e.id}
                href={`/diary/${e.id}`}
                className="block rounded-xl border bg-white p-4 transition hover:shadow-sm"
                style={{ borderColor: "var(--line)" }}
              >
                <div
                  className="mb-2 flex items-center justify-between text-[11px]"
                  style={{ color: "var(--ink-soft)" }}
                >
                  <span>{formatDate(e.createdAt)}</span>
                  <span className="flex items-center gap-2">
                    {e.imageIds.length > 0 && <span>🖼 {e.imageIds.length}</span>}
                    {e.mood && (
                      <span
                        className="rounded-full px-2 py-0.5"
                        style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
                      >
                        {e.mood}
                      </span>
                    )}
                  </span>
                </div>
                <div
                  className="line-clamp-3 whitespace-pre-wrap text-sm leading-relaxed"
                  style={{ color: "var(--ink)" }}
                >
                  {e.content || <span style={{ color: "var(--ink-soft)" }}>（无内容）</span>}
                </div>
              </Link>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
