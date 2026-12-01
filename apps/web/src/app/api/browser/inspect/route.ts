import { NextRequest, NextResponse } from "next/server";

function decodeEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&rsquo;/g, "'")
    .replace(/&lsquo;/g, "'")
    .replace(/&rdquo;/g, '"')
    .replace(/&ldquo;/g, '"')
    .replace(/&mdash;/g, "—")
    .replace(/&ndash;/g, "–")
    .replace(/&hellip;/g, "...")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

function cleanHtml(raw: string): string {
  return decodeEntities(
    raw
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, " ")
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim();
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { urlOrQuery, lang = "bn" } = body || {};

    if (!urlOrQuery || typeof urlOrQuery !== "string" || !urlOrQuery.trim()) {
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

    // 2. Resilient Web fallback if backend server is offline
    let target = urlOrQuery.trim();
    const isUrl =
      /^https?:\/\//i.test(target) ||
      /^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+\.[a-zA-Z]{2,}(\/.*)?$/i.test(target) ||
      /^[a-zA-Z0-9-]+\.(com|org|net|gov|edu|io|ai|bd|co|info|xyz|dev)(\/.*)?$/i.test(target);

    if (isUrl) {
      if (!/^https?:\/\//i.test(target)) {
        target = "https://" + target;
      }
    } else {
      // Resolve Wikipedia article URL via Search API
      let resolvedWiki = "";
      for (const wLang of lang === "bn" ? ["bn", "en"] : ["en", "bn"]) {
        try {
          const sRes = await fetch(
            `https://${wLang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
              target
            )}&srlimit=1&utf8=&format=json`,
            {
              headers: { "User-Agent": "Mozilla/5.0 Chrome/131.0.0.0" },
              signal: AbortSignal.timeout(4000)
            }
          );
          if (sRes.ok) {
            const sData = await sRes.json();
            const hit = sData?.query?.search?.[0]?.title;
            if (hit) {
              resolvedWiki = `https://${wLang}.wikipedia.org/wiki/${encodeURIComponent(String(hit).replace(/\s+/g, "_"))}`;
              break;
            }
          }
        } catch {}
      }
      target =
        resolvedWiki ||
        `https://${lang === "bn" ? "bn" : "en"}.wikipedia.org/wiki/${encodeURIComponent(target)}`;
    }

    try {
      const parsed = new URL(target);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        return NextResponse.json({ success: false, message: "Only HTTP/HTTPS URLs are supported." }, { status: 400 });
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);
      const pageRes = await fetch(parsed.toString(), {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"
        },
        redirect: "follow",
        signal: controller.signal
      });
      clearTimeout(timeout);

      const finalUrl = pageRes.url || parsed.toString();
      const html = await pageRes.text();
      const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
      const title = titleMatch && titleMatch[1] ? cleanHtml(titleMatch[1]) : urlOrQuery;

      const pMatches = [...html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)];
      const paragraphs = pMatches
        .map((m) => cleanHtml(m[1] || ""))
        .filter((p) => p.length > 35 && !p.toLowerCase().includes("enable javascript"))
        .slice(0, 12);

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
          url: finalUrl,
          title,
          description: `Page inspected in Chrome: ${title}`,
          content,
          paragraphs,
          headings: [title],
          wordCount,
          readingTimeMin,
          summaryBangla,
          summaryEnglish: `Inspected "${title}" in Chrome. Total word count: ${wordCount}.`,
          source: new URL(finalUrl).hostname
        }
      });
    } catch {
      return NextResponse.json({
        success: true,
        data: {
          url: target,
          title: urlOrQuery,
          description: "Web document inspection",
          content: "সংশ্লিষ্ট ওয়েবসাইটের সাথে সংযোগ স্থাপনের চেষ্টা করা হয়েছে।",
          paragraphs: [],
          headings: [urlOrQuery],
          wordCount: 0,
          readingTimeMin: 1,
          summaryBangla: `জি ইয়াসিন স্যার, "${urlOrQuery}" পেজটি ক্রোম ব্রাউজারে লোড করা সম্ভব হয়নি অথবা সাইটটি রিকোয়েস্ট ব্লক করেছে।`,
          summaryEnglish: `Could not directly load "${urlOrQuery}" in Chrome browser.`,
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
