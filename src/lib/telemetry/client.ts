"use client";

/**
 * Client-side Telemetry SDK with Batching + IndexedDB Offline Queue (T-0121 & T-0122).
 * - Buffers events in memory and flushes every 10s or at batch size 10.
 * - Falls back to IndexedDB (`langroom_telemetry_v1`) when offline and automatically drains on `online`.
 * - Uses `navigator.sendBeacon` on page unload to prevent event loss.
 */

export interface ClientTelemetryEvent {
  eventType: string;
  entityType?: string;
  entityId?: string;
  payload?: Record<string, unknown>;
  clientTimestamp: string;
}

const DB_NAME = "langroom_telemetry_v1";
const STORE_NAME = "pending_events";
const BATCH_SIZE = 10;
const FLUSH_INTERVAL_MS = 10_000;

let memoryQueue: ClientTelemetryEvent[] = [];
let flushTimer: number | null = null;
let initialized = false;

function openTelemetryDb(): Promise<IDBDatabase | null> {
  if (typeof window === "undefined" || !("indexedDB" in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { autoIncrement: true });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function persistOffline(events: ClientTelemetryEvent[]): Promise<void> {
  const db = await openTelemetryDb();
  if (!db || events.length === 0) return;
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    events.forEach((evt) => store.add(evt));
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

async function drainOfflineEvents(): Promise<ClientTelemetryEvent[]> {
  const db = await openTelemetryDb();
  if (!db) return [];
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    const store = tx.objectStore(STORE_NAME);
    const getAllReq = store.getAll();
    getAllReq.onsuccess = () => {
      const rows = (getAllReq.result || []) as ClientTelemetryEvent[];
      if (rows.length > 0) store.clear();
      resolve(rows);
    };
    getAllReq.onerror = () => resolve([]);
  });
}

export async function flushTelemetry(useBeacon = false): Promise<void> {
  if (typeof window === "undefined") return;

  const offlineRows = navigator.onLine ? await drainOfflineEvents() : [];
  const batch = [...offlineRows, ...memoryQueue];
  memoryQueue = [];

  if (batch.length === 0) return;

  if (!navigator.onLine) {
    await persistOffline(batch);
    return;
  }

  const body = JSON.stringify({ events: batch.slice(0, 100) });

  if (useBeacon && typeof navigator.sendBeacon === "function") {
    const ok = navigator.sendBeacon(
      "/api/telemetry/batch",
      new Blob([body], { type: "application/json" })
    );
    if (!ok) await persistOffline(batch);
    return;
  }

  try {
    const res = await fetch("/api/telemetry/batch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    });
    if (!res.ok && res.status >= 500) {
      await persistOffline(batch);
    }
  } catch {
    await persistOffline(batch);
  }
}

function ensureInitialized() {
  if (initialized || typeof window === "undefined") return;
  initialized = true;

  flushTimer = window.setInterval(() => {
    if (memoryQueue.length > 0) void flushTelemetry(false);
  }, FLUSH_INTERVAL_MS);

  window.addEventListener("online", () => {
    void flushTelemetry(false);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") {
      void flushTelemetry(true);
    }
  });
}

/**
 * Primary typed client telemetry helper: `track("PAGE_VIEW", { path: "/games" })`.
 */
export function track(
  eventType: string,
  payload?: Record<string, unknown>,
  entity?: { type: string; id?: string }
): void {
  if (typeof window === "undefined") return;
  ensureInitialized();

  memoryQueue.push({
    eventType,
    entityType: entity?.type,
    entityId: entity?.id,
    payload: payload || {},
    clientTimestamp: new Date().toISOString(),
  });

  if (memoryQueue.length >= BATCH_SIZE) {
    void flushTelemetry(false);
  }
}

export function stopTelemetryFlushTimer(): void {
  if (flushTimer !== null && typeof window !== "undefined") {
    window.clearInterval(flushTimer);
    flushTimer = null;
  }
}
