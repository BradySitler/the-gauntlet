"use client";

import { useEffect, useState } from "react";

type Status = "checking" | "unsupported" | "install" | "off" | "on" | "blocked" | "busy";

const b64ToBytes = (b64: string) => {
  const s = atob((b64 + "=".repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};

/** GM page switch for phone notifications about new hide requests. */
export default function PushToggle() {
  const [status, setStatus] = useState<Status>("checking");
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        // iPhones only offer push once the site is opened from the home screen.
        const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
        return setStatus(ios && !matchMedia("(display-mode: standalone)").matches ? "install" : "unsupported");
      }
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
      if (Notification.permission === "denied") return setStatus("blocked");
      setStatus((await reg.pushManager.getSubscription()) ? "on" : "off");
    })().catch(() => setStatus("unsupported"));
  }, []);

  async function turnOn() {
    setStatus("busy");
    setError("");
    try {
      if ((await Notification.requestPermission()) !== "granted") return setStatus("blocked");
      const { publicKey } = await (await fetch("/api/gm/push")).json();
      const reg = await navigator.serviceWorker.ready;
      // The browser's push service can hang when it's unreachable; don't spin forever.
      const sub = await Promise.race([
        reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(publicKey) }),
        new Promise<never>((_, no) => setTimeout(() => no(new Error("Couldn't reach your browser's notification service. Try again.")), 20000)),
      ]);
      const res = await fetch("/api/gm/push", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub) });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || `HTTP ${res.status}`);
      setStatus("on");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setStatus("off");
    }
  }

  async function turnOff() {
    setStatus("busy");
    const sub = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
    if (sub) {
      await fetch("/api/gm/push", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
      await sub.unsubscribe();
    }
    setStatus("off");
  }

  if (status === "checking" || status === "unsupported") return null;
  return (
    <div className="panel mt-4 flex flex-wrap items-center gap-3 p-4">
      <div className="min-w-0 flex-1">
        <div className="kicker">Hide request alerts</div>
        <p className="text-sm text-muted">
          {status === "on" && "This device gets a notification for every new hide request."}
          {status === "off" && "Get a notification on this device when a player files a hide request."}
          {status === "busy" && "One moment…"}
          {status === "blocked" && "Notifications are blocked for this site. Allow them in your phone or browser settings, then reload."}
          {status === "install" && "On iPhone: tap Share, then Add to Home Screen, then open Finding Glinda from your home screen and come back here."}
        </p>
        {error && <p className="mt-1 text-sm text-pink" role="alert">{error}</p>}
      </div>
      {status === "off" && <button className="btn" onClick={turnOn}>Turn on notifications</button>}
      {status === "on" && <button className="btn btn-ghost" onClick={turnOff}>Turn off</button>}
    </div>
  );
}
