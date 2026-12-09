import { NextResponse } from "next/server";

const DEFAULT_ACCOUNTS = [
  {
    id: "messenger",
    platform: "messenger",
    name: "Facebook Messenger",
    displayName: "Yeasin Munshi",
    username: "yeasin.munshi.980",
    profileUrl: "https://www.messenger.com/",
    messengerUrl: "https://m.me/yeasin.munshi.980",
    status: "connected",
    unreadCount: 0,
    accentColor: "#0084FF"
  },
  {
    id: "facebook",
    platform: "facebook",
    name: "Facebook Profile",
    displayName: "Yeasin Munshi",
    username: "yeasin.munshi.980",
    profileUrl: "https://www.facebook.com/yeasin.munshi.980/",
    status: "connected",
    unreadCount: 0,
    accentColor: "#1877F2"
  },
  {
    id: "whatsapp",
    platform: "whatsapp",
    name: "WhatsApp",
    displayName: "Yeasin Munshi",
    username: "Connected via Mobile / Cloud Bridge",
    profileUrl: "https://web.whatsapp.com/",
    status: "active",
    unreadCount: 0,
    accentColor: "#25D366"
  },
  {
    id: "linkedin",
    platform: "linkedin",
    name: "LinkedIn",
    displayName: "Yeasin Munshi",
    username: "yeasin-munshi-aa7467288",
    profileUrl: "https://www.linkedin.com/in/yeasin-munshi-aa7467288/",
    status: "connected",
    unreadCount: 0,
    accentColor: "#0A66C2"
  }
];

export async function GET() {
  const backendUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
  try {
    const res = await fetch(`${backendUrl}/api/integrations/accounts`, {
      cache: "no-store",
      signal: AbortSignal.timeout(4000)
    });
    if (res.ok) {
      const data = await res.json();
      return NextResponse.json(data);
    }
  } catch {}

  return NextResponse.json({
    success: true,
    data: DEFAULT_ACCOUNTS
  });
}
