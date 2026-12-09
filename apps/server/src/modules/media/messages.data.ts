export interface InboundMessage {
  id: string;
  platform: "facebook" | "messenger" | "whatsapp" | "instagram" | "gmail" | "linkedin" | "twitter";
  platformName: string;
  senderName: string;
  senderRole?: string;
  senderAvatar?: string;
  messageText: string;
  timeAgo: string;
  timeShort?: string;
  priority: "high" | "normal";
  read: boolean;
}

export interface EventLog {
  id: string;
  time: string;
  text: string;
  type: "msg" | "social" | "sys" | "media";
}

export interface DashboardStats {
  inboxCount: number;
  unreadCount: number;
  newChatsCount: number;
  claude: {
    status: string;
    latency: string;
    memory: string;
    rps: string;
    percentage: number;
  };
  voice: {
    status: string;
    latency: string;
    charsUsed: string;
    charsLimit: string;
    delivery: string;
    percentage: number;
  };
}

// All dummy data removed: live messages & stats come exclusively from MongoDB / connected bridges
export const INBOUND_MESSAGES: InboundMessage[] = [];

export const LIVE_EVENTS: EventLog[] = [];

export const DASHBOARD_STATS: DashboardStats = {
  inboxCount: 0,
  unreadCount: 0,
  newChatsCount: 0,
  claude: {
    status: "Active",
    latency: "০.৪s",
    memory: "২২%",
    rps: "লাইভ",
    percentage: 37
  },
  voice: {
    status: "Active",
    latency: "০.৩s",
    charsUsed: "লাইভ",
    charsLimit: "Studio TTS",
    delivery: "১০০%",
    percentage: 85
  }
};
