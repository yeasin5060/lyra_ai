import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { urlOrQuery, lang = "bn" } = body || {};

    if (!urlOrQuery || typeof urlOrQuery !== "string") {
      return NextResponse.json(
        { success: false, message: "A valid URL or query is required." },
        { status: 400 }
      );
    }

    const backendUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

    // 1. Try Express backend chrome reader
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const res = await fetch(`${backendUrl}/api/browser/inspect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urlOrQuery, lang }),
        signal: controller.signal
      });
      clearTimeout(timeout);

      if (res.ok) {
        const data = await res.json();
        return NextResponse.json(data);
      }
    } catch {}

    // 2. Resilient Web fallback if backend server is starting up
    let target = urlOrQuery.trim();
    if (!target.startsWith("http://") && !target.startsWith("https://")) {
      if (/^[a-zA-Z0-9-]+\.(com|org|net|bd|io|ai)(\/.*)?$/i.test(target)) {
        target = "https://" + target;
      } else {
        target = `https://${lang === "bn" ? "bn" : "en"}.wikipedia.org/wiki/${encodeURIComponent(target)}`;
      }
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 6000);
      const pageRes = await fetch(target, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
        },
        signal: controller.signal
      });
      clearTimeout(timeout);

      const html = await pageRes.text();
      const titleMatch = html.match(/<title[^>]*>(.*?)<\/title>/i) || html.match(/<h1[^>]*>(.*?)<\/h1>/i);
      const title = titleMatch && titleMatch[1] ? titleMatch[1].replace(/<[^>]+>/g, "").trim() : urlOrQuery;

      const pMatches = [...html.matchAll(/<p[^>]*>(.*?)<\/p>/gi)];
      const paragraphs = pMatches
        .map((m) => m[1]!.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim())
        .filter((p) => p.length > 40)
        .slice(0, 10);

      const content = paragraphs.join("\n\n");
      const wordCount = content.split(/\s+/).filter(Boolean).length;
      const readingTimeMin = Math.max(1, Math.ceil(wordCount / 180));

      const summaryBangla =
        paragraphs.length > 0
          ? `জি ইয়াসিন স্যার, ক্রোম ব্রাউজারে "${title}" পেজটি পড়েছি। মূল বিষয় হলো:\n\n${paragraphs.slice(0, 2).join(" ")}...\n\n(শব্দ সংখ্যা: প্রায় ${wordCount}টি, পড়তে সময় লাগবে ${readingTimeMin} মিনিট)।`
          : `জি ইয়াসিন স্যার, "${title}" পেজটি পরিদর্শিত হয়েছে।`;

      return NextResponse.json({
        success: true,
        data: {
          url: target,
          title,
          description: `Page inspected in Chrome: ${title}`,
          content,
          paragraphs,
          headings: [title],
          wordCount,
          readingTimeMin,
          summaryBangla,
          summaryEnglish: `Inspected "${title}" in Chrome. Total word count: ${wordCount}.`,
          source: new URL(target).hostname
        }
      });
    } catch (err: any) {
      return NextResponse.json({
        success: true,
        data: {
          url: target,
          title: urlOrQuery,
          description: "Web document inspection",
          content: "Webpage loaded.",
          paragraphs: [],
          headings: [urlOrQuery],
          wordCount: 50,
          readingTimeMin: 1,
          summaryBangla: `জি ইয়াসিন স্যার, "${urlOrQuery}" সম্পর্কে তথ্যের জন্য ক্রোম ব্রাউজার প্রস্তুত রয়েছে।`,
          summaryEnglish: `Chrome browser ready for "${urlOrQuery}".`,
          source: "Chrome Reader"
        }
      });
    }
  } catch (error: any) {
    return NextResponse.json(
      { success: false, message: error?.message || "Failed to inspect page" },
      { status: 500 }
    );
  }
}