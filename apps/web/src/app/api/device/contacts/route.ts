import { NextRequest, NextResponse } from "next/server";
import { getLocalDbContacts, saveLocalDbContact } from "@/lib/ai/server-ai-config";

const FALLBACK_CONTACTS = [
  {
    id: "cnt-1",
    name: "Bhabi",
    nameBangla: "ভাবি",
    phone: "+8801700000000",
    relationship: "Family",
    avatarLetter: "ভা",
    color: "#10B981",
    isFavorite: true
  },
  {
    id: "cnt-2",
    name: "Tanvir Ahmed",
    nameBangla: "তানভীর আহমেদ",
    phone: "+8801812345678",
    relationship: "Colleague / Lead Dev",
    avatarLetter: "তা",
    color: "#3B82F6",
    isFavorite: true
  },
  {
    id: "cnt-3",
    name: "Mom",
    nameBangla: "মা",
    phone: "+8801711223344",
    relationship: "Family",
    avatarLetter: "মা",
    color: "#EC4899",
    isFavorite: true
  },
  {
    id: "cnt-4",
    name: "Father",
    nameBangla: "বাবা",
    phone: "+8801711998877",
    relationship: "Family",
    avatarLetter: "বা",
    color: "#8B5CF6",
    isFavorite: true
  },
  {
    id: "cnt-5",
    name: "Nafisa Rahman",
    nameBangla: "নাফিসা রহমান",
    phone: "+8801912345678",
    relationship: "Project Manager",
    avatarLetter: "না",
    color: "#F59E0B",
    isFavorite: false
  },
  {
    id: "cnt-6",
    name: "Choto Bhai",
    nameBangla: "ছোট ভাই",
    phone: "+8801755667788",
    relationship: "Family",
    avatarLetter: "ছো",
    color: "#06B6D4",
    isFavorite: true
  },
  {
    id: "cnt-7",
    name: "Office Support",
    nameBangla: "অফিস",
    phone: "+8801800112233",
    relationship: "Work",
    avatarLetter: "অ",
    color: "#6366F1",
    isFavorite: false
  }
];

export async function GET() {
  const backendUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    const res = await fetch(`${backendUrl}/api/device/contacts`, { signal: controller.signal });
    clearTimeout(timeout);
    if (res.ok) {
      const data = await res.json();
      return NextResponse.json(data);
    }
  } catch {}

  const realContacts = getLocalDbContacts();
  return NextResponse.json({
    success: true,
    data: realContacts.length > 0 ? realContacts : FALLBACK_CONTACTS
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
      relationship: body?.relationship ? String(body.relationship) : "Contact",
      isFavorite: Boolean(body?.isFavorite)
    });
    return NextResponse.json({ success: true, data: saved });
  } catch (err: any) {
    return NextResponse.json({ success: false, message: err?.message || "Failed" }, { status: 500 });
  }
}
