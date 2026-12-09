import type { AllMediaOverview, PlatformStats } from "./media.types.js";
import {
  DASHBOARD_STATS,
  type InboundMessage,
  type EventLog,
  type DashboardStats
} from "./messages.data.js";
import { dbStoreService } from "../database/db-store.service.js";

export class MediaPlatformService {
  public async getAllPlatformsAsync(): Promise<AllMediaOverview> {
    const [accounts, msgs] = await Promise.all([
      dbStoreService.getSocialAccounts(),
      dbStoreService.getMessages(100)
    ]);

    const platforms: PlatformStats[] = accounts.map((acc) => {
      const platformMsgs = msgs.filter((m) => m.platform.toLowerCase() === acc.platform.toLowerCase());
      const unread = platformMsgs.filter((m) => !m.read).length;
      return {
        id: acc.id,
        name: acc.name,
        category: "social",
        username: acc.username,
        status: acc.status === "Linked" || acc.status === "Connected" ? "connected" : "disconnected",
        followersOrSubscribers: acc.status,
        unreadCount: unread,
        highlightStat: unread > 0 ? `${unread}টি নতুন বার্তা` : "কোনো অপঠিত বার্তা নেই",
        latestActivity: acc.profileUrl,
        accentColor: acc.accentColor,
        summaryBangla:
          unread > 0
            ? `জি ইয়াসিন স্যার, আপনার ${acc.name}-এ ${unread}টি নতুন বার্তা রয়েছে।`
            : `আপনার ${acc.name} (${acc.profileUrl}) সংযুক্ত রয়েছে। এখনো নতুন কোনো অপঠিত বার্তা নেই।`,
        summaryEnglish:
          unread > 0
            ? `Sir, you have ${unread} unread messages on ${acc.name}.`
            : `Your ${acc.name} (${acc.profileUrl}) is linked with zero unread messages.`
      };
    });

    const totalUnread = platforms.reduce((acc, p) => acc + p.unreadCount, 0);
    return {
      totalPlatforms: platforms.length,
      totalUnreadNotifications: totalUnread,
      activeMediaStream: dbStoreService.isMongoConnected() ? "MongoDB Live Sync" : "Local DB Sync",
      platforms
    };
  }

  public getAllPlatforms(): AllMediaOverview {
    return {
      totalPlatforms: 0,
      totalUnreadNotifications: 0,
      activeMediaStream: "Ready",
      platforms: []
    };
  }

  public getPlatformById(id: string): PlatformStats | undefined {
    const cleanId = id.toLowerCase();
    const msgs = dbStoreService.getMessagesCached(50).filter((m) => m.platform.toLowerCase() === cleanId);
    if (msgs.length === 0) return undefined;
    return {
      id: cleanId,
      name: cleanId,
      category: "social",
      username: "yeasin.munshi.980",
      status: "connected",
      followersOrSubscribers: "Synced",
      unreadCount: msgs.filter((m) => !m.read).length,
      highlightStat: `${msgs.length}টি বার্তা`,
      latestActivity: "Database Synced",
      accentColor: "#0084FF",
      summaryBangla: `আপনার ${cleanId}-এ মোট ${msgs.length}টি বার্তা রয়েছে।`,
      summaryEnglish: `You have ${msgs.length} messages on ${cleanId}.`
    };
  }

  public getAllInboundMessages(platformFilter?: string): InboundMessage[] {
    const cached = dbStoreService.getMessagesCached(50);
    const converted: InboundMessage[] = cached.map((m) => ({
      id: m.id,
      platform: (m.platform as any) || "messenger",
      platformName: m.platformName,
      senderName: m.senderName,
      senderRole: m.senderRole,
      messageText: m.messageText,
      timeAgo: m.timeAgo,
      timeShort: m.timeShort,
      priority: m.priority,
      read: m.read
    }));

    if (platformFilter) {
      return converted.filter((m) => m.platform.toLowerCase() === platformFilter.toLowerCase());
    }
    return converted;
  }

  public async getAllInboundMessagesAsync(platformFilter?: string): Promise<InboundMessage[]> {
    const stored = await dbStoreService.getMessages(50);
    const converted: InboundMessage[] = stored.map((m) => ({
      id: m.id,
      platform: (m.platform as any) || "messenger",
      platformName: m.platformName,
      senderName: m.senderName,
      senderRole: m.senderRole,
      messageText: m.messageText,
      timeAgo: m.timeAgo,
      timeShort: m.timeShort,
      priority: m.priority,
      read: m.read
    }));

    if (platformFilter) {
      return converted.filter((m) => {
        const p = m.platform.toLowerCase();
        const f = platformFilter.toLowerCase();
        if (f === "messenger" || f === "facebook") return p === "messenger" || p === "facebook";
        return p === f;
      });
    }
    return converted;
  }

