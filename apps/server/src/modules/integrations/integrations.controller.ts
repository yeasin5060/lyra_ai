import type { Request, Response } from "express";
import { integrationsService } from "./integrations.service.js";
import { clampText } from "../../security/security-guard.service.js";

export class IntegrationsController {
  public async getProfile(_req: Request, res: Response): Promise<void> {
    const profile = integrationsService.getUserProfile();
    const accounts = await integrationsService.getAllAccountsAsync();
    res.json({
      success: true,
      data: {
        profile,
        accounts
      }
    });
  }

  public async getAccounts(_req: Request, res: Response): Promise<void> {
    const accounts = await integrationsService.getAllAccountsAsync();
    res.json({ success: true, data: accounts });
  }

  public async updateAccount(req: Request, res: Response): Promise<void> {
    const rawId = req.params.id;
    const platformId = Array.isArray(rawId) ? rawId[0] : rawId;
    if (!platformId) {
      res.status(400).json({ success: false, message: "Platform ID is required" });
      return;
    }

    const { token, username, profileUrl, messengerUrl, status } = req.body as {
      token?: string;
      username?: string;
      profileUrl?: string;
      messengerUrl?: string;
      status?: string;
    };

    const safeProfileUrl =
      typeof profileUrl === "string" && /^https?:\/\//i.test(profileUrl.trim())
        ? profileUrl.trim().slice(0, 400)
        : undefined;
    const safeMessengerUrl =
      typeof messengerUrl === "string" && /^https?:\/\//i.test(messengerUrl.trim())
        ? messengerUrl.trim().slice(0, 400)
        : undefined;

    const updated = await integrationsService.updateAccountCredentials(clampText(platformId, 40), {
      token: typeof token === "string" ? token.trim().slice(0, 500) : undefined,
      username: typeof username === "string" ? clampText(username, 120) : undefined,
      profileUrl: safeProfileUrl,
      messengerUrl: safeMessengerUrl,
      status: typeof status === "string" ? clampText(status, 40) : undefined
    });

    if (!updated) {
      res.status(404).json({ success: false, message: "Platform not found" });
      return;
    }

    res.json({ success: true, data: updated });
  }
}

export const integrationsController = new IntegrationsController();
