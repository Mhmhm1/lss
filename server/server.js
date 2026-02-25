const express = require("express");
const http = require("http");
const cors = require("cors");
const { Server } = require("socket.io");
const { insertEvent, listRecentEvents } = require("./storage");
const webpush = require("web-push");
const next = require("next");

const PORT = Number(process.env.PORT || process.env.RT_PORT || 4000);
const SERVE_NEXT = process.env.SERVE_NEXT === "1" || Boolean(process.env.PORT);

const VAPID_PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY || "";
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY || "";

if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(
    process.env.VAPID_SUBJECT || "mailto:admin@example.com",
    VAPID_PUBLIC_KEY,
    VAPID_PRIVATE_KEY
  );
}

// Simple shared tokens (replace later with per-device provisioning)
// Format: token -> { deviceId, project }
const DEVICE_TOKENS = {
  "WATOTO_DEMO_TOKEN": { deviceId: "watoto-esp32-1", project: "watoto" },
  "ROVER_DEMO_TOKEN": { deviceId: "rover-esp32-1", project: "rover" },
  "DRONE_DEMO_TOKEN": { deviceId: "drone-esp32-1", project: "drone" },
};

function getDeviceFromToken(req) {
  const token = req.header("x-device-token");
  if (!token) return null;
  return DEVICE_TOKENS[token] || null;
}

const app = express();
app.use(cors());
app.use(express.json({ limit: "256kb" }));

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: true,
    methods: ["GET", "POST"],
  },
});

// In-memory latest command per device
const latestCommandByDevice = new Map();

// In-memory push subscriptions
// Map key: deviceId -> Map(endpoint -> subscription)
const pushSubsByDevice = new Map();

function addSubscription(deviceId, sub) {
  if (!deviceId || !sub || !sub.endpoint) return;
  let byEndpoint = pushSubsByDevice.get(deviceId);
  if (!byEndpoint) {
    byEndpoint = new Map();
    pushSubsByDevice.set(deviceId, byEndpoint);
  }
  byEndpoint.set(sub.endpoint, sub);
}

function removeSubscription(deviceId, endpoint) {
  const byEndpoint = pushSubsByDevice.get(deviceId);
  if (!byEndpoint) return;
  byEndpoint.delete(endpoint);
  if (byEndpoint.size === 0) pushSubsByDevice.delete(deviceId);
}

async function sendPushToDevice(deviceId, payload) {
  if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) return;
  const byEndpoint = pushSubsByDevice.get(deviceId);
  if (!byEndpoint || byEndpoint.size === 0) return;

  const body = JSON.stringify(payload);
  const subs = Array.from(byEndpoint.values());

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(sub, body);
      } catch (err) {
        const statusCode = err && typeof err === "object" ? err.statusCode : null;
        // Subscription expired/invalid
        if (statusCode === 404 || statusCode === 410) {
          removeSubscription(deviceId, sub.endpoint);
        }
      }
    })
  );
}

io.on("connection", (socket) => {
  socket.on("subscribe", ({ project, deviceId } = {}) => {
    // Avoid double-delivery when server emits to both project and device rooms.
    // If a client is interested in a specific device, subscribing to the device room
    // is sufficient (and prevents receiving the same event twice).
    if (deviceId) {
      socket.join(`device:${deviceId}`);
      return;
    }

    if (project) socket.join(`project:${project}`);
  });

  // Web client sending override commands
  socket.on("command", ({ deviceId, command } = {}) => {
    if (!deviceId || !command) return;

    const cmd = {
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      ts: Date.now(),
      deviceId,
      command,
    };

    latestCommandByDevice.set(deviceId, cmd);
    io.to(`device:${deviceId}`).emit("command", cmd);
  });
});

// --- API ------------------------------------------------------------
// GET VAPID public key
app.get("/api/push/vapidPublicKey", (_req, res) => {
  if (!VAPID_PUBLIC_KEY) return res.status(503).json({ ok: false, error: "vapid_not_configured" });
  return res.json({ ok: true, publicKey: VAPID_PUBLIC_KEY });
});

// POST push subscription
// body: { deviceId, subscription }
app.post("/api/push/subscribe", (req, res) => {
  const deviceId = String(req.body?.deviceId || "");
  const subscription = req.body?.subscription;
  if (!deviceId || !subscription) return res.status(400).json({ ok: false, error: "bad_request" });

  addSubscription(deviceId, subscription);
  return res.json({ ok: true });
});

// POST telemetry from ESP32
// body: { ts?, type, project?, deviceId?, lat, lng, ...payload }
app.post("/api/telemetry", (req, res) => {
  const device = getDeviceFromToken(req);
  if (!device) return res.status(401).json({ ok: false, error: "unauthorized" });

  const ts = Number(req.body?.ts || Date.now());
  const type = String(req.body?.type || "unknown");
  const payload = req.body || {};

  const event = {
    ts,
    project: device.project,
    deviceId: device.deviceId,
    type,
    payload,
  };

  insertEvent(event);

  io.to(`project:${event.project}`).emit("event", event);
  io.to(`device:${event.deviceId}`).emit("event", event);

  if (event.type === "sos") {
    void sendPushToDevice(event.deviceId, {
      title: "Watoto SOS Alert",
      body: "Hello parent — SOS pressed. Open the app to view live location.",
      ts: event.ts,
      deviceId: event.deviceId,
      project: event.project,
      lat: event.payload?.lat,
      lng: event.payload?.lng,
      bpm: event.payload?.bpm,
      spo2: event.payload?.spo2,
      url: process.env.PUSH_CLICK_URL || "/watoto",
    });
  }

  return res.json({ ok: true });
});

// GET recent events
app.get("/api/events", (req, res) => {
  const limit = Math.max(1, Math.min(500, Number(req.query?.limit || 100)));
  const events = listRecentEvents(limit);
  res.json({ ok: true, events });
});

// Web posts command (alternative to socket)
app.post("/api/command", (req, res) => {
  const deviceId = String(req.body?.deviceId || "");
  const command = req.body?.command;
  if (!deviceId || !command) return res.status(400).json({ ok: false, error: "bad_request" });

  const cmd = {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    ts: Date.now(),
    deviceId,
    command,
  };

  latestCommandByDevice.set(deviceId, cmd);
  io.to(`device:${deviceId}`).emit("command", cmd);

  res.json({ ok: true, command: cmd });
});

// ESP32 polls latest command
app.get("/api/commands/:deviceId", (req, res) => {
  const device = getDeviceFromToken(req);
  if (!device) return res.status(401).json({ ok: false, error: "unauthorized" });
  if (device.deviceId !== req.params.deviceId) {
    return res.status(403).json({ ok: false, error: "forbidden" });
  }

  const cmd = latestCommandByDevice.get(device.deviceId) || null;
  res.json({ ok: true, command: cmd });
});

server.listen(PORT, () => {
  // eslint-disable-next-line no-console
  console.log(`[server] listening on http://localhost:${PORT}`);
});

if (SERVE_NEXT) {
  const dev = process.env.NODE_ENV !== "production";
  const nextApp = next({ dev });
  const handle = nextApp.getRequestHandler();

  nextApp
    .prepare()
    .then(() => {
      // Must be AFTER all our API routes.
      app.all("*", (req, res) => handle(req, res));
    })
    .catch((err) => {
      // eslint-disable-next-line no-console
      console.error("[server] next prepare failed", err);
    });
}
