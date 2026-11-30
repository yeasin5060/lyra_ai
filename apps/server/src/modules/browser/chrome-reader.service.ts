export interface ChromeInspectionResult {
  url: string;
  title: string;
  description: string;
  content: string;
  paragraphs: string[];
  headings: string[];
  wordCount: number;
  readingTimeMin: number;
  summaryBangla: string;
  summaryEnglish: string;
  source: string;
}

export class ChromeReaderService {
  private readonly CHROME_USER_AGENT =
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

  /**
   * Cleans raw HTML text by removing tags, scripts, styles, and extra whitespace.
   */
  private cleanHtml(rawHtml: string): string {
    return rawHtml
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, " ")
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, " ")
      .replace(/<noscript\b[^<]*(?:(?!<\/noscript>)<[^<]*)*<\/noscript>/gi, " ")
      .replace(/<nav\b[^<]*(?:(?!<\/nav>)<[^<]*)*<\/nav>/gi, " ")
      .replace(/<footer\b[^<]*(?:(?!<\/footer>)<[^<]*)*<\/footer>/gi, " ")
      .replace(/<header\b[^<]*(?:(?!<\/header>)<[^<]*)*<\/header>/gi, " ")
      .replace(/<aside\b[^<]*(?:(?!<\/aside>)<[^<]*)*<\/aside>/gi, " ")
      .replace(/<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/\s+/g, " ")
      .trim();
  }

  /**
   * Determines if input is a URL or a search query.
   */
  private isLikelyUrl(input: string): boolean {
    const trimmed = input.trim();
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return true;
    if (/^[a-zA-Z0-9-]+\.(com|org|net|gov|edu|io|ai|bd|co|info|xyz)(\/.*)?$/i.test(trimmed)) return true;
    return false;
  }

  /**
   * Normalizes input into a full valid HTTP/HTTPS URL.
   */
  private normalizeUrl(input: string): string {
    let url = input.trim();
    if (!url.startsWith("http://") && !url.startsWith("https://")) {
      url = "https://" + url;
    }
    return url;
  }

  /**
   * Inspects and extracts the full content of a web page using Chrome emulation.
   * If a search query is passed instead of a URL, it queries Google News/Wikipedia first.
   */
  public async inspectUrlOrQuery(input: string, lang: "bn" | "en" = "bn"): Promise<ChromeInspectionResult> {
    const rawInput = input.trim();
    let targetUrl = "";
    let isSearchFallback = false;

    if (this.isLikelyUrl(rawInput)) {
      targetUrl = this.normalizeUrl(rawInput);
    } else {
      isSearchFallback = true;
      // Search via Google News BD RSS or Wikipedia
      const searchUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(rawInput)}&hl=${lang === "bn" ? "bn" : "en-US"}&gl=BD&ceid=BD:${lang === "bn" ? "bn" : "en"}`;
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 5000);
        const searchRes = await fetch(searchUrl, {
          headers: { "User-Agent": this.CHROME_USER_AGENT },
          signal: controller.signal
        });
        clearTimeout(timeout);

        if (searchRes.ok) {
          const xml = await searchRes.text();
          const linkMatch = xml.match(/<item>[\s\S]*?<link>(.*?)<\/link>/);
          if (linkMatch && linkMatch[1]) {
            targetUrl = linkMatch[1].trim();
          }
        }
      } catch {}

      if (!targetUrl) {
        targetUrl = `https://${lang === "bn" ? "bn" : "en"}.wikipedia.org/wiki/${encodeURIComponent(rawInput)}`;
      }
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);

      const response = await fetch(targetUrl, {
        headers: {
          "User-Agent": this.CHROME_USER_AGENT,
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
          "Accept-Language": lang === "bn" ? "bn,en-US;q=0.9,en;q=0.8" : "en-US,en;q=0.9,bn;q=0.8"
        },
        signal: controller.signal
      });
      clearTimeout(timeout);

      const html = await response.text();

      // Extract Title
      const titleMatch =
        html.match(/<meta\s+property=["']og:title["']\s+content=["'](.*?)["']/i) ||
        html.match(/<title[^>]*>(.*?)<\/title>/i) ||
        html.match(/<h1[^>]*>(.*?)<\/h1>/i);
      const title = titleMatch && titleMatch[1] ? this.cleanHtml(titleMatch[1]) : "Web Page Document";

      // Extract Meta Description
      const descMatch =
        html.match(/<meta\s+name=["']description["']\s+content=["'](.*?)["']/i) ||
        html.match(/<meta\s+property=["']og:description["']\s+content=["'](.*?)["']/i);
      const description = descMatch && descMatch[1] ? this.cleanHtml(descMatch[1]) : "";

      // Extract Headings (H1, H2, H3)
      const headingMatches = [...html.matchAll(/<h[1-3][^>]*>(.*?)<\/h[1-3]>/gi)];
      const headings = headingMatches
        .map((m) => this.cleanHtml(m[1] || ""))
        .filter((h) => h.length > 5 && h.length < 150)
        .slice(0, 8);

      // Extract Main Paragraphs
      const pMatches = [...html.matchAll(/<p[^>]*>(.*?)<\/p>/gi)];
      const rawParagraphs = pMatches
        .map((m) => this.cleanHtml(m[1] || ""))
        .filter((p) => p.length > 40 && !p.includes("cookie") && !p.includes("javascript"));

      const paragraphs = rawParagraphs.slice(0, 15);
      const fullContent = paragraphs.join("\n\n") || description || title;
      const wordCount = fullContent.split(/\s+/).filter(Boolean).length;
      const readingTimeMin = Math.max(1, Math.ceil(wordCount / 180));

      // Synthesize Spoken Bengali Summary
      const summaryExcerpt = paragraphs.slice(0, 3).join(" ").slice(0, 450);
      const summaryBangla =
        paragraphs.length > 0
          ? `জি ইয়াসিন স্যার, ক্রোম ব্রাউজার দিয়ে "${title}" পেজটি পড়েছি। মূল বিষয়বস্তু হলো:\n\n${summaryExcerpt}...\n\n(সম্পূর্ণ আর্টিকেলে প্রায় ${wordCount}টি শব্দ রয়েছে এবং পড়তে আনুমানিক ${readingTimeMin} মিনিট সময় লাগবে)।`
          : `জি ইয়াসিন স্যার, ক্রোম ব্রাউজারে "${title}" পরিদর্শন করা হয়েছে। বর্ণনা: ${description || "তথ্য সফলভাবে লোড হয়েছে।"}`;

      const summaryEnglish =
        paragraphs.length > 0
          ? `Sir, I inspected "${title}" in the Chrome browser. Here is the synopsis:\n\n${summaryExcerpt}...\n\n(Total word count: ~${wordCount} words, read time: ~${readingTimeMin} min).`
          : `Sir, inspected "${title}" in Chrome. Overview: ${description || "Page loaded successfully."}`;

      return {
        url: targetUrl,
        title,
        description,
        content: fullContent,
        paragraphs,
        headings,
        wordCount,
        readingTimeMin,
        summaryBangla,
        summaryEnglish,
        source: new URL(targetUrl).hostname
      };
    } catch (err: any) {
      // Graceful fallback for offline / blocked sites
      return {
        url: targetUrl || input,
        title: input,
        description: `Browser inspection attempted for "${input}".`,
        content: `Could not directly stream web document: ${err?.message}`,
        paragraphs: [],
        headings: [],
        wordCount: 0,
        readingTimeMin: 1,
        summaryBangla: `জি ইয়াসিন স্যার, "${input}" পেজটি ক্রোম ব্রাউজারে লোড করার চেষ্টা করা হয়েছে। তবে ওয়েবসাইটের সংযোগে কিছুটা বিলম্ব হয়েছে।`,
        summaryEnglish: `Sir, attempted to load "${input}" in Chrome browser, but the site took too long to respond.`,
        source: "Chrome Reader"
      };
    }
  }
}

export const chromeReaderService = new ChromeReaderService();