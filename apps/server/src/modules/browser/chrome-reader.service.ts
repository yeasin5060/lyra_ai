import { assertSafePublicUrl } from "../../security/security-guard.service.js";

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
   * Decodes named and numeric HTML entities safely.
   */
  private decodeHtmlEntities(text: string): string {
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

  /**
   * Cleans raw HTML text by removing scripts, styles, tags, and extra whitespace.
   */
  private cleanHtml(rawHtml: string): string {
    const stripped = rawHtml
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, " ")
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, " ")
      .replace(/<noscript\b[^<]*(?:(?!<\/noscript>)<[^<]*)*<\/noscript>/gi, " ")
      .replace(/<nav\b[^<]*(?:(?!<\/nav>)<[^<]*)*<\/nav>/gi, " ")
      .replace(/<footer\b[^<]*(?:(?!<\/footer>)<[^<]*)*<\/footer>/gi, " ")
      .replace(/<header\b[^<]*(?:(?!<\/header>)<[^<]*)*<\/header>/gi, " ")
      .replace(/<aside\b[^<]*(?:(?!<\/aside>)<[^<]*)*<\/aside>/gi, " ")
      .replace(/<svg\b[^<]*(?:(?!<\/svg>)<[^<]*)*<\/svg>/gi, " ")
      .replace(/<!--[\s\S]*?-->/g, " ")
      .replace(/<[^>]+>/g, " ");

    return this.decodeHtmlEntities(stripped).replace(/\s+/g, " ").trim();
  }

  /**
   * Extracts a meta tag attribute regardless of attribute ordering.
   */
  private extractMetaContent(html: string, key: string): string {
    const pattern1 = new RegExp(
      `<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']+)["']`,
      "i"
    );
    const pattern2 = new RegExp(
      `<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${key}["']`,
      "i"
    );
    const match = html.match(pattern1) || html.match(pattern2);
    return match && match[1] ? this.cleanHtml(match[1]) : "";
  }

  /**
   * Determines if input is a URL/domain rather than a free-form search query.
   */
  private isLikelyUrl(input: string): boolean {
    const trimmed = input.trim();
    if (/^https?:\/\//i.test(trimmed)) return true;
    if (/^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+\.[a-zA-Z]{2,}(\/.*)?$/i.test(trimmed)) return true;
    if (/^[a-zA-Z0-9-]+\.(com|org|net|gov|edu|io|ai|bd|co|info|xyz|dev)(\/.*)?$/i.test(trimmed)) return true;
    return false;
  }

  /**
   * Normalizes input into a safe HTTP/HTTPS URL.
   */
  private normalizeUrl(input: string): string {
    let url = input.trim();
    if (!/^https?:\/\//i.test(url)) {
      url = "https://" + url;
    }
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("Only HTTP/HTTPS URLs are supported.");
    }
    return parsed.toString();
  }

  /**
   * Resolves a search query to a real readable article URL via Wikipedia Search API,
   * or falls back to Google News RSS headlines.
   */
  private async resolveSearchTarget(
    query: string,
    lang: "bn" | "en"
  ): Promise<{ url: string; rssItems?: Array<{ title: string; snippet: string }> }> {
    const wikiLangs = lang === "bn" ? ["bn", "en"] : ["en", "bn"];

    for (const wLang of wikiLangs) {
      try {
        const searchApi = `https://${wLang}.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
          query
        )}&srlimit=1&utf8=&format=json`;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 4500);
        const res = await fetch(searchApi, {
          headers: { "User-Agent": this.CHROME_USER_AGENT },
          signal: controller.signal
        });
        clearTimeout(timeout);

        if (res.ok) {
          const data = (await res.json()) as any;
          const firstHit = data?.query?.search?.[0];
          if (firstHit?.title) {
            return {
              url: `https://${wLang}.wikipedia.org/wiki/${encodeURIComponent(
                String(firstHit.title).replace(/\s+/g, "_")
              )}`
            };
          }
        }
      } catch { }
    }

    // Fallback: Google News BD RSS (extract direct headlines & snippets since news.google.com links require JS redirect)
    try {
      const newsUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=${lang === "bn" ? "bn" : "en-US"
        }&gl=BD&ceid=BD:${lang === "bn" ? "bn" : "en"}`;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const searchRes = await fetch(newsUrl, {
        headers: { "User-Agent": this.CHROME_USER_AGENT },
        signal: controller.signal
      });
      clearTimeout(timeout);

      if (searchRes.ok) {
        const xml = await searchRes.text();
        const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 6);
        const rssItems = items
          .map((m) => {
            const block = m[1] || "";
            const titleRaw = block.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/)?.[1] || "";
            const descRaw = block.match(/<description>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/description>/)?.[1] || "";
            return {
              title: this.cleanHtml(titleRaw),
              snippet: this.cleanHtml(descRaw)
            };
          })
          .filter((item) => item.title.length > 5);

        if (rssItems.length > 0) {
          return {
            url: `https://news.google.com/search?q=${encodeURIComponent(query)}`,
            rssItems
          };
        }
      }
    } catch { }

    return {
      url: `https://${lang === "bn" ? "bn" : "en"}.wikipedia.org/wiki/${encodeURIComponent(query)}`
    };
  }

  /**
   * Inspects and extracts the full content of a web page using Chrome emulation.
   */
  public async inspectUrlOrQuery(input: string, lang: "bn" | "en" = "bn"): Promise<ChromeInspectionResult> {
    const rawInput = input.trim();
    if (!rawInput) {
      throw new Error("URL or search query cannot be empty.");
    }

    let targetUrl = "";

    if (this.isLikelyUrl(rawInput)) {
      targetUrl = this.normalizeUrl(rawInput);
    } else {
      const resolved = await this.resolveSearchTarget(rawInput, lang);
      targetUrl = resolved.url;

      if (resolved.rssItems && resolved.rssItems.length > 0) {
        const paragraphs = resolved.rssItems.map((item) =>
          item.snippet && item.snippet !== item.title ? `${item.title} — ${item.snippet}` : item.title
        );
        const content = paragraphs.join("\n\n");
        const wordCount = content.split(/\s+/).filter(Boolean).length;
        const readingTimeMin = Math.max(1, Math.ceil(wordCount / 180));
        const excerpt = paragraphs.slice(0, 3).join("। ").slice(0, 450);

        return {
          url: targetUrl,
          title: `সার্চ ফলাফল: ${rawInput}`,
          description: `Live Google News / Web search results for "${rawInput}"`,
          content,
          paragraphs,
          headings: resolved.rssItems.map((i) => i.title).slice(0, 5),
          wordCount,
          readingTimeMin,
          summaryBangla: `জি ইয়াসিন স্যার, "${rawInput}" সম্পর্কে ক্রোম ব্রাউজার দিয়ে অনুসন্ধান করে পেয়েছি:\n\n${excerpt}।`,
          summaryEnglish: `Sir, Chrome browser search results for "${rawInput}":\n\n${excerpt}`,
          source: "news.google.com"
        };
      }
    }

    try {
      const safeTargetUrl = await assertSafePublicUrl(targetUrl);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);

      const response = await fetch(safeTargetUrl, {
        headers: {
          "User-Agent": this.CHROME_USER_AGENT,
          Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
          "Accept-Language": lang === "bn" ? "bn,en-US;q=0.9,en;q=0.8" : "en-US,en;q=0.9,bn;q=0.8"
        },
        redirect: "follow",
        signal: controller.signal
      });
      clearTimeout(timeout);

      const finalUrl = await assertSafePublicUrl(response.url || safeTargetUrl);
      const rawHtml = await response.text();
      const html = rawHtml.slice(0, 1_500_000);

      const ogTitle = this.extractMetaContent(html, "og:title");
      const titleTagMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
      const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
      const title =
        ogTitle ||
        (titleTagMatch && titleTagMatch[1] ? this.cleanHtml(titleTagMatch[1]) : "") ||
        (h1Match && h1Match[1] ? this.cleanHtml(h1Match[1]) : "") ||
        "Web Page Document";

      const description =
        this.extractMetaContent(html, "description") || this.extractMetaContent(html, "og:description");

      const headingMatches = [...html.matchAll(/<h[1-3][^>]*>([\s\S]*?)<\/h[1-3]>/gi)];
      const headings = headingMatches
        .map((m) => this.cleanHtml(m[1] || ""))
        .filter((h) => h.length > 4 && h.length < 160)
        .slice(0, 8);

      const pMatches = [...html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)];
      const rawParagraphs = pMatches
        .map((m) => this.cleanHtml(m[1] || ""))
        .filter(
          (p) =>
            p.length > 35 &&
            !p.toLowerCase().includes("enable javascript") &&
            !p.toLowerCase().includes("accept cookies")
        );

      const paragraphs = rawParagraphs.slice(0, 15);
      const fullContent = paragraphs.join("\n\n") || description || title;
      const wordCount = fullContent.split(/\s+/).filter(Boolean).length;
      const readingTimeMin = Math.max(1, Math.ceil(wordCount / 180));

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
        url: finalUrl,
        title,
        description,
        content: fullContent,
        paragraphs,
        headings,
        wordCount,
        readingTimeMin,
        summaryBangla,
        summaryEnglish,
        source: new URL(finalUrl).hostname
      };
    } catch (err: any) {
      return {
        url: targetUrl || input,
        title: input,
        description: `Browser inspection attempted for "${input}".`,
        content: `Could not directly stream web document: ${err?.message}`,
        paragraphs: [],
        headings: [],
        wordCount: 0,
        readingTimeMin: 1,
        summaryBangla: `জি ইয়াসিন স্যার, "${input}" পেজটি ক্রোম ব্রাউজারে লোড করার চেষ্টা করা হয়েছে। তবে ওয়েবসাইটের সংযোগে কিছুটা বিলম্ব হয়েছে বা সাইটটি ব্রাউজার রিকোয়েস্ট ব্লক করেছে।`,
        summaryEnglish: `Sir, attempted to load "${input}" in Chrome browser, but the site did not respond in time.`,
        source: "Chrome Reader"
      };
    }
  }
}

export const chromeReaderService = new ChromeReaderService();
