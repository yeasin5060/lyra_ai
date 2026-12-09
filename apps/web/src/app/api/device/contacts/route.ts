import { NextRequest, NextResponse } from "next/server";
import { getLocalDbContacts, saveLocalDbContact } from "@/lib/ai/server-ai-config";

export async function GET() {
  const backendUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(`${backendUrl}/api/device/contacts`, {
      signal: controller.signal,
      cache: "no-store"
    });
    clearTimeout(timeout);
    if (res.ok) {
      const data = await res.json();
      return NextResponse.json(data);
    }
  } catch {}

  return NextResponse.json({
    success: true,
    data: getLocalDbContacts()
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const backendUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(`${backendUrl}/api/device/contacts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal
      });
      clearTimeout(timeout);
      if (res.ok) {
        const data = await res.json();
        return NextResponse.json(data);
      }
    } catch {}

    const saved = saveLocalDbContact({
      name: String(body?.name || "Unknown"),
      nameBangla: String(body?.nameBangla || body?.name || "Unknown"),
      phone: String(body?.phone || ""),
      relationship: body?.relationship ? String(body.relationship) : "Mobile Contact",
      isFavorite: Boolean(body?.isFavorite)
    });
    return NextResponse.json({ success: true, data: saved });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err?.message || "Failed" }, { status: 500 });
  }
}
