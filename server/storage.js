const fs = require("fs");
const path = require("path");

const eventsPath = path.join(process.cwd(), "server", "events.jsonl");

function ensureFile() {
  try {
    fs.mkdirSync(path.dirname(eventsPath), { recursive: true });
    if (!fs.existsSync(eventsPath)) fs.writeFileSync(eventsPath, "", "utf8");
  } catch {
    // ignore
  }
}

function insertEvent({ ts, project, deviceId, type, payload }) {
  ensureFile();

  const row = {
    id: `${ts}-${Math.random().toString(16).slice(2)}`,
    ts,
    project,
    deviceId,
    type,
    payload: payload ?? {},
  };

  try {
    fs.appendFileSync(eventsPath, JSON.stringify(row) + "\n", "utf8");
  } catch {
    // ignore
  }
}

function listRecentEvents(limit = 100) {
  ensureFile();
  try {
    const content = fs.readFileSync(eventsPath, "utf8");
    const lines = content.split(/\r?\n/).filter(Boolean);
    const recent = lines.slice(-limit);
    const parsed = recent
      .map((l) => {
        try {
          return JSON.parse(l);
        } catch {
          return null;
        }
      })
      .filter(Boolean);

    return parsed.sort((a, b) => (b.ts || 0) - (a.ts || 0));
  } catch {
    return [];
  }
}

module.exports = {
  insertEvent,
  listRecentEvents,
};
