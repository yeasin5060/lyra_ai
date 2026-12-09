import { NextResponse } from "next/server";
import { getLocalDbMessages } from "@/lib/ai/server-ai-config";

export async function GET() {
  const backendUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(`${backendUrl}/api/media/events`, {
      signal: controller.signal,
      cache: "no-store"
    });
    clearTimeout(timeout);

    if (res.ok) {
      const data = await res.json();
      return NextResponse.json(data);
    }
  } catch {
    // Fallback to real DB messages
  }

  const msgs = getLocalDbMessages().slice(0, 4);
  if (msgs.length > 0) {
    return NextResponse.json({
      success: true,
      data: msgs.map((m) => ({
        id: m.id,
        time: m.timeShort || "এইমাত্র",
        text: `${m.senderName} (${m.platformName}): ${m.messageText.slice(0, 32)}`,
        type: "msg"
      }))
    });
  }

  return NextResponse.json({
    success: true,
    data: [
      {
        id: "live-ready",
        time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        text: "ডাটাবেস প্রস্তুত — রিয়েল মেসেজ বা মোবাইল সিঙ্ক করুন",
        type: "sys"
      }
    ]
  });
}
