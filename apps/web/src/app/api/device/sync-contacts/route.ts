import { NextResponse } from "next/server";

export async function POST() {
  const backendUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
  try {
    const res = await fetch(`${backendUrl}/api/device/sync-contacts`, {
      method: "POST",
      signal: AbortSignal.timeout(9000)
    });
    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch {
    return NextResponse.json(
      {
        success: false,
        importedCount: 0,
        message: "ব্যাকএন্ড সার্ভার (port 5000) চালু নেই। সার্ভার চালু করে মোবাইল কন্টাক্ট সিঙ্ক করুন।"
      },
      { status: 503 }
    );
  }
}