  public async ingestInboundMessage(payload: {
    platform: string;
    platformName?: string;
    senderName: string;
    senderRole?: string;
    messageText: string;
    priority?: "high" | "normal";
  }) {
    const p = payload.platform.toLowerCase();
    const platformName =
      payload.platformName ||
      (p === "whatsapp"
        ? "WhatsApp"
        : p === "messenger"
        ? "Messenger"
        : p === "facebook"
        ? "Facebook"
        : p === "linkedin"
        ? "LinkedIn"
        : p);

    return await dbStoreService.addMessage({
      platform: p,
      platformName,
      senderName: payload.senderName.trim(),
      senderRole: payload.senderRole || "Real Contact",
      messageText: payload.messageText.trim(),
      timeAgo: "এইমাত্র",
      timeShort: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      priority: payload.priority || "high",
      read: false
    });
  }

  private formatMessagesSummary(msgs: InboundMessage[], platformLabelBn: string, platformLabelEn: string, lang: "bn" | "en"): string {
    const top = msgs.slice(0, 3);
    if (lang === "bn") {
      const details = top
        .map((m, idx) => `${idx + 1}. ${m.senderName} লিখেছেন: "${m.messageText}"`)
        .join("। ");
      return `জি ইয়াসিন স্যার, আপনার ${platformLabelBn}-এ ${msgs.length}টি মেসেজ রয়েছে। ${details}।`;
    }
    const details = top
      .map((m, idx) => `${idx + 1}. ${m.senderName} says: "${m.messageText}"`)
      .join(" ");
    return `Sir, you have ${msgs.length} messages on ${platformLabelEn}. ${details}`;
  }

  public async queryMessagesAsync(query: string, lang: "bn" | "en"): Promise<string> {
    const q = query.toLowerCase();
    const allMsgs = await this.getAllInboundMessagesAsync();

    // 1. Specific sender match in MongoDB messages
    const matchedSenderMsgs = allMsgs.filter(
      (m) =>
        q.includes(m.senderName.toLowerCase()) ||
        m.senderName
          .toLowerCase()
          .split(" ")
          .some((part) => part.length > 2 && q.includes(part.toLowerCase()))
    );
    if (matchedSenderMsgs.length > 0 && (q.includes("মেসেজ") || q.includes("message") || q.includes("পড়ে") || q.includes("বলো"))) {
      const first = matchedSenderMsgs[0]!;
      return lang === "bn"
        ? `জি ইয়াসিন স্যার, ${first.senderName} (${first.platformName}) ${first.timeAgo} লিখেছেন: "${first.messageText}"`
        : `Sir, ${first.senderName} on ${first.platformName} (${first.timeAgo}) wrote: "${first.messageText}"`;
    }

    // 2. Messenger / Facebook messages
    if (
      q.includes("facebook") ||
      q.includes("ফেসবুক") ||
      q.includes("মেসেঞ্জার") ||
      q.includes("messenger") ||
      /\bfb\b/.test(q)
    ) {
      const msgs = allMsgs.filter((m) => m.platform === "messenger" || m.platform === "facebook");
      if (msgs.length === 0) {
        return lang === "bn"
          ? "জি ইয়াসিন স্যার, আপনার আসল মেসেঞ্জার লিংক সংযুক্ত রয়েছে। ডাটাবেসে এখনো কোনো নতুন মেসেঞ্জার বার্তা আসেনি—মোবাইল ADB নোটিফিকেশন বা Webhook সিঙ্ক করলে সাথে সাথে পড়ে শোনাতে পারব।"
          : "Sir, your real Messenger link is connected, and there are currently no incoming Messenger messages in MongoDB.";
      }
      return this.formatMessagesSummary(msgs, "মেসেঞ্জার", "Facebook Messenger", lang);
    }

    // 3. WhatsApp messages
    if (q.includes("whatsapp") || q.includes("হোয়াটসঅ্যাপ") || q.includes("হোয়াটস্যাপ")) {
      const msgs = allMsgs.filter((m) => m.platform === "whatsapp");
      if (msgs.length === 0) {
        return lang === "bn"
          ? "জি ইয়াসিন স্যার, ডাটাবেসে এখনো কোনো নতুন হোয়াটসঅ্যাপ মেসেজ আসেনি—মোবাইল ADB বা WhatsApp ব্রিজ সিঙ্ক হলেই সব জানিয়ে দেব।"
          : "Sir, there are currently no incoming WhatsApp messages recorded in MongoDB.";
      }
      return this.formatMessagesSummary(msgs, "হোয়াটসঅ্যাপ", "WhatsApp", lang);
    }

    // 4. LinkedIn messages
    if (q.includes("linkedin") || q.includes("লিঙ্কডইন") || q.includes("লিংকডইন") || q.includes("ইনমেইল") || q.includes("inmail")) {
      const msgs = allMsgs.filter((m) => m.platform === "linkedin");
      if (msgs.length === 0) {
        return lang === "bn"
          ? "জি ইয়াসিন স্যার, লিঙ্কডইনে এই মুহূর্তে ডাটাবেসে কোনো নতুন বার্তা নেই।"
          : "Sir, there are no incoming LinkedIn messages in the database right now.";
      }
      return this.formatMessagesSummary(msgs, "লিঙ্কডইন", "LinkedIn", lang);
    }

    // 5. General inbox summary
    if (allMsgs.length === 0) {
      return lang === "bn"
        ? "জি ইয়াসিন স্যার, আপনার মঙ্গোডিবি ডাটাবেসে এখনো কোনো রিয়েল ইনকামিং মেসেজ সংরক্ষিত নেই। আপনার মোবাইল ADB দিয়ে নোটিফিকেশন সিঙ্ক করুন অথবা সোশ্যাল ভল্ট থেকে মেসেঞ্জার/হোয়াটসঅ্যাপ লিংক ওপেন করুন।"
        : "Sir, your MongoDB inbox is currently empty. Sync your mobile notifications via ADB or connect your webhook to receive live Messenger and WhatsApp messages.";
    }

    const uniqueSenders = [...new Set(allMsgs.map((m) => m.senderName))].slice(0, 6);
    const unreadCount = allMsgs.filter((m) => !m.read).length;
    if (lang === "bn") {
      return `জি ইয়াসিন স্যার, মঙ্গোডিবি ডাটাবেস অনুযায়ী আপনার ইনবক্সে মোট ${allMsgs.length}টি রিয়েল বার্তা রয়েছে (অপঠিত ${unreadCount}টি)। বার্তা পাঠিয়েছেন: ${uniqueSenders.join(", ")}। সর্বশেষ ${allMsgs[0]!.senderName} (${allMsgs[0]!.platformName}) লিখেছেন: "${allMsgs[0]!.messageText}"।`;
    }
    return `Sir, MongoDB holds ${allMsgs.length} real messages (${unreadCount} unread) from: ${uniqueSenders.join(", ")}. Latest from ${allMsgs[0]!.senderName}: "${allMsgs[0]!.messageText}".`;
  }

