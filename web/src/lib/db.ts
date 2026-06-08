// 本地 IndexedDB 存储层。P0 暂用本地，结构与未来 Supabase schema 对齐，方便后续迁移。
import { openDB, IDBPDatabase } from "idb";

export type DiaryImage = {
  id: string;
  blob: Blob;
  createdAt: number;
};

export type DiaryEntry = {
  id: string;
  content: string;
  mood?: string;
  imageIds: string[];
  createdAt: number;
  updatedAt: number;
};

export type ChatTurn = {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
};

type DiaryDB = {
  entries: DiaryEntry;
  images: DiaryImage;
  chat: ChatTurn;
  meta: { key: string; value: unknown };
};

const DB_NAME = "clawd-diary";
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<DiaryDB>> | null = null;

function getDB() {
  if (!dbPromise) {
    if (typeof indexedDB === "undefined") {
      throw new Error("IndexedDB unavailable (SSR or unsupported browser).");
    }
    dbPromise = openDB<DiaryDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("entries")) {
          const s = db.createObjectStore("entries", { keyPath: "id" });
          s.createIndex("createdAt" as never, "createdAt");
        }
        if (!db.objectStoreNames.contains("images")) {
          db.createObjectStore("images", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("chat")) {
          const s = db.createObjectStore("chat", { keyPath: "id" });
          s.createIndex("createdAt" as never, "createdAt");
        }
        if (!db.objectStoreNames.contains("meta")) {
          db.createObjectStore("meta", { keyPath: "key" });
        }
      },
    });
  }
  return dbPromise;
}

function uid() {
  return (
    Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8)
  );
}

// ─── 日记 CRUD ───────────────────────────────────────────
export async function listEntries(): Promise<DiaryEntry[]> {
  const db = await getDB();
  const all = await db.getAll("entries");
  return all.sort((a, b) => b.createdAt - a.createdAt);
}

export async function getEntry(id: string): Promise<DiaryEntry | undefined> {
  const db = await getDB();
  return db.get("entries", id);
}

export async function createEntry(input: {
  content: string;
  mood?: string;
  images?: File[];
}): Promise<DiaryEntry> {
  const db = await getDB();
  const now = Date.now();
  const imageIds: string[] = [];
  if (input.images?.length) {
    for (const f of input.images) {
      const id = uid();
      await db.put("images", { id, blob: f, createdAt: now });
      imageIds.push(id);
    }
  }
  const entry: DiaryEntry = {
    id: uid(),
    content: input.content,
    mood: input.mood,
    imageIds,
    createdAt: now,
    updatedAt: now,
  };
  await db.put("entries", entry);
  return entry;
}

export async function updateEntry(
  id: string,
  patch: Partial<Pick<DiaryEntry, "content" | "mood">>,
): Promise<void> {
  const db = await getDB();
  const cur = await db.get("entries", id);
  if (!cur) return;
  await db.put("entries", { ...cur, ...patch, updatedAt: Date.now() });
}

export async function deleteEntry(id: string): Promise<void> {
  const db = await getDB();
  const cur = await db.get("entries", id);
  if (cur?.imageIds) {
    for (const imgId of cur.imageIds) {
      await db.delete("images", imgId);
    }
  }
  await db.delete("entries", id);
}

export async function getImage(id: string): Promise<Blob | undefined> {
  const db = await getDB();
  const rec = await db.get("images", id);
  return rec?.blob;
}

// 把最近 N 条日记转成喂给 Claude 的精简上下文
export async function recentDiariesForChat(n = 5) {
  const entries = (await listEntries()).slice(0, n);
  return entries.map((e) => ({
    created_at: new Date(e.createdAt).toISOString().slice(0, 10),
    summary: e.content.slice(0, 120),
    mood: e.mood,
  }));
}

// ─── 对话历史 ────────────────────────────────────────────
export async function listChat(limit = 50): Promise<ChatTurn[]> {
  const db = await getDB();
  const all = await db.getAll("chat");
  return all.sort((a, b) => a.createdAt - b.createdAt).slice(-limit);
}

export async function appendChat(
  role: "user" | "assistant",
  content: string,
): Promise<ChatTurn> {
  const db = await getDB();
  const turn: ChatTurn = {
    id: uid(),
    role,
    content,
    createdAt: Date.now(),
  };
  await db.put("chat", turn);
  return turn;
}

export async function clearChat(): Promise<void> {
  const db = await getDB();
  await db.clear("chat");
}

// ─── meta ────────────────────────────────────────────────
export async function getMeta<T = unknown>(key: string): Promise<T | undefined> {
  const db = await getDB();
  const rec = await db.get("meta", key);
  return rec?.value as T | undefined;
}
export async function setMeta(key: string, value: unknown): Promise<void> {
  const db = await getDB();
  await db.put("meta", { key, value });
}
