"use client";

import { useEffect, useRef, useState } from "react";

import EventFeed from "@/components/EventFeed";
import LiveMap from "@/components/LiveMap";
import OverrideControls from "@/components/OverrideControls";
import ProjectHero from "@/components/ProjectHero";
import SectionCard from "@/components/SectionCard";
import { getRtSocket } from "@/lib/rtClient";
import type { TelemetryEvent } from "@/lib/types";
import { useLatestLocation } from "@/lib/useLatestLocation";

const DEVICE_ID = "watoto-esp32-1";

export default function WatotoPage() {
  const center = { lat: -4.303875, lng: 39.553394 };
  const pos = useLatestLocation({
    project: "watoto",
    deviceId: DEVICE_ID,
    fallback: center,
  });

  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);

  const [sosCard, setSosCard] = useState<{
    ts: number;
    bpm?: number;
    spo2?: number;
    lat?: number;
    lng?: number;
  } | null>(null);
  const hideTimerRef = useRef<number | null>(null);

  const [soundEnabled, setSoundEnabled] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const beepTimerRef = useRef<number | null>(null);

  const stopBeep = () => {
    if (beepTimerRef.current != null) {
      window.clearInterval(beepTimerRef.current);
      beepTimerRef.current = null;
    }
    try {
      if (oscRef.current) {
        oscRef.current.stop();
      }
    } catch {
      // ignore
    }
    oscRef.current = null;
    if (gainRef.current) {
      gainRef.current.disconnect();
    }
    gainRef.current = null;
  };

  const startBeep = async () => {
    if (!soundEnabled) return;
    if (oscRef.current) return;

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }

    const ctx = audioCtxRef.current;
    if (!ctx) return;

    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {
        return;
      }
    }

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.value = 0;

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();

    oscRef.current = osc;
    gainRef.current = gain;

    let on = false;
    beepTimerRef.current = window.setInterval(() => {
      const g = gainRef.current;
      if (!g) return;
      const now = ctx.currentTime;
      on = !on;
      g.gain.cancelScheduledValues(now);
      g.gain.setValueAtTime(g.gain.value, now);
      g.gain.linearRampToValueAtTime(on ? 0.12 : 0, now + 0.02);
    }, 350);
  };

  useEffect(() => {
    if (!sosCard) {
      stopBeep();
      return;
    }
    void startBeep();
    return () => {
      stopBeep();
    };
  }, [sosCard, soundEnabled]);

  useEffect(() => {
    const socket = getRtSocket();

    const subscribe = () => {
      socket.emit("subscribe", { project: "watoto", deviceId: DEVICE_ID });
      console.log("[watoto] subscribed", { project: "watoto", deviceId: DEVICE_ID });
    };

    if (socket.connected) {
      subscribe();
    } else {
      socket.on("connect", subscribe);
    }

    const onEvent = (evt: TelemetryEvent) => {
      console.log("[watoto] event", evt);
      if (evt.project !== "watoto") return;
      if (evt.deviceId !== DEVICE_ID) return;
      if (evt.type !== "sos") return;

      const payload = evt.payload as Record<string, unknown>;
      const lat = toNumber(payload?.lat);
      const lng = toNumber(payload?.lng);
      const bpm = toNumber(payload?.bpm);
      const spo2 = toNumber(payload?.spo2);

      setSosCard({ ts: evt.ts || Date.now(), bpm: bpm ?? undefined, spo2: spo2 ?? undefined, lat: lat ?? undefined, lng: lng ?? undefined });

      if (hideTimerRef.current != null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
      hideTimerRef.current = window.setTimeout(() => {
        setSosCard(null);
        hideTimerRef.current = null;
      }, 9000);
    };

    socket.on("event", onEvent);
    return () => {
      socket.off("event", onEvent);
      socket.off("connect", subscribe);
      if (hideTimerRef.current != null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    };
  }, []);

  const enablePushNotifications = async () => {
    if (pushBusy) return;
    setPushBusy(true);
    try {
      if (typeof window === "undefined") return;
      if (!("serviceWorker" in navigator)) {
        alert("Service Worker not supported in this browser");
        return;
      }
      if (!("PushManager" in window)) {
        alert("Push notifications not supported in this browser");
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        alert("Please allow notifications");
        return;
      }

      const rtUrl = process.env.NEXT_PUBLIC_RT_URL || "http://localhost:4000";

      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;

      const keyResp = await fetch(`${rtUrl}/api/push/vapidPublicKey`, { cache: "no-store" });
      const keyJson = (await keyResp.json()) as { ok?: boolean; publicKey?: string; error?: string };
      if (!keyJson?.ok || !keyJson.publicKey) {
        alert("Push not configured on server yet (missing VAPID keys)");
        return;
      }

      const appServerKey = urlBase64ToUint8Array(keyJson.publicKey);

      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: appServerKey,
      });

      const up = await fetch(`${rtUrl}/api/push/subscribe`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ deviceId: DEVICE_ID, subscription: sub }),
      });

      if (!up.ok) {
        alert("Failed to register push subscription");
        return;
      }

      setPushEnabled(true);
    } catch {
      alert("Failed to enable push notifications");
    } finally {
      setPushBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {sosCard ? (
        <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-[360px] max-w-[calc(100vw-2rem)] rounded-2xl border-2 border-red-500 bg-black/85 p-4 shadow-[0_12px_60px_rgba(0,0,0,0.75)] animate-pulse">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold tracking-wide text-red-200">EMERGENCY</div>
                <div className="mt-1 text-sm font-semibold text-white">Hello parent — SOS pressed</div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSosCard(null);
                  stopBeep();
                }}
                className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 text-[11px] font-medium text-zinc-100 hover:bg-white/10"
              >
                Close
              </button>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl border border-white/10 bg-white/5 p-2">
                <div className="text-[11px] text-zinc-400">Time</div>
                <div className="mt-1 font-medium text-white">{new Date(sosCard.ts).toLocaleString()}</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-2">
                <div className="text-[11px] text-zinc-400">Readings</div>
                <div className="mt-1 font-medium text-white">
                  {typeof sosCard.bpm === "number" ? `${sosCard.bpm.toFixed(0)} bpm` : "—"}
                  {" · "}
                  {typeof sosCard.spo2 === "number" ? `${sosCard.spo2.toFixed(0)}% SpO₂` : "—"}
                </div>
              </div>
              <div className="col-span-2 rounded-xl border border-white/10 bg-white/5 p-2">
                <div className="text-[11px] text-zinc-400">Coordinates</div>
                <div className="mt-1 font-medium text-white">
                  {typeof sosCard.lat === "number" && typeof sosCard.lng === "number"
                    ? `${sosCard.lat.toFixed(6)}, ${sosCard.lng.toFixed(6)}`
                    : "—"}
                </div>
              </div>
            </div>

            <div className="mt-3 text-xs text-zinc-200">
              Kindly view map for the live location.
            </div>

            <div className="mt-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setSoundEnabled(true);
                }}
                className="rounded-xl border border-white/10 bg-red-500/20 px-3 py-2 text-xs font-medium text-red-100 hover:bg-red-500/25"
              >
                Enable beep
              </button>
              <button
                type="button"
                onClick={() => {
                  setSoundEnabled(false);
                  stopBeep();
                }}
                className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-100 hover:bg-white/10"
              >
                Mute
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <ProjectHero
        title="Watoto Secure"
        subtitle="Live GPS tracking + distress alert (SOS). ESP32 posts telemetry; web can acknowledge alerts."
        badge={
          <div>
            <div className="text-zinc-400">Device</div>
            <div className="mt-1 font-medium text-white">{DEVICE_ID}</div>
            <div className="mt-3">
              <button
                type="button"
                onClick={enablePushNotifications}
                disabled={pushBusy}
                className={
                  "rounded-xl border border-white/10 px-3 py-2 text-[11px] font-medium transition " +
                  (pushEnabled
                    ? "bg-emerald-500/15 text-emerald-100"
                    : "bg-white/5 text-zinc-100 hover:bg-white/10") +
                  (pushBusy ? " opacity-60" : "")
                }
              >
                {pushEnabled ? "Notifications enabled" : pushBusy ? "Enabling..." : "Enable SOS notifications"}
              </button>
            </div>
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SectionCard title="Live Location" subtitle="Last known coordinates (OpenStreetMap)">
            <LiveMap center={center} marker={pos} label="Child device" />
          </SectionCard>
        </div>

        <div className="space-y-6">
          <SectionCard title="Override" subtitle="Acknowledge SOS / confirm response">
            <OverrideControls deviceId={DEVICE_ID} mode="watoto" />
          </SectionCard>

          <SectionCard title="Event Feed" subtitle="Telemetry events received from device">
            <EventFeed project="watoto" deviceId={DEVICE_ID} />
          </SectionCard>
        </div>
      </div>
    </div>
  );
}

function toNumber(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return null;
}

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}
