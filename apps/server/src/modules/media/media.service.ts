import type { AllMediaOverview, PlatformStats } from "./media.types.js";
import {
  LIVE_EVENTS,
  DASHBOARD_STATS,
  type InboundMessage,
  type EventLog,
  type DashboardStats
} from "./messages.data.js";
import { dbStoreService } from "../database/db-store.service.js";

export class MediaPlatformService {
  private platforms: PlatformStats[] = [
    {
      id: "facebook",
      name: "Facebook",
      category: "social",
      username: "Yeasin Munshi (@yeasin.munshi.980)",
      status: "connected",
      followersOrSubscribers: "Profile Synced",
      unreadCount: 3,
      highlightStat: "৩টি নতুন মেসেঞ্জার বার্তা",
      latestActivity: "Active Facebook Messenger & Profile integration",
      accentColor: "#1877F2",
      summaryBangla: "স্যার, আপনার ফেসবুক মেসেঞ্জারে ৩টি নতুন বার্তা রয়েছে। তানভীর আহমেদ প্রজেক্ট আর্কিটেকচার নিয়ে, নাফিসা রহমান ড্যাশবোর্ড রিভিউ নিয়ে এবং সাব্বির হোসেন প্রজেক্ট বাজেট নিয়ে মেসেজ দিয়েছেন।",
      summaryEnglish: "Sir, you have 3 unread messages on Facebook Messenger from Tanvir Ahmed, Nafisa Rahman, and Sabbir Hossain."
    },
    {
      id: "instagram",
      name: "Instagram",
      category: "social",
      username: "Not Connected",
      status: "disconnected",
      followersOrSubscribers: "Not Linked",
      unreadCount: 0,
      highlightStat: "Account Not Linked",
      latestActivity: "Waiting for Instagram account authorization",
      accentColor: "#E4405F",
      summaryBangla: "আপনার ইনস্টাগ্রাম অ্যাকাউন্টটি এখনো সংযুক্ত করা হয়নি। কানেক্ট করার পর আমি ডিএম ও স্টোরির সব আপডেট দিয়ে দেব।",
      summaryEnglish: "Your Instagram account is not connected yet. Once connected, I will track your DMs and story metrics."
    },
    {
      id: "youtube",
      name: "YouTube",
      category: "video",
      username: "Not Connected",
      status: "disconnected",
      followersOrSubscribers: "Not Linked",
      unreadCount: 0,
      highlightStat: "Account Not Linked",
      latestActivity: "Waiting for YouTube Studio authorization",
      accentColor: "#FF0000",
      summaryBangla: "আপনার ইউটিউব চ্যানেলটি এখনো সংযুক্ত করা হয়নি। কানেক্ট করার পর আমি ভিউ, সাবস্ক্রাইবার ও আয়ের হিসাব জানিয়ে দিতে পারব।",
      summaryEnglish: "Your YouTube channel is not connected yet. Once connected, I will monitor views, subscribers, and analytics."
    },
    {
      id: "whatsapp",
      name: "WhatsApp",
      category: "messaging",
      username: "Not Connected",
      status: "disconnected",
      followersOrSubscribers: "Not Linked",
      unreadCount: 0,
      highlightStat: "Account Not Linked",
      latestActivity: "Waiting for WhatsApp QR scan or pairing",
      accentColor: "#25D366",
      summaryBangla: "আপনার হোয়াটসঅ্যাপ এখনো সংযুক্ত করা হয়নি। কানেক্ট করার পর নতুন কোনো মেসেজ এলে আমি সাথে সাথে বলে দেব।",
      summaryEnglish: "Your WhatsApp is not connected yet. Once paired, I will notify and read incoming messages instantly."
    },
    {
      id: "gmail",
      name: "Gmail",
      category: "productivity",
      username: "Not Connected",
      status: "disconnected",
      followersOrSubscribers: "Not Linked",
      unreadCount: 0,
      highlightStat: "Account Not Linked",
      latestActivity: "Waiting for Google Workspace authorization",
      accentColor: "#EA4335",
      summaryBangla: "আপনার জিমেইল অ্যাকাউন্টটি এখনো সংযুক্ত করা হয়নি। কানেক্ট করার পর গুরুত্বপূর্ণ মেইল আসলে আমি জানিয়ে দেব।",
      summaryEnglish: "Your Gmail account is not connected yet. Connect it to allow priority email alerts and summarization."
    },
    {
      id: "calendar",
      name: "Google Calendar",
      category: "productivity",
      username: "Not Connected",
      status: "disconnected",
      followersOrSubscribers: "Not Linked",
      unreadCount: 0,
      highlightStat: "Account Not Linked",
      latestActivity: "Waiting for Calendar synchronization",
      accentColor: "#4285F4",
      summaryBangla: "আপনার গুগল ক্যালেন্ডার এখনো সংযুক্ত করা হয়নি। কানেক্ট করার পর আজকের শিডিউল ও মিটিং আমি বলে দিতে পারব।",
      summaryEnglish: "Google Calendar is not connected yet. Link your calendar to hear your schedule and meeting reminders."
    },
    {
      id: "linkedin",
      name: "LinkedIn",
      category: "social",
      username: "Yeasin Munshi (@yeasin-munshi-aa7467288)",
      status: "connected",
      followersOrSubscribers: "Network Synced",
      unreadCount: 3,
      highlightStat: "৩টি নতুন ইনমেইল ও কানেকশন",
      latestActivity: "Professional AI Engineering Network active",
      accentColor: "#0A66C2",
      summaryBangla: "স্যার, আপনার লিঙ্কডইনে ৩টি নতুন ইনমেইল ও রিকোয়েস্ট এসেছে। সিলিকন ভ্যালি এআই-এর রিক্রুটার ডেভিড স্টার্লিং, ক্লাউডসফিয়ারের সারাহ জেনকিন্স এবং দেবনেশনের প্রতিষ্ঠাতা শাহরিয়ার কবির মেসেজ পাঠিয়েছেন।",
      summaryEnglish: "Sir, you have 3 unread LinkedIn messages from David Sterling (Silicon Valley Recruiter), Sarah Jenkins (CloudSphere), and Shahriar Kabir (DevNation)."
    },
    {
      id: "spotify",
      name: "Spotify",
      category: "music",
      username: "Not Connected",
      status: "disconnected",
      followersOrSubscribers: "Not Linked",
      unreadCount: 0,
      highlightStat: "Account Not Linked",
      latestActivity: "Waiting for Spotify OAuth",
      accentColor: "#1DB954",
      summaryBangla: "আপনার স্পটিফাই অ্যাকাউন্টটি এখনো সংযুক্ত করা হয়নি। কানেক্ট করার পর আমি ব্যাকগ্রাউন্ডে গান প্লে ও মিউজিক কন্ট্রোল করতে পারব।",
      summaryEnglish: "Spotify is not connected yet. Connect your account to play music and stream lo-fi beats."
    },
    {
      id: "twitter",
      name: "X (Twitter)",
      category: "social",
      username: "Not Connected",
      status: "disconnected",
      followersOrSubscribers: "Not Linked",
      unreadCount: 0,
      highlightStat: "Account Not Linked",
      latestActivity: "Waiting for X developer authorization",
      accentColor: "#1DA1F2",
      summaryBangla: "আপনার টুইটার বা এক্স অ্যাকাউন্টটি এখনো সংযুক্ত করা হয়নি। কানেক্ট করার পর মেনশন ও ট্রেন্ডিং টপিক জানিয়ে দেব।",
      summaryEnglish: "Your X (Twitter) account is not connected yet. Connect your account to track mentions and trending topics."
    }
  ];

