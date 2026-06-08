import Anthropic from "@anthropic-ai/sdk";
import { NextRequest } from "next/server";
import {
  buildSystemPrompt,
  ChatContext,
  PERSONA_MODEL_PARAMS,
  RecentDiary,
} from "@/lib/persona";

export const runtime = "nodejs";

type ClientMessage = { role: "user" | "assistant"; content: string };

type ChatRequest = {
  messages: ClientMessage[];
  context?: {
    user_name?: string;
    recent_diaries?: RecentDiary[];
    last_visit_at?: string | null;
    trigger?: "user_message" | "auto_greeting";
  };
};

export async function POST(req: NextRequest) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return new Response(
      JSON.stringify({
        error:
          "缺少 ANTHROPIC_API_KEY。请在 web/.env.local 中添加：ANTHROPIC_API_KEY=sk-ant-...",
      }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }

  let body: ChatRequest;
  try {
    body = (await req.json()) as ChatRequest;
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON" }), {
      status: 400,
    });
  }

  const ctx: ChatContext = {
    user_name: body.context?.user_name,
    recent_diaries: body.context?.recent_diaries,
    last_visit_at: body.context?.last_visit_at
      ? new Date(body.context.last_visit_at)
      : null,
    trigger: body.context?.trigger || "user_message",
    now: new Date(),
  };

  const system = buildSystemPrompt(ctx);
  const client = new Anthropic({ apiKey });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(
          encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`),
        );
      };

      try {
        const apiStream = await client.messages.stream({
          model: PERSONA_MODEL_PARAMS.model,
          max_tokens: PERSONA_MODEL_PARAMS.max_tokens,
          temperature: PERSONA_MODEL_PARAMS.temperature,
          top_p: PERSONA_MODEL_PARAMS.top_p,
          system: [
            {
              type: "text",
              text: system,
              cache_control: { type: "ephemeral" },
            },
          ],
          messages: body.messages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
        });

        for await (const event of apiStream) {
          if (
            event.type === "content_block_delta" &&
            event.delta.type === "text_delta"
          ) {
            send("delta", { text: event.delta.text });
          }
        }
        send("done", {});
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        send("error", { message: msg });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