  public queryMessages(query: string, lang: "bn" | "en"): string {
    const cached = this.getAllInboundMessages();
    if (cached.length === 0) {
      return lang === "bn"
        ? "ডাটাবেসে এখনো কোনো মেসেজ সিঙ্ক করা হয়নি। মোবাইল বা মেসেঞ্জার ব্রিজ সিঙ্ক করুন।"
        : "No messages synced in database yet.";
    }
    const uniqueSenders = [...new Set(cached.map((m) => m.senderName))].slice(0, 5);
    return lang === "bn"
      ? `জি ইয়াসিন স্যার, ${query ? "" : ""}মোট ${cached.length}টি মেসেজ রয়েছে। পাঠিয়েছেন: ${uniqueSenders.join(", ")}।`
      : `Sir, ${cached.length} messages found from ${uniqueSenders.join(", ")}.`;
  }

  public async queryPlatformInfoAsync(query: string, lang: "bn" | "en"): Promise<string> {
    return await this.queryMessagesAsync(query, lang);
  }

  public queryPlatformInfo(query: string, lang: "bn" | "en"): string {
    return this.queryMessages(query, lang);
  }

  public getLiveEvents(): EventLog[] {
    const msgs = dbStoreService.getMessagesCached(4);
    const calls = dbStoreService.getCallsCached(2);
    const dynamicEvents: EventLog[] = [];

    calls.forEach((c: any, idx: number) => {
      dynamicEvents.push({
        id: `call-ev-${idx}`,
        time: new Date(c.createdAt || Date.now()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        text: `${c.contactName || c.phoneNumber || "কন্টাক্ট"}-এ কল সম্পন্ন`,
        type: "sys"
      });
    });

    msgs.forEach((m) => {
      dynamicEvents.push({
        id: `msg-ev-${m.id}`,
        time: m.timeShort || "এইমাত্র",
        text: `${m.senderName} (${m.platformName}): ${m.messageText.slice(0, 32)}`,
        type: "msg"
      });
    });

    if (dynamicEvents.length === 0) {
      return [
        {
          id: "db-ready",
          time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          text: dbStoreService.isMongoConnected()
            ? "MongoDB ডাটাবেস যুক্ত — রিয়েল মেসেজ ও কলের অপেক্ষায়"
            : "সিস্টেম প্রস্তুত — রিয়েল মেসেজ বা মোবাইল সিঙ্ক করুন",
          type: "sys"
        }
      ];
    }

    return dynamicEvents.slice(0, 5);
  }

  public async getDashboardStatsAsync(): Promise<DashboardStats> {
    const msgs = await dbStoreService.getMessages(200);
    const unread = msgs.filter((m) => !m.read).length;
    const convs = dbStoreService.getConversationsCached(50);
    return {
      ...DASHBOARD_STATS,
      inboxCount: msgs.length,
      unreadCount: unread,
      newChatsCount: convs.length
    };
  }

  public getDashboardStats(): DashboardStats {
    const msgs = dbStoreService.getMessagesCached(200);
    const unread = msgs.filter((m) => !m.read).length;
    const convs = dbStoreService.getConversationsCached(50);
    return {
      ...DASHBOARD_STATS,
      inboxCount: msgs.length,
      unreadCount: unread,
      newChatsCount: convs.length
    };
  }
}

export const mediaPlatformService = new MediaPlatformService();
