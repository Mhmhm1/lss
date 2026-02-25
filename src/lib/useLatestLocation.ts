"use client";

import { useEffect, useState } from "react";
import type { TelemetryEvent } from "@/lib/types";
import { getRtSocket } from "@/lib/rtClient";

export type LatLng = { lat: number; lng: number };

export function useLatestLocation({
  project,
  deviceId,
  fallback,
}: {
  project: TelemetryEvent["project"];
  deviceId: string;
  fallback: LatLng;
}) {
  const [pos, setPos] = useState<LatLng & { tick?: number }>(fallback);

  useEffect(() => {
    const socket = getRtSocket();
    socket.emit("subscribe", { project, deviceId });

    const onEvent = (evt: TelemetryEvent) => {
      if (evt.project !== project) return;
      if (evt.deviceId !== deviceId) return;

      const lat = toNumber((evt.payload as Record<string, unknown>)?.lat);
      const lng = toNumber((evt.payload as Record<string, unknown>)?.lng);
      if (lat == null || lng == null) return;

      // Update `tick` so downstream can react even when lat/lng are identical
      // (e.g. repeated SOS presses while GPS is invalid and fallback coords are used).
      setPos({ lat, lng, tick: evt.ts || Date.now() });
    };

    socket.on("event", onEvent);
    return () => {
      socket.off("event", onEvent);
    };
  }, [project, deviceId]);

  return pos;
}

function toNumber(v: unknown): number | null {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  if (typeof v === "string") {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return null;
}
