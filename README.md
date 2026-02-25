This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## Realtime + ESP32 integration

This repo runs:

- `Next.js` web UI on `http://localhost:3000`
- Realtime server (Express + Socket.IO) on `http://localhost:4000`

### Run

```bash
npm install
npm run dev
```

### Device tokens (demo)

The realtime server uses a simple shared token header `x-device-token`.

- `WATOTO_DEMO_TOKEN` -> deviceId `watoto-esp32-1` (project `watoto`)
- `ROVER_DEMO_TOKEN`  -> deviceId `rover-esp32-1`  (project `rover`)
- `DRONE_DEMO_TOKEN`  -> deviceId `drone-esp32-1`  (project `drone`)

Update tokens in `server/server.js`.

### ESP32 -> server telemetry (HTTP)

POST telemetry to:

`http://<PC-IP>:4000/api/telemetry`

Headers:

- `Content-Type: application/json`
- `x-device-token: <TOKEN>`

Body (example location ping):

```json
{
  "type": "location",
  "lat": -1.286389,
  "lng": 36.817223,
  "speed": 0.4,
  "battery": 78
}
```

Watoto Secure (SOS button):

```json
{
  "type": "sos",
  "lat": -1.286389,
  "lng": 36.817223,
  "pressed": true
}
```

Mars Rover detection:

- Blue -> water
- Red/Green -> minerals

```json
{
  "type": "detection",
  "lat": 25.1972,
  "lng": 55.2744,
  "color": "blue",
  "label": "water"
}
```

Search Drone human detection:

```json
{
  "type": "human_detected",
  "lat": -3.3869,
  "lng": 36.68299,
  "thermal": 1,
  "pir": 1
}
```

### Server -> ESP32 commands

You can send commands from the web UI (override buttons). ESP32 can poll latest command:

`GET http://<PC-IP>:4000/api/commands/<deviceId>`

Header:

- `x-device-token: <TOKEN>`

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
