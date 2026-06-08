"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { DiaryEntry, deleteEntry, getEntry, getImage } from "@/lib/db";

export default function DiaryDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [entry, setEntry] = useState<DiaryEntry | null | undefined>(undefined);
  const [imageUrls, setImageUrls] = useState<string[]>([]);

  useEffect(() => {
    if (!id) return;
    (async () => {
      const e = await getEntry(id);
      setEntry(e || null);
      if (e?.imageIds.length) {
        const urls: string[] = [];
        for (const imgId of e.imageIds) {
          const blob = await getImage(imgId);
          if (blob) urls.push(URL.createObjectURL(blob));
        }
        setImageUrls(urls);
      }
    })();
    return () => {
      setImageUrls((urls) => {
        urls.forEach((u) => URL.revokeObjectURL(u));
        return [];
      });
    };
  }, [id]);

  if (entry === undefined) {
    return <div className="p-8 text-sm" style={{ color: "var(--ink-soft)" }}>加载中……</div>;
  }
  if (entry === null) {
    return (
      <div className="p-8 text-sm" style={{ color: "var(--ink-soft)" }}>
        日记不存在。
      </div>
    );
  }

  const d = new Date(entry.createdAt);
  const dateStr = `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, "0")}-${d.getDate().toString().padStart(2, "0")} ${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;

  const onDelete = async () => {
    if (!confirm("删了这篇日记吗？这会永久删除。")) return;
    await deleteEntry(entry.id);
    router.push("/diary");
  };

  return (
    <>
      <div
        className="flex items-center justify-between border-b px-6 py-4"
        style={{ borderColor: "var(--line)", background: "var(--panel)" }}
      >
        <div>
          <div className="text-[11px]" style={{ color: "var(--ink-soft)" }}>
            {dateStr}
          </div>
          {entry.mood && (
            <span
              className="mt-1 inline-block rounded-full px-2 py-0.5 text-[11px]"
              style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
            >
              {entry.mood}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => router.push("/diary")}
            className="rounded-full border px-3 py-1.5 text-xs"
            style={{ borderColor: "var(--line)", color: "var(--ink-soft)" }}
          >
            返回
          </button>
          <button
            onClick={onDelete}
            className="rounded-full border px-3 py-1.5 text-xs"
            style={{ borderColor: "var(--line)", color: "#A03A2A" }}
          >
            删除
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="mx-auto max-w-2xl">
          <div
            className="whitespace-pre-wrap text-sm leading-relaxed"
            style={{ color: "var(--ink)" }}
          >
            {entry.content || <span style={{ color: "var(--ink-soft)" }}>（无内容）</span>}
          </div>
          {imageUrls.length > 0 && (
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {imageUrls.map((u) => (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  key={u}
                  src={u}
                  alt=""
                  className="w-full rounded-lg object-cover"
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
