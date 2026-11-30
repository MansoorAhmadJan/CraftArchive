import type { Guide, GuideMetadata, Translation } from "@/features/craft-guides/guide";

type EntryId = { id: string; createdAt: number; updatedAt: number };
export type LibraryEntry = EntryId & { guide: Guide; frames: (string | null)[] };
export type LibrarySummary = EntryId & {
  title: Translation;
} & Pick<GuideMetadata, "region" | "tradition" | "reviewStatus">;

const databaseName = "craftarchive";
const guidesStore = "guides";
const summariesStore = "summaries";

function openArchive() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    let blocked = false;
    request.onupgradeneeded = () => {
      request.result.createObjectStore(guidesStore, { keyPath: "id" });
      request.result.createObjectStore(summariesStore, { keyPath: "id" });
    };
    request.onerror = () => reject(request.error);
    request.onblocked = () => {
      blocked = true;
      reject(new Error("Close other CraftArchive tabs and reload to open the library."));
    };
    request.onsuccess = () => {
      const database = request.result;
      if (blocked) {
        database.close();
        return;
      }
      database.onversionchange = () => database.close();
      resolve(database);
    };
  });
}

async function archiveTransaction<T>(
  stores: string[], mode: IDBTransactionMode, start: (transaction: IDBTransaction) => () => T,
) {
  const database = await openArchive();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(stores, mode);
      const result = start(transaction);
      transaction.oncomplete = () => resolve(result());
      transaction.onabort = () => reject(transaction.error ?? new Error("The archive transaction was interrupted."));
    });
  } finally {
    database.close();
  }
}

export function listGuides() {
  return archiveTransaction([summariesStore], "readonly", (transaction) => {
    const request: IDBRequest<LibrarySummary[]> = transaction.objectStore(summariesStore).getAll();
    return () => request.result.sort((a, b) => b.updatedAt - a.updatedAt);
  });
}

export function readGuide(id: string) {
  return archiveTransaction([guidesStore], "readonly", (transaction) => {
    const request: IDBRequest<LibraryEntry | undefined> = transaction.objectStore(guidesStore).get(id);
    return () => request.result;
  });
}

export function saveGuide(guide: Guide, frames: LibraryEntry["frames"], previous?: EntryId) {
  const now = Math.max(Date.now(), (previous?.updatedAt ?? 0) + 1);
  const entry = { id: previous?.id ?? crypto.randomUUID(), createdAt: previous?.createdAt ?? now, updatedAt: now, guide, frames };
  const { region, tradition, reviewStatus } = guide.metadata;
  const summary = { id: entry.id, createdAt: entry.createdAt, updatedAt: now, title: guide.title, region, tradition, reviewStatus };
  return archiveTransaction([guidesStore, summariesStore], "readwrite", (transaction) => {
    const summaries = transaction.objectStore(summariesStore);
    function write() {
      transaction.objectStore(guidesStore).put(entry);
      summaries.put(summary);
    }
    if (previous) {
      const current: IDBRequest<LibrarySummary | undefined> = summaries.get(entry.id);
      current.onsuccess = () => {
        if (current.result?.updatedAt === previous.updatedAt) write();
        else transaction.abort();
      };
    } else write();
    return () => ({ entry, summary });
  });
}

export function deleteGuide(id: string) {
  return archiveTransaction([guidesStore, summariesStore], "readwrite", (transaction) => {
    transaction.objectStore(guidesStore).delete(id);
    transaction.objectStore(summariesStore).delete(id);
    return () => undefined;
  });
}
