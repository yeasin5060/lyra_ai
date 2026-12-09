import { NextRequest, NextResponse } from "next/server";
import { getLocalDbMessages } from "@/lib/ai/server-ai-config";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const platform = searchParams.get("platform");

  const backendUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const targetUrl = platform
      ? `${backendUrl}/api/media/messages?platform=${encodeURIComponent(platform)}`
      : `${backendUrl}/api/media/messages`;

    const res = await fetch(targetUrl, {
      signal: controller.signal,
      cache: "no-store"
    });
    clearTimeout(timeout);

    if (res.ok) {
      const data = await res.json();
      return NextResponse.json(data);
    }
  } catch {
    // Express backend unreachable; read real DB store directly
  }

  const dbMessages = getLocalDbMessages(platform || undefined);
  return NextResponse.json({
    success: true,
    data: dbMessages
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const backendUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
    const res = await fetch(`${backendUrl}/api/media/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5000)
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || "Backend server unavailable for message ingest" },
      { status: 503 }
    );
  }
}
