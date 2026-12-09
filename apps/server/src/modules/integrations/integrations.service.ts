import type { ConnectedAccountConfig, UserProfileIdentity } from "./integrations.types.js";
import { dbStoreService } from "../database/db-store.service.js";

export class IntegrationsService {
  private userProfile: UserProfileIdentity = {
    name: "Yeasin Munshi",
    role: "Full-Stack & AI Systems Architect",
    location: "Dhaka, Bangladesh",
    socials: {
      facebook: "https://www.facebook.com/yeasin.munshi.980/",
      linkedin: "https://www.linkedin.com/in/yeasin-munshi-aa7467288/",
      github: "https://github.com/yeasin5060",
      whatsapp: "https://web.whatsapp.com/",
      gmail: "yeasindev01@gmail.com"
    }
  };

  public getUserProfile(): UserProfileIdentity {
    return this.userProfile;
  }

  public async getAllAccountsAsync(): Promise<ConnectedAccountConfig[]> {
    const stored = await dbStoreService.getSocialAccounts();
    return stored.map((s) => ({
      id: s.id,
      platform: s.platform,
      name: s.name,
      displayName: s.owner,
      username: s.username,
      profileUrl: s.profileUrl,
      status: s.status === "Linked" || s.status === "Connected" ? "connected" : "active",
      accessTokenProvided: true,
      unreadCount: s.unreadCount,
      lastSyncedAt: s.lastSyncedAt,
      accentColor: s.accentColor
    }));
  }

  public getAllAccounts(): ConnectedAccountConfig[] {
    return [
      {
        id: "messenger",
        platform: "messenger",
        name: "Facebook Messenger",
        displayName: "Yeasin Munshi",
        username: "yeasin.munshi.980",
        profileUrl: "https://www.messenger.com/",
        status: "connected",
        accessTokenProvided: true,
        unreadCount: 0,
        lastSyncedAt: new Date().toISOString(),
        accentColor: "#0084FF"
      },
      {
        id: "facebook",
        platform: "facebook",
        name: "Facebook",
        displayName: "Yeasin Munshi",
        username: "yeasin.munshi.980",
        profileUrl: "https://www.facebook.com/yeasin.munshi.980/",
        status: "connected",
        accessTokenProvided: true,
        unreadCount: 0,
        lastSyncedAt: new Date().toISOString(),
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
        accessTokenProvided: true,
        unreadCount: 0,
        lastSyncedAt: new Date().toISOString(),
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
        accessTokenProvided: true,
        unreadCount: 0,
        lastSyncedAt: new Date().toISOString(),
        accentColor: "#0A66C2"
      }
    ];
  }

  public async updateAccountCredentials(
    platformId: string,
    payload: { token?: string; username?: string; profileUrl?: string; messengerUrl?: string; status?: string }
  ): Promise<ConnectedAccountConfig | null> {
    const updated = await dbStoreService.upsertSocialAccount(platformId, {
      username: payload.username,
      profileUrl: payload.profileUrl,
      messengerUrl: payload.messengerUrl,
      status: payload.status || (payload.profileUrl ? "Connected" : undefined)
    });
    if (!updated) return null;

    return {
      id: updated.id,
      platform: updated.platform,
      name: updated.name,
      displayName: updated.owner,
      username: updated.username,
      profileUrl: updated.profileUrl,
      status: "connected",
      accessTokenProvided: Boolean(payload.token || updated.profileUrl),
      unreadCount: updated.unreadCount,
      lastSyncedAt: updated.lastSyncedAt,
      accentColor: updated.accentColor
    };
  }
}

export const integrationsService = new IntegrationsService();