  public getAllPlatforms(): AllMediaOverview {
    const totalUnread = this.platforms.reduce((acc, p) => acc + p.unreadCount, 0);
    return {
      totalPlatforms: this.platforms.length,
      totalUnreadNotifications: totalUnread,
      activeMediaStream: "No active media stream",
      platforms: this.platforms
    };
  }

  public getPlatformById(id: string): PlatformStats | undefined {
    return this.platforms.find((p) => p.id.toLowerCase() === id.toLowerCase());
  }

  public getAllInboundMessages(platformFilter?: string): InboundMessage[] {
    const cached = dbStoreService.getMessagesCached(50);
    const converted: InboundMessage[] = cached.map((m) => ({
      id: m.id,
      platform: (m.platform as any) || "facebook",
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
      platform: (m.platform as any) || "facebook",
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

  /**
   * Formats up to 3 database messages naturally in Bengali or English without hardcoded names.
   */
  private formatMessagesSummary(msgs: InboundMessage[], platformLabelBn: string, platformLabelEn: string, lang: "bn" | "en"): string {
    const top = msgs.slice(0, 3);
    if (lang === "bn") {
      const details = top
        .map((m, idx) => `${idx + 1}. ${m.senderName} লিখেছেন: "${m.messageText}"`)
        .join("। ");
      return `জি ইয়াসিন স্যার, আপনার ${platformLabelBn}-এ ${msgs.length}টি নতুন বার্তা রয়েছে। ${details}।`;
    }
    const details = top
      .map((m, idx) => `${idx + 1}. ${m.senderName} says: "${m.messageText}"`)
      .join(" ");
    return `Sir, you have ${msgs.length} messages on ${platformLabelEn}. ${details}`;
  }

  /**
   * Deep message introspection: accurately reads out real database senders, message previews, and updates.
   */
  public queryMessages(query: string, lang: "bn" | "en"): string {
    const q = query.toLowerCase();

    // 1. Specific sender match in real DB messages
    const allMsgs = this.getAllInboundMessages();
    const matchedSenderMsgs = allMsgs.filter(
      (m) => q.includes(m.senderName.toLowerCase()) || m.senderName.toLowerCase().split(" ").some((part) => part.length > 2 && q.includes(part.toLowerCase()))
    );
    if (matchedSenderMsgs.length > 0 && (q.includes("মেসেজ") || q.includes("message") || q.includes("পড়ে") || q.includes("বলো"))) {
      const first = matchedSenderMsgs[0]!;
      return lang === "bn"
        ? `জি ইয়াসিন স্যার, ${first.senderName} (${first.platformName}) ${first.timeAgo} লিখেছেন: "${first.messageText}"`
        : `Sir, ${first.senderName} on ${first.platformName} (${first.timeAgo}) wrote: "${first.messageText}"`;
    }

    // 2. Facebook Messenger messages
    if (
      q.includes("facebook") ||
      q.includes("ফেসবুক") ||
      q.includes("মেসেঞ্জার") ||
      q.includes("messenger") ||
      q.includes("fb")
    ) {
      const msgs = this.getAllInboundMessages("facebook");
      if (msgs.length === 0) {
        return lang === "bn"
          ? "স্যার, আপনার ফেসবুক প্রোফাইল (Yeasin Munshi - yeasin.munshi.980) সংযুক্ত রয়েছে। এই মুহূর্তে নতুন কোনো অপঠিত মেসেজ নেই।"
          : "Sir, your Facebook profile (Yeasin Munshi - @yeasin.munshi.980) is connected. You have no new unread messages.";
      }
      return this.formatMessagesSummary(msgs, "ফেসবুক মেসেঞ্জার", "Facebook Messenger", lang);
    }

    // 3. LinkedIn InMail & Connection messages
    if (
      q.includes("linkedin") ||
      q.includes("লিঙ্কডইন") ||
      q.includes("লিংকডইন") ||
      q.includes("ইনমেইল") ||
      q.includes("inmail") ||
      q.includes("কানেকশন")
    ) {
      const msgs = this.getAllInboundMessages("linkedin");
      if (msgs.length === 0) {
        return lang === "bn"
          ? "স্যার, আপনার লিঙ্কডইন প্রোফাইল (Yeasin Munshi) কানেক্টেড রয়েছে। এই মুহূর্তে কোনো নতুন ইনমেইল বা মেসেজ নেই।"
          : "Sir, your LinkedIn profile is active. You have no new messages at this time.";
      }
      return this.formatMessagesSummary(msgs, "লিঙ্কডইন", "LinkedIn", lang);
    }

    // 4. WhatsApp messages
    if (q.includes("whatsapp") || q.includes("হোয়াটসঅ্যাপ") || q.includes("হোয়াটস্যাপ")) {
      const msgs = this.getAllInboundMessages("whatsapp");
      if (msgs.length === 0) {
        return lang === "bn"
          ? "আপনার হোয়াটসঅ্যাপে এই মুহূর্তে কোনো অপঠিত মেসেজ নেই।"
          : "You have no unread chats on WhatsApp right now.";
      }
      return this.formatMessagesSummary(msgs, "হোয়াটসঅ্যাপ", "WhatsApp", lang);
    }

    // 5. Instagram messages
    if (q.includes("instagram") || q.includes("ইনস্টাগ্রাম") || q.includes("insta") || q.includes("ডিএম")) {
      const msgs = this.getAllInboundMessages("instagram");
      if (msgs.length === 0) {
        return lang === "bn"
          ? "আপনার ইনস্টাগ্রাম অ্যাকাউন্টটি এখনো কানেক্ট করা নেই এবং কোনো নতুন ডিএম নেই।"
          : "Your Instagram account is not connected yet and there are no new DMs.";
      }
      return this.formatMessagesSummary(msgs, "ইনস্টাগ্রাম", "Instagram", lang);
    }

    // 6. Gmail messages
    if (q.includes("gmail") || q.includes("ইমেইল") || q.includes("email") || q.includes("মেইল")) {
      const msgs = this.getAllInboundMessages("gmail");
      if (msgs.length === 0) {
        return lang === "bn"
          ? "আপনার জিমেইল অ্যাকাউন্টটি এখনো কানেক্ট করা নেই এবং কোনো নতুন মেইল আসেনি।"
          : "Your Gmail is not connected yet and has no new emails.";
      }
      return this.formatMessagesSummary(msgs, "জিমেইল", "Gmail", lang);
    }

    // 7. Overall messages query: "কে কে মেসেজ দিয়েছে", "কার মেসেজ এসেছে", "who messaged me"
    if (
      q.includes("কে কে") ||
      q.includes("কার মেসেজ") ||
      q.includes("মেসেজ দিয়েছে") ||
      q.includes("মেসেজ পাঠালো") ||
      q.includes("সব মেসেজ") ||
      q.includes("মেসেজ বলো") ||
      q.includes("who messaged") ||
      q.includes("unread message") ||
      q.includes("check message") ||
      q.includes("মেসেজ") ||
      q.includes("message")
    ) {
      if (allMsgs.length === 0) {
        return lang === "bn"
          ? "ডাটাবেসে বর্তমানে কোনো নতুন অপঠিত মেসেজ নেই।"
          : "There are currently no unread messages in the database.";
      }
      const uniqueSenders = [...new Set(allMsgs.map((m) => m.senderName))].slice(0, 5);
      const unreadCount = allMsgs.filter((m) => !m.read).length;
      if (lang === "bn") {
        return `জি ইয়াসিন স্যার, ডাটাবেস অনুযায়ী আপনার ইনবক্সে মোট ${allMsgs.length}টি বার্তা রয়েছে (অপঠিত ${unreadCount}টি)। সাম্প্রতিক বার্তা পাঠিয়েছেন: ${uniqueSenders.join(", ")}। প্রথম বার্তাটি ${allMsgs[0]!.senderName} লিখেছেন: "${allMsgs[0]!.messageText}"।`;
      }
      return `Sir, your database has ${allMsgs.length} messages (${unreadCount} unread) from: ${uniqueSenders.join(", ")}. Latest from ${allMsgs[0]!.senderName}: "${allMsgs[0]!.messageText}".`;
    }

    return "";
  }

  public queryPlatformInfo(query: string, lang: "bn" | "en"): string {
    const q = query.toLowerCase();

    // Check message-specific queries first!
    const msgAnswer = this.queryMessages(q, lang);
    if (msgAnswer) return msgAnswer;

    // Check specific platforms
    if (q.includes("facebook") || q.includes("ফেসবুক") || q.includes("fb")) {
      const fb = this.getPlatformById("facebook");
      return lang === "bn" ? fb!.summaryBangla : fb!.summaryEnglish;
    }

    if (q.includes("youtube") || q.includes("ইউটিউব") || q.includes("yt") || q.includes("ভিডিও")) {
      const yt = this.getPlatformById("youtube");
      return lang === "bn" ? yt!.summaryBangla : yt!.summaryEnglish;
    }

    if (q.includes("instagram") || q.includes("ইনস্টাগ্রাম") || q.includes("insta")) {
      const ig = this.getPlatformById("instagram");
      return lang === "bn" ? ig!.summaryBangla : ig!.summaryEnglish;
    }

    if (q.includes("whatsapp") || q.includes("হোয়াটসঅ্যাপ")) {
      const wa = this.getPlatformById("whatsapp");
      return lang === "bn" ? wa!.summaryBangla : wa!.summaryEnglish;
    }

    if (q.includes("gmail") || q.includes("ইমেইল") || q.includes("email") || q.includes("মেইল")) {
      const gm = this.getPlatformById("gmail");
      return lang === "bn" ? gm!.summaryBangla : gm!.summaryEnglish;
    }

    if (q.includes("calendar") || q.includes("শিডিউল") || q.includes("schedule") || q.includes("মিটিং")) {
      const cal = this.getPlatformById("calendar");
      return lang === "bn" ? cal!.summaryBangla : cal!.summaryEnglish;
    }

    if (q.includes("linkedin") || q.includes("লিংকডইন")) {
      const li = this.getPlatformById("linkedin");
      return lang === "bn" ? li!.summaryBangla : li!.summaryEnglish;
    }

    if (q.includes("spotify") || q.includes("গান") || q.includes("music") || q.includes("স্পটিফাই")) {
      const sp = this.getPlatformById("spotify");
      return lang === "bn" ? sp!.summaryBangla : sp!.summaryEnglish;
    }

    if (q.includes("twitter") || q.includes("টুইটার") || q.includes("এক্স")) {
      const tw = this.getPlatformById("twitter");
      return lang === "bn" ? tw!.summaryBangla : tw!.summaryEnglish;
    }

    // General media overview if user asks: "সকল প্ল্যাটফর্মের আপডেট বলো", "সোশ্যাল মিডিয়ার আপডেট", "কোন মেসেজ আসছে"
    if (
      q.includes("সকল") ||
      q.includes("সব") ||
      q.includes("সোশ্যাল") ||
      q.includes("social") ||
      q.includes("মিডিয়া") ||
      q.includes("media") ||
      q.includes("platform") ||
      q.includes("প্ল্যাটফর্ম") ||
      q.includes("update") ||
      q.includes("আপডেট") ||
      q.includes("খবর") ||
      q.includes("মেসেজ") ||
      q.includes("message")
    ) {
      if (lang === "bn") {
        return "বর্তমানে আপনার কোনো সোশ্যাল মিডিয়া অ্যাকাউন্ট কানেক্ট করা নেই। ফেসবুক, হোয়াটসঅ্যাপ, ইনস্টাগ্রাম, ইউটিউব বা জিমেইল কানেক্ট করলে আমি রিয়েল-টাইম তথ্য ও মেসেজ জানিয়ে দিতে পারব।";
      } else {
        return "Currently, no social media accounts are connected. Once you connect Facebook, WhatsApp, Instagram, YouTube, or Gmail, I will provide live updates and read your incoming messages.";
      }
    }

    return "";
  }

  public getLiveEvents(): EventLog[] {
    const msgs = dbStoreService.getMessagesCached(4);
    const calls = dbStoreService.getCallsCached(2);
    const dynamicEvents: EventLog[] = [];

    calls.forEach((c: any, idx: number) => {
      dynamicEvents.push({
        id: `call-ev-${idx}`,
        time: new Date(c.createdAt || Date.now()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        text: `${c.contactName || "কন্টাক্ট"}-এ কল সংযোগ সম্পন্ন`,
        type: "sys"
      });
    });

    msgs.forEach((m) => {
      dynamicEvents.push({
        id: `msg-ev-${m.id}`,
        time: m.timeShort || "১০:০০",
        text: `${m.senderName} (${m.platformName}): ${m.messageText.slice(0, 32)}...`,
        type: "msg"
      });
    });

    return dynamicEvents.length > 0 ? dynamicEvents.slice(0, 5) : LIVE_EVENTS;
  }

  public getDashboardStats(): DashboardStats {
    const msgs = dbStoreService.getMessagesCached(100);
    const unread = msgs.filter((m) => !m.read).length;
    const convs = dbStoreService.getConversationsCached(50);
    return {
      ...DASHBOARD_STATS,
      inboxCount: msgs.length,
      unreadCount: unread,
      newChatsCount: convs.length || msgs.length
    };
  }
}

export const mediaPlatformService = new MediaPlatformService();
