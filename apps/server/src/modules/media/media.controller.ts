import type { Request, Response } from "express";
import { mediaPlatformService } from "./media.service.js";
import { deviceService } from "../device/device.service.js";
import { clampText } from "../../security/security-guard.service.js";

export class MediaController {
  public async getAllPlatforms(_req: Request, res: Response): Promise<void> {
    const data = await mediaPlatformService.getAllPlatformsAsync();
    res.json({
      success: true,
      data
    });
  }

  public getPlatform(req: Request, res: Response): void {
    const rawId = req.params.id;
    const id = Array.isArray(rawId) ? rawId[0] : rawId;
    if (!id || typeof id !== "string") {
      res.status(400).json({ success: false, message: "Platform ID is required" });
      return;
    }

    const platform = mediaPlatformService.getPlatformById(id);
    if (!platform) {
      res.status(404).json({ success: false, message: "Platform not found" });
      return;
    }

    res.json({ success: true, data: platform });
  }

  public async getMessages(req: Request, res: Response): Promise<void> {
    const { platform } = req.query as { platform?: string };
    const messages = await mediaPlatformService.getAllInboundMessagesAsync(platform);
    res.json({
      success: true,
      data: messages
    });
  }

  public async ingestMessage(req: Request, res: Response): Promise<void> {
    const { platform = "messenger", platformName, senderName, senderRole, messageText, priority } = req.body as {
      platform?: string;
      platformName?: string;
      senderName?: string;
      senderRole?: string;
      messageText?: string;
      priority?: "high" | "normal";
    };

    if (!senderName || typeof senderName !== "string" || !messageText || typeof messageText !== "string") {
      res.status(400).json({
        success: false,
        message: "senderName and messageText are required"
      });
      return;
    }

    const saved = await mediaPlatformService.ingestInboundMessage({
      platform: clampText(platform, 30),
      platformName: typeof platformName === "string" ? clampText(platformName, 40) : undefined,
      senderName: clampText(senderName, 100),
      senderRole: typeof senderRole === "string" ? clampText(senderRole, 60) : undefined,
      messageText: clampText(messageText, 1000),
      priority: priority === "high" ? "high" : "normal"
    });

    res.json({ success: true, data: saved });
  }

  public async syncDeviceMessages(_req: Request, res: Response): Promise<void> {
    const result = await deviceService.syncNotificationsFromAdb();
    res.json(result);
  }

  /**
   * Meta Graph Webhook verification (Messenger / WhatsApp Cloud API).
   */
  public verifyWebhook(req: Request, res: Response): void {
    const mode = req.query["hub.mode"];
    const token = req.query["hub.verify_token"];
    const challenge = req.query["hub.challenge"];
    const expectedToken = process.env.META_VERIFY_TOKEN || "lyra_meta_verify_token";

    if (mode === "subscribe" && token === expectedToken && typeof challenge === "string") {
      res.status(200).send(challenge);
      return;
    }
    res.status(403).send("Forbidden");
  }

  /**
   * Receives real incoming Messenger or WhatsApp messages from Meta Webhooks and stores them in MongoDB.
   */
  public async receiveWebhook(req: Request, res: Response): Promise<void> {
    try {
      const body = req.body as any;
      const entries = Array.isArray(body?.entry) ? body.entry : [];
      for (const entry of entries) {
        // Facebook Messenger format
        if (Array.isArray(entry.messaging)) {
          for (const ev of entry.messaging) {
            const text = ev?.message?.text;
            const senderId = ev?.sender?.id;
            if (text && senderId) {
              await mediaPlatformService.ingestInboundMessage({
                platform: "messenger",
                platformName: "Messenger",
                senderName: `Messenger User (${senderId})`,
                messageText: String(text),
                priority: "high"
              });
            }
          }
        }
        // WhatsApp Cloud API format
        if (Array.isArray(entry.changes)) {
          for (const ch of entry.changes) {
            const messages = Array.isArray(ch?.value?.messages) ? ch.value.messages : [];
            const contacts = Array.isArray(ch?.value?.contacts) ? ch.value.contacts : [];
            for (const msg of messages) {
              const text = msg?.text?.body;
              const from = msg?.from;
              const contactProfile = contacts.find((c: any) => c.wa_id === from);
              const senderName = contactProfile?.profile?.name || from || "WhatsApp Contact";
              if (text) {
                await mediaPlatformService.ingestInboundMessage({
                  platform: "whatsapp",
                  platformName: "WhatsApp",
                  senderName: String(senderName),
                  messageText: String(text),
                  priority: "high"
                });
              }
            }
          }
        }
      }
      res.status(200).send("EVENT_RECEIVED");
    } catch {
      res.status(500).send("Webhook Error");
    }
  }

  public getEvents(_req: Request, res: Response): void {
    const events = mediaPlatformService.getLiveEvents();
    res.json({
      success: true,
      data: events
    });
  }

  public async getStats(_req: Request, res: Response): Promise<void> {
    const stats = await mediaPlatformService.getDashboardStatsAsync();
    res.json({
      success: true,
      data: stats
    });
  }
}

export const mediaController = new MediaController();
