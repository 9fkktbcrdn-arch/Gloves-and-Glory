import { openDB, type DBSchema, type IDBPDatabase } from "idb";

export type OfflineOp =
  | { kind: "event_append"; gameId: string; payload: Record<string, unknown> }
  | { kind: "event_undo"; gameId: string }
  | { kind: "timer"; gameId: string; action: "start" | "pause" | "resume" | "end" };

interface GGDB extends DBSchema {
  queue: {
    key: string;
    value: { id: string; op: OfflineOp; createdAt: number };
    indexes: { "by-created": number };
  };
}

let dbPromise: Promise<IDBPDatabase<GGDB>> | null = null;

function getDb() {
  if (!dbPromise) {
    dbPromise = openDB<GGDB>("gloves-and-glory-offline", 1, {
      upgrade(db) {
        const store = db.createObjectStore("queue", { keyPath: "id" });
        store.createIndex("by-created", "createdAt");
      },
    });
  }
  return dbPromise;
}

export async function enqueueOffline(op: OfflineOp): Promise<string> {
  const db = await getDb();
  const id = crypto.randomUUID();
  await db.add("queue", { id, op, createdAt: Date.now() });
  return id;
}

/** Remove the most recent queued stat append for this game (LIFO). Used for offline undo. */
export async function popLastQueuedEventAppend(
  gameId: string,
): Promise<{ id: string; payload: Record<string, unknown> } | null> {
  const db = await getDb();
  const all = await db.getAllFromIndex("queue", "by-created");
  for (let i = all.length - 1; i >= 0; i--) {
    const row = all[i];
    if (row.op.kind === "event_append" && row.op.gameId === gameId) {
      await db.delete("queue", row.id);
      return { id: row.id, payload: row.op.payload };
    }
  }
  return null;
}

export async function drainOfflineQueue(processor: (op: OfflineOp) => Promise<void>): Promise<number> {
  const db = await getDb();
  const all = await db.getAllFromIndex("queue", "by-created");
  let n = 0;
  for (const row of all) {
    await processor(row.op);
    await db.delete("queue", row.id);
    n++;
  }
  return n;
}

export async function peekQueueLength(): Promise<number> {
  const db = await getDb();
  return db.count("queue");
}
