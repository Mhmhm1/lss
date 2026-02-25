import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function getRtUrl() {
  return process.env.NEXT_PUBLIC_RT_URL || "http://localhost:4000";
}

export async function POST(req: Request) {
  const rtUrl = getRtUrl();

  const token = req.headers.get("x-device-token") || "";
  let body: unknown = null;

  try {
    body = await req.json();
  } catch {
    body = null;
  }

  const upstream = await fetch(`${rtUrl}/api/telemetry`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-device-token": token,
    },
    body: JSON.stringify(body || {}),
    cache: "no-store",
  });

  const text = await upstream.text();
  return new NextResponse(text, {
    status: upstream.status,
    headers: {
      "content-type": upstream.headers.get("content-type") || "application/json",
    },
  });
}
