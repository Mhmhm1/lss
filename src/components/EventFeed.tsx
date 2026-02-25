"use client";

import { useEffect, useMemo, useState } from "react";
import type { ProjectId, TelemetryEvent } from "@/lib/types";
import { getRtSocket } from "@/lib/rtClient";

export default function EventFeed({
  project,
  deviceId,
}: {
  project?: ProjectId;
  deviceId?: string;
}) {
  const [events, setEvents] = useState<TelemetryEvent[]>([]);

  const title = useMemo(() => {
    if (deviceId) return `Device: ${deviceId}`;
    if (project) return `Project: ${project}`;
    return "All events";
  }, [deviceId, project]);

  useEffect(() => {
    const rtUrl =
      process.env.NEXT_PUBLIC_RT_URL ||
      (typeof window !== "undefined" ? window.location.origin : "http://localhost:4000");

    fetch(`${rtUrl}/api/events?limit=50`)
      .then((r) => r.json())
      .then((data) => {
        if (data?.ok && Array.isArray(data.events)) {
          setEvents(data.events.reverse());
        }
      })
      .catch(() => {});

    const socket = getRtSocket();
    socket.emit("subscribe", { project, deviceId });

    const onEvent = (evt: TelemetryEvent) => {
      if (project && evt.project !== project) return;
      if (deviceId && evt.deviceId !== deviceId) return;
      setEvents((prev) => [...prev.slice(-199), evt]);
    };

    socket.on("event", onEvent);
    return () => {
      socket.off("event", onEvent);
    };
  }, [project, deviceId]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-xs font-medium text-zinc-300">{title}</div>
        <div className="text-[11px] text-zinc-500">{events.length} events</div>
      </div>
      <div className="max-h-[360px] overflow-auto rounded-xl border border-white/10 bg-black/30">
        <table className="w-full text-left text-xs">
          <thead className="sticky top-0 bg-zinc-950/90 text-[11px] text-zinc-400">
            <tr>
              <th className="px-3 py-2 font-medium">Time</th>
              <th className="px-3 py-2 font-medium">Device</th>
              <th className="px-3 py-2 font-medium">Type</th>
              <th className="px-3 py-2 font-medium">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {events
              .slice()
              .reverse()
              .map((e, idx) => (
                <tr key={`${e.ts}-${idx}`} className="hover:bg-white/5">
                  <td className="px-3 py-2 text-zinc-400">{new Date(e.ts).toLocaleTimeString()}</td>
                  <td className="px-3 py-2 text-zinc-200">{e.deviceId}</td>
                  <td className="px-3 py-2 text-zinc-200">{e.type}</td>
                  <td className="px-3 py-2 text-zinc-400">
                    <code className="text-[11px]">{compactJson(e.payload)}</code>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function compactJson(obj: unknown) {
  try {
    return JSON.stringify(obj);
  } catch {
    return String(obj);
  }
}
