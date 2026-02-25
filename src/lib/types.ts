export type ProjectId = "watoto" | "rover" | "drone";

export type TelemetryEvent = {
  ts: number;
  project: ProjectId;
  deviceId: string;
  type: string;
  payload: Record<string, unknown>;
};

export type OverrideCommand =
  | { kind: "drive"; action: "forward" | "back" | "left" | "right" | "stop" }
  | { kind: "sos_ack" }
  | { kind: "payload"; action: "drop" | "arm" | "disarm" };
