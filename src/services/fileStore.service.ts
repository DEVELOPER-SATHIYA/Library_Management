/**
 * Keeps the library data in an Excel file on the librarian's computer, using the
 * File System Access API (Chrome / Edge). The chosen file handle is remembered in
 * IndexedDB so the same file can be reopened after a refresh (the browser asks once
 * to allow access again).
 */

const DB_NAME = "library-app";
const STORE = "handles";
const KEY = "dataFile";

export const fileAccessSupported = (): boolean =>
  typeof window !== "undefined" && typeof window.showOpenFilePicker === "function";

/* ---------- IndexedDB (one key/value store) ---------- */

const openDb = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

const withStore = async <T,>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> => {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = run(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  } finally {
    db.close();
  }
};

/** The file chosen earlier, if any. Never throws (private mode / blocked storage just returns null). */
export const getSavedHandle = async (): Promise<FileSystemFileHandle | null> => {
  if (!fileAccessSupported()) return null;
  try {
    return ((await withStore("readonly", (s) => s.get(KEY))) as FileSystemFileHandle | undefined) ?? null;
  } catch {
    return null;
  }
};

const saveHandle = async (handle: FileSystemFileHandle) => {
  try {
    await withStore("readwrite", (s) => s.put(handle, KEY));
  } catch {
    /* can't remember it — the librarian will just pick the file again after a refresh */
  }
};

export const forgetHandle = async () => {
  try {
    await withStore("readwrite", (s) => s.delete(KEY));
  } catch {
    /* nothing stored */
  }
};

/* ---------- file access ---------- */

/** True when we may already read and write the file without asking. */
export const hasPermission = async (handle: FileSystemFileHandle) =>
  (await handle.queryPermission({ mode: "readwrite" })) === "granted";

/** Asks the browser for read/write access. Must be called from a click. */
export const requestPermission = async (handle: FileSystemFileHandle) =>
  (await handle.requestPermission({ mode: "readwrite" })) === "granted";

/** Lets the librarian choose the Excel file (must be called from a click). Returns null if cancelled. */
export const pickDataFile = async (): Promise<FileSystemFileHandle | null> => {
  if (!window.showOpenFilePicker) throw new Error("Saving to an Excel file needs Google Chrome or Microsoft Edge.");
  try {
    const [handle] = await window.showOpenFilePicker({
      id: "library-data",
      multiple: false,
      types: [
        {
          description: "Excel workbook",
          accept: { "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [".xlsx"] },
        },
      ],
    });
    if (!(await requestPermission(handle))) throw new Error("Permission to edit the file was not given.");
    await saveHandle(handle);
    return handle;
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") return null; // picker closed
    throw e;
  }
};

export const readHandle = async (handle: FileSystemFileHandle): Promise<ArrayBuffer> =>
  (await handle.getFile()).arrayBuffer();

/** Replaces the file's contents. Fails (e.g. NoModificationAllowedError) while Excel has the file open. */
export const writeHandle = async (handle: FileSystemFileHandle, blob: Blob) => {
  const writable = await handle.createWritable();
  try {
    await writable.write(blob);
    await writable.close();
  } catch (e) {
    await writable.abort().catch(() => undefined);
    throw e;
  }
};

/** Human-readable reason a save failed. */
export const saveErrorMessage = (e: unknown, fileName: string) => {
  const name = e instanceof DOMException ? e.name : "";
  if (name === "NoModificationAllowedError" || name === "InvalidStateError")
    return `${fileName} is locked — if it's open in Excel, close it and click Retry.`;
  if (name === "NotAllowedError") return `Permission to edit ${fileName} was withdrawn — click Retry to allow it again.`;
  if (name === "NotFoundError") return `${fileName} was moved or deleted — open the file again.`;
  return e instanceof Error ? e.message : `Couldn't save to ${fileName}.`;
};
