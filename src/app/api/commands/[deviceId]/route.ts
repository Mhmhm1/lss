import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function getRtUrl() {
  return process.env.NEXT_PUBLIC_RT_URL || "http://localhost:4000";
}

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ deviceId: string }> }
) {
  const rtUrl = getRtUrl();
  const { deviceId } = await ctx.params;

  const token = _req.headers.get("x-device-token") || "";

  const upstream = await fetch(`${rtUrl}/api/commands/${encodeURIComponent(deviceId)}`, {
    method: "GET",
    headers: {
      "x-device-token": token,
    },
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
