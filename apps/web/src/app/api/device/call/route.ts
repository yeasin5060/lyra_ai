import { NextRequest, NextResponse } from "next/server";
import { extractPhoneNumberFromSpeech, findLocalDbContact } from "@/lib/ai/server-ai-config";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { target } = body || {};

    const backendUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(`${backendUrl}/api/device/call`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: controller.signal
      });
      clearTimeout(timeout);
      if (res.status !== 503 && res.status !== 502) {
        const data = await res.json();
        return NextResponse.json(data, { status: res.status });
      }
    } catch {}

    const rawTarget = String(target || "").trim();
    const spokenPhone = extractPhoneNumberFromSpeech(rawTarget);
    const dbMatch = findLocalDbContact(rawTarget);

    if (!spokenPhone && !dbMatch) {
      return NextResponse.json(
        {
          success: false,
          message: `"${rawTarget}" নামে কোনো সেভ করা কন্টাক্ট বা বৈধ ফোন নাম্বার পাওয়া যায়নি। সঠিক নাম্বার বলুন অথবা ফোন থেকে কন্টাক্ট সিঙ্ক করুন।`
        },
        { status: 404 }
      );
    }

    const contactName = dbMatch ? dbMatch.nameBangla || dbMatch.name : spokenPhone!;
    const phoneNumber = spokenPhone || dbMatch!.phone;

    return NextResponse.json({
      success: true,
      data: {
        id: `call-${Date.now()}`,
        caller: "ইয়াসিন স্যার",
        contactName,
        phoneNumber,
        status: "connected",
        startedAt: new Date().toISOString(),
        method: "web-bridge",
        message: `নম্বর প্রস্তুত: ${contactName} (${phoneNumber})। সরাসরি কল দিতে ব্যাকএন্ড ও মোবাইল ADB সংযুক্ত করুন।`
      }
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, message: error?.message || "Call initiation failed" }, { status: 500 });
  }
}
