"use client";

import { useMemo } from "react";
import type { OverrideCommand } from "@/lib/types";
import { getRtSocket } from "@/lib/rtClient";

export default function OverrideControls({
  deviceId,
  mode,
}: {
  deviceId: string;
  mode: "drive" | "watoto" | "drone";
}) {
  const buttons = useMemo(() => {
    if (mode === "watoto") {
      return [
        { label: "Acknowledge SOS", command: { kind: "sos_ack" } satisfies OverrideCommand },
      ];
    }

    if (mode === "drone") {
      return [
        { label: "Payload Arm", command: { kind: "payload", action: "arm" } satisfies OverrideCommand },
        { label: "Payload Drop", command: { kind: "payload", action: "drop" } satisfies OverrideCommand },
        { label: "Payload Disarm", command: { kind: "payload", action: "disarm" } satisfies OverrideCommand },
      ];
    }

    return [
      { label: "Forward", command: { kind: "drive", action: "forward" } satisfies OverrideCommand },
      { label: "Left", command: { kind: "drive", action: "left" } satisfies OverrideCommand },
      { label: "Stop", command: { kind: "drive", action: "stop" } satisfies OverrideCommand },
      { label: "Right", command: { kind: "drive", action: "right" } satisfies OverrideCommand },
      { label: "Back", command: { kind: "drive", action: "back" } satisfies OverrideCommand },
    ];
  }, [mode]);

  return (
    <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
      {buttons.map((b) => (
        <button
          key={b.label}
          type="button"
          onClick={() => sendCommand(deviceId, b.command)}
          className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-medium text-zinc-100 transition hover:bg-white/10"
        >
          {b.label}
        </button>
      ))}
    </div>
  );
}

function sendCommand(deviceId: string, command: OverrideCommand) {
  const socket = getRtSocket();
  socket.emit("command", { deviceId, command });
}
