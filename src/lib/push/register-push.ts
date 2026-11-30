"use client";

/**
 * Tarayıcıda Web Push aboneliği başlatır/kaldırır.
 * VAPID anahtarı yapılandırılmadıysa veya tarayıcı desteklemiyorsa güvenli şekilde
 * `{ ok: false }` döner (UI buna göre bilgi gösterebilir).
 */
export interface PushRegistrationResult {
  ok: boolean;
  reason?: "unsupported" | "not_configured" | "denied" | "error";
  message?: string;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(new ArrayBuffer(rawData.length));
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

function isPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

export async function registerPushNotifications(): Promise<PushRegistrationResult> {
  if (!isPushSupported()) {
    return { ok: false, reason: "unsupported", message: "Tarayıcınız push bildirimlerini desteklemiyor." };
  }

  try {
    const keyResponse = await fetch("/api/push/vapid-public-key");
    const { publicKey } = await keyResponse.json();
    if (!publicKey) {
      return { ok: false, reason: "not_configured", message: "Push bildirimleri henüz yapılandırılmadı." };
    }

    const permission = await Notification.requestPermission();
    if (permission !== "granted") {
      return { ok: false, reason: "denied", message: "Bildirim izni verilmedi." };
    }

    const registration = await navigator.serviceWorker.register("/sw.js");
    await navigator.serviceWorker.ready;

    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });

    const json = subscription.toJSON();
    const response = await fetch("/api/push/subscriptions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        endpoint: subscription.endpoint,
        keys: json.keys,
        platform: "web",
      }),
    });

    if (!response.ok) {
      const data = await response.json();
      return { ok: false, reason: "error", message: data.error || "Abonelik kaydedilemedi." };
    }

    return { ok: true };
  } catch (err: unknown) {
    return {
      ok: false,
      reason: "error",
      message: err instanceof Error ? err.message : "Push aboneliği başlatılamadı.",
    };
  }
}

export async function unregisterPushNotifications(): Promise<PushRegistrationResult> {
  if (!isPushSupported()) {
    return { ok: false, reason: "unsupported" };
  }

  try {
    const registration = await navigator.serviceWorker.getRegistration("/sw.js");
    const subscription = await registration?.pushManager.getSubscription();

    if (subscription) {
      await fetch("/api/push/subscriptions", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint: subscription.endpoint }),
      });
      await subscription.unsubscribe();
    }

    return { ok: true };
  } catch (err: unknown) {
    return {
      ok: false,
      reason: "error",
      message: err instanceof Error ? err.message : "Abonelik kaldırılamadı.",
    };
  }
}
