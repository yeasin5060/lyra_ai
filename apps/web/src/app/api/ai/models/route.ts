import { NextRequest, NextResponse } from "next/server";
import { getActiveWebModel, setActiveWebModel } from "@/lib/ai/server-ai-config";

export async function GET() {
  return NextResponse.json({
    success: true,
    data: {
      activeModel: getActiveWebModel(),
      models: [
        {
          id: "gemini-3.5-flash-lite",
          name: "Google Gemini 3.5 Flash Lite",
          provider: "google",
          description: "Superfast multimodal Bengali reasoning & Gemini Studio Voice",
          latency: "0.4s",
          badge: "RECOMMENDED"
        },
        {
          id: "claude-sonnet-4-6",
          name: "Anthropic Claude Sonnet 4.6",
          provider: "anthropic",
          description: "Nuanced cognitive intelligence and sophisticated conversation",
          latency: "1.1s",
          badge: "DEEP THINKING"
        },
        {
          id: "gemini-3.1-pro-preview",
          name: "Google Gemini 3.1 Pro",
          provider: "google",
          description: "Long-context reasoning and extensive world knowledge",
          latency: "1.4s",
          badge: "RESEARCH"
        }
      ]
    }
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const model = body?.model;
    if (model && typeof model === "string") {
      const updated = setActiveWebModel(model);

      // Also notify backend server if reachable
      try {
        const backendUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
        await fetch(`${backendUrl}/api/ai/model`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ model: updated }),
          signal: AbortSignal.timeout(3500)
        }).catch(() => {});
      } catch {}

      return NextResponse.json({
        success: true,
        data: { activeModel: updated }
      });
    }

    return NextResponse.json(
      { success: false, message: "Valid model ID is required" },
      { status: 400 }
    );
  } catch (error) {
    return NextResponse.json(
      { success: false, message: "Failed to update model" },
      { status: 500 }
    );
  }
}
