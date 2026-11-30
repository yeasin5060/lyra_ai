import type { Request, Response } from "express";
import { chromeReaderService } from "./chrome-reader.service.js";

export class BrowserController {
  public async inspectPage(req: Request, res: Response): Promise<void> {
    const { urlOrQuery, lang } = req.body as { urlOrQuery?: string; lang?: "bn" | "en" };
    if (!urlOrQuery || typeof urlOrQuery !== "string") {
      res.status(400).json({ success: false, message: "A URL or search query is required." });
      return;
    }

    try {
      const result = await chromeReaderService.inspectUrlOrQuery(urlOrQuery, lang || "bn");
      res.json({
        success: true,
        data: result
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        message: `Chrome reader error: ${err?.message || "Unknown error"}`
      });
    }
  }
}

export const browserController = new BrowserController();