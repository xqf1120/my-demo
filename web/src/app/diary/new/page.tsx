"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createEntry } from "@/lib/db";

const MOODS = ["平静", "开心", "难过", "焦虑", "疲惫", "感动", "愤怒", "迷茫"];

export default function NewDiaryPage() {
  const router = useRouter();
  const [content, setContent] = useState("");
  const [mood, setMood] = useState<string | undefined>(undefined);
  const [images, setImages] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const onPickImages = (files: FileList | null) => {
    if (!files) return;
    const arr = Array.from(files).filter((f) => f.type.startsWith("image/"));
    setImages((prev) => [...prev, ...arr]);
    setPreviews((prev) => [...prev, ...arr.map((f) => URL.createObjectURL(f))]);
  };

  const removeImage = (idx: number) => {
    setImages((prev) => prev.filter((_, i) => i !== idx));
    setPreviews((prev) => {
      URL.revokeObjectURL(prev[idx]);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const onSave = async () => {
    if (!content.trim() && images.length === 0) return;
    setSaving(true);
    try {
      await createEntry({ content: content.trim(), mood, images });
      previews.forEach((p) => URL.revokeObjectURL(p));
      router.push("/diary");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div
        className="flex items-center justify-between border-b px-6 py-4"
        style={{ borderColor: "var(--line)", background: "var(--panel)" }}
      >
        <div className="text-base font-medium">写日记</div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => router.back()}
            className="rounded-full border px-3 py-1.5 text-xs"
            style={{ borderColor: "var(--line)", color: "var(--ink-soft)" }}
          >
            取消
          </button>
          <button
            onClick={onSave}
            disabled={(!content.trim() && images.length === 0) || saving}
            className="rounded-full px-4 py-1.5 text-xs font-medium text-white disabled:opacity-40"
            style={{ background: "var(--accent)" }}
          >
            {saving ? "保存中…" : "保存"}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="mx-auto flex max-w-2xl flex-col gap-4">
          <textarea
            autoFocus
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="今天发生了什么。"
            rows={12}
            className="w-full resize-none rounded-xl border bg-white p-4 text-sm leading-relaxed outline-none"
            style={{ borderColor: "var(--line)" }}
          />

          {/* 情绪 */}
          <div>
            <div
              className="mb-2 text-[11px]"
              style={{ color: "var(--ink-soft)" }}
            >
              此刻的情绪（可选）
            </div>
            <div className="flex flex-wrap gap-2">
              {MOODS.map((m) => (
                <button
                  key={m}
                  onClick={() => setMood(mood === m ? undefined : m)}
                  className="rounded-full px-3 py-1 text-xs transition"
                  style={{
                    background: mood === m ? "var(--accent)" : "transparent",
                    color: mood === m ? "#fff" : "var(--ink-soft)",
                    border:
                      mood === m ? "1px solid var(--accent)" : "1px solid var(--line)",
                  }}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* 图片 */}
          <div>
            <div
              className="mb-2 text-[11px]"
              style={{ color: "var(--ink-soft)" }}
            >
              图片（可选）
            </div>
            <div className="flex flex-wrap gap-2">
              {previews.map((src, i) => (
                <div key={src} className="relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={src}
                    alt=""
                    className="h-24 w-24 rounded-lg object-cover"
                  />
                  <button
                    onClick={() => removeImage(i)}
                    className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/60 text-[10px] text-white"
                  >
                    ×
                  </button>
                </div>
              ))}
              <label
                className="flex h-24 w-24 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed text-xs"
                style={{ borderColor: "var(--line)", color: "var(--ink-soft)" }}
              >
                + 添加
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  hidden
                  onChange={(e) => {
                    onPickImages(e.target.files);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
