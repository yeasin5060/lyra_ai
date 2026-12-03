import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { ip, port = 5555 } = body || {};

    if (!ip || typeof ip !== "string" || !ip.trim()) {
      return NextResponse.json(
        { success: false, message: "ডিভাইসের একটি বৈধ আইপি (IP Address) প্রয়োজন।" },
        { status: 400 }
      );
    }

    const backendUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);
      const res = await fetch(`${backendUrl}/api/device/connect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ip: ip.trim(), port }),
        signal: controller.signal
      });
      clearTimeout(timeout);

      const data = await res.json();
      return NextResponse.json(data, { status: res.status });
    } catch {
      return NextResponse.json(
        {
          success: false,
          message: "ব্যাকএন্ড সার্ভার (port 5000) চালু নেই। সার্ভার চালু করে পুনরায় ওয়্যারলেস ADB কানেক্ট চেষ্টা করুন।"
        },
        { status: 503 }
      );
    }
  } catch (err: any) {
    return NextResponse.json(
      { success: false, message: err?.message || "Invalid request payload" },
      { status: 400 }
    );
  }
}
