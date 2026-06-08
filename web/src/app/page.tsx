"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Clawd from "@/components/clawd/Clawd";
import Sidebar from "@/components/Sidebar";
import { ClawdState } from "@/components/clawd/states";
import {
  appendChat,
  listChat,
  recentDiariesForChat,
  getMeta,
  setMeta,
} from "@/lib/db";

type Msg = { id: string; role: "user" | "assistant"; content: string };

const STATE_LABELS: { value: ClawdState; label: string }[] = [
  { value: "idle", label: "待机" },
  { value: "greeting", label: "打招呼" },
  { value: "listening", label: "倾听" },
  { value: "thinking", label: "思考" },
  { value: "talking", label: "说话" },
  { value: "comforting", label: "安慰" },
  { value: "celebrating", label: "庆祝" },
];

export default function Home() {
  const [state, setState] = useState<ClawdState>("idle");
  const [text, setText] = useState("");
  const [messages, setMessages] = useState<Msg[]>([]);
  const [sending, setSending] = useState(false);
  const [showDebug, setShowDebug] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // 进入时：加载历史对话 + 自动问候
  useEffect(() => {
    (async () => {
      try {
        const past = await listChat(20);
        setMessages(past);
        const lastVisit = (await getMeta<number>("lastVisitAt")) || null;
        await setMeta("lastVisitAt", Date.now());
        // 若历史为空或上次访问超过 1 小时，触发主动问候
        const shouldGreet =
          past.length === 0 ||
          !lastVisit ||
          Date.now() - lastVisit > 60 * 60 * 1000;
        if (shouldGreet) {
          setState("greeting");
          setTimeout(() => setState("idle"), 2000);
          await autoGreet(lastVisit);
        }
      } catch (e) {
        console.warn("init failed", e);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 自动滚到底
  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages]);

  const send = useCallback(
    async (userText: string, trigger: "user_message" | "auto_greeting" = "user_message") => {
      if (sending) return;
      setError(null);
      setSending(true);

      // 准备 messages（含本轮 user）
      let nextMessages = messages;
      if (trigger === "user_message") {
        const userTurn = await appendChat("user", userText);
        nextMessages = [...messages, userTurn];
        setMessages(nextMessages);
      }

      setState("thinking");

      // 占位 assistant
      const placeholder: Msg = {
        id: "tmp-" + Date.now(),
        role: "assistant",
        content: "",
      };
      setMessages((m) => [...m, placeholder]);

      try {
        const recentDiaries = await recentDiariesForChat(5);
        const lastVisit = await getMeta<number>("lastVisitAt");
        const apiMessages =
          trigger === "auto_greeting"
            ? [{ role: "user" as const, content: "（系统提示：用户刚打开应用，请用你的方式自然地打个招呼。）" }]
            : nextMessages.map((m) => ({ role: m.role, content: m.content }));

        const resp = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            messages: apiMessages,
            context: {
              recent_diaries: recentDiaries,
              last_visit_at: lastVisit ? new Date(lastVisit).toISOString() : null,
              trigger,
            },
          }),
        });

        if (!resp.ok || !resp.body) {
          const err = await resp.json().catch(() => ({}));
          throw new Error(err.error || `请求失败 (${resp.status})`);
        }

        const reader = resp.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let acc = "";
        let firstChunk = true;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          // 解析 SSE
          let idx;
          while ((idx = buffer.indexOf("\n\n")) !== -1) {
            const block = buffer.slice(0, idx);
            buffer = buffer.slice(idx + 2);
            const eventMatch = block.match(/^event:\s*(\w+)/m);
            const dataMatch = block.match(/^data:\s*(.+)$/m);
            if (!eventMatch || !dataMatch) continue;
            const event = eventMatch[1];
            const data = JSON.parse(dataMatch[1]);
            if (event === "delta") {
              if (firstChunk) {
                firstChunk = false;
                setState("talking");
              }
              acc += data.text;
              setMessages((ms) =>
                ms.map((m) => (m.id === placeholder.id ? { ...m, content: acc } : m)),
              );
            } else if (event === "error") {
              throw new Error(data.message);
            }
          }
        }

        // 保存
        const saved = await appendChat("assistant", acc);
        setMessages((ms) =>
          ms.map((m) => (m.id === placeholder.id ? saved : m)),
        );
        setState("idle");
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        if (trigger !== "auto_greeting") setError(msg);
        setMessages((ms) => ms.filter((m) => m.id !== placeholder.id));
        setState("idle");
      } finally {
        setSending(false);
      }
    },
    [messages, sending],
  );

  const autoGreet = (lastVisit: number | null) => send("", "auto_greeting").catch(() => {
    // noop — 自动问候失败不打扰
    void lastVisit;
  });

  const onSubmit = () => {
    const t = text.trim();
    if (!t || sending) return;
    setText("");
    send(t);
  };

  return (
    <div className="flex h-screen w-screen">
      <Sidebar />

      <main className="flex flex-1 flex-col">
        {/* 顶部 */}
        <div
          className="flex items-center justify-between border-b px-6 py-3"
          style={{ borderColor: "var(--line)", background: "var(--panel)" }}
        >
          <div className="text-sm" style={{ color: "var(--ink-soft)" }}>
            和 Clawd 说说话
          </div>
          <button
            onClick={() => setShowDebug((v) => !v)}
            className="text-[11px] underline"
            style={{ color: "var(--ink-soft)" }}
          >
            {showDebug ? "隐藏调试" : "状态调试"}
          </button>
        </div>

        {showDebug && (
          <div
            className="flex flex-wrap items-center gap-2 border-b px-6 py-2"
            style={{ borderColor: "var(--line)", background: "var(--panel)" }}
          >
            <span className="text-[11px]" style={{ color: "var(--ink-soft)" }}>
              手动状态：
            </span>
            {STATE_LABELS.map((s) => (
              <button
                key={s.value}
                onClick={() => setState(s.value)}
                className="rounded-full px-3 py-1 text-[11px] transition"
                style={{
                  background: state === s.value ? "var(--accent)" : "transparent",
                  color: state === s.value ? "#fff" : "var(--ink-soft)",
                  border:
                    state === s.value
                      ? "1px solid var(--accent)"
                      : "1px solid var(--line)",
                }}
              >
                {s.label}
              </button>
            ))}
          </div>
        )}

        {/* 主舞台 */}
        <div className="flex flex-1 flex-col items-center overflow-hidden px-6">
          <div className="mt-4 shrink-0">
            <Clawd state={state} size={280} />
          </div>

          {/* 对话区 */}
          <div
            ref={scrollRef}
            className="mt-4 w-full max-w-2xl flex-1 overflow-y-auto"
          >
            {messages.length === 0 && !sending && (
              <div
                className="mt-8 text-center text-sm"
                style={{ color: "var(--ink-soft)" }}
              >
                想和我说点什么都可以。
              </div>
            )}
            <div className="flex flex-col gap-3 pb-4">
              {messages.map((m) => (
                <Bubble key={m.id} role={m.role}>
                  {m.content || (m.role === "assistant" ? "…" : "")}
                </Bubble>
              ))}
              {error && (
                <div
                  className="self-center rounded-md px-3 py-2 text-xs"
                  style={{ background: "#FCE6E1", color: "#A03A2A" }}
                >
                  {error}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 底部输入 */}
        <div
          className="border-t px-6 py-4"
          style={{ borderColor: "var(--line)", background: "var(--panel)" }}
        >
          <div className="mx-auto flex max-w-2xl items-center gap-3">
            <button
              onClick={() => setState((s) => (s === "listening" ? "idle" : "listening"))}
              className="flex h-12 w-12 items-center justify-center rounded-full text-xl transition"
              style={{
                background: state === "listening" ? "var(--accent)" : "var(--accent-soft)",
                color: state === "listening" ? "#fff" : "var(--accent)",
              }}
              title="语音（P1 接入）"
            >
              🎤
            </button>
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  onSubmit();
                }
              }}
              placeholder="想跟我说什么……"
              className="flex-1 rounded-full border bg-white px-4 py-3 text-sm outline-none"
              style={{ borderColor: "var(--line)" }}
              disabled={sending}
            />
            <button
              onClick={onSubmit}
              disabled={!text.trim() || sending}
              className="rounded-full px-4 py-3 text-sm font-medium text-white transition disabled:opacity-40"
              style={{ background: "var(--accent)" }}
            >
              发送
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

function Bubble({ role, children }: { role: "user" | "assistant"; children: React.ReactNode }) {
  const isUser = role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className="max-w-[80%] whitespace-pre-wrap rounded-2xl px-4 py-2 text-sm leading-relaxed"
        style={{
          background: isUser ? "var(--accent)" : "#FFFFFF",
          color: isUser ? "#FFFFFF" : "var(--ink)",
          border: isUser ? "none" : "1px solid var(--line)",
          borderBottomRightRadius: isUser ? 4 : undefined,
          borderBottomLeftRadius: isUser ? undefined : 4,
        }}
      >
        {children}
      </div>
    </div>
  );
}
