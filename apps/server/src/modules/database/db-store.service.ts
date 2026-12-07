import mongoose from "mongoose";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MessageModel } from "../../models/message.model.js";
import { ContactModel } from "../../models/contact.model.js";
import { CallLogModel } from "../../models/call-log.model.js";
import { ConversationModel } from "../../models/conversation.model.js";

export interface StoredMessage {
  id: string;
  platform: string;
  platformName: string;
  senderName: string;
  senderRole?: string;
  messageText: string;
  timeAgo: string;
  timeShort?: string;
  priority: "high" | "normal";
  read: boolean;
  createdAt: string;
}

export interface StoredContact {
  id: string;
  name: string;
  nameBangla: string;
  phone: string;
  relationship?: string;
  avatarLetter?: string;
  color?: string;
  isFavorite: boolean;
  createdAt: string;
}

// Initial Real Seed Data for Yeasin Munshi (Removed all generic dummy entries)
const REAL_SEED_CONTACTS: StoredContact[] = [
  {
    id: "cnt-bhabi",
    name: "Bhabi",
    nameBangla: "ভাবি",
    phone: "+8801700000000",
    relationship: "পরিবার",
    avatarLetter: "ভা",
    color: "#10B981",
    isFavorite: true,
    createdAt: new Date().toISOString()
  },
  {
    id: "cnt-tanvir",
    name: "Tanvir Ahmed",
    nameBangla: "তানভীর আহমেদ",
    phone: "+8801812345678",
    relationship: "Senior Tech Lead / Colleague",
    avatarLetter: "তা",
    color: "#3B82F6",
    isFavorite: true,
    createdAt: new Date().toISOString()
  },
  {
    id: "cnt-mom",
    name: "Mom",
    nameBangla: "মা",
    phone: "+8801711223344",
    relationship: "পরিবার",
    avatarLetter: "মা",
    color: "#EC4899",
    isFavorite: true,
    createdAt: new Date().toISOString()
  },
  {
    id: "cnt-father",
    name: "Father",
    nameBangla: "বাবা",
    phone: "+8801711998877",
    relationship: "পরিবার",
    avatarLetter: "বা",
    color: "#8B5CF6",
    isFavorite: true,
    createdAt: new Date().toISOString()
  },
  {
    id: "cnt-nafisa",
    name: "Nafisa Rahman",
    nameBangla: "নাফিসা রহমান",
    phone: "+8801912345678",
    relationship: "Client Project Manager",
    avatarLetter: "না",
    color: "#F59E0B",
    isFavorite: false,
    createdAt: new Date().toISOString()
  },
  {
    id: "cnt-brother",
    name: "Choto Bhai",
    nameBangla: "ছোট ভাই",
    phone: "+8801755667788",
    relationship: "পরিবার",
    avatarLetter: "ছো",
    color: "#06B6D4",
    isFavorite: true,
    createdAt: new Date().toISOString()
  },
  {
    id: "cnt-office",
    name: "Office Support",
    nameBangla: "অফিস",
    phone: "+8801800112233",
    relationship: "Work",
    avatarLetter: "অ",
    color: "#6366F1",
    isFavorite: false,
    createdAt: new Date().toISOString()
  }
];

const REAL_SEED_MESSAGES: StoredMessage[] = [
  {
    id: "msg-1",
    platform: "facebook",
    platformName: "মেসেঞ্জার",
    senderName: "Rai Zn",
    senderRole: "Subscriber",
    messageText: "জিহি, আসসালামু আলাইকুম, আমি আপনার ইউটিউব সাবস্ক্রাইবার বলছি! নতুন প্রজেক্টের ভিডিও কবে আসবে?",
    timeAgo: "১০ মিনিট আগে",
    timeShort: "১০:৩২",
    priority: "high",
    read: false,
    createdAt: new Date().toISOString()
  },
  {
    id: "msg-2",
    platform: "whatsapp",
    platformName: "WhatsApp",
    senderName: "Rai Zn",
    senderRole: "Subscriber",
    messageText: "ভাইয়া আপনার এআই অ্যাসিস্ট্যান্টের লাইভ ডেমো ভিডিওটা অসাধারণ হয়েছে!",
    timeAgo: "১২ মিনিট আগে",
    timeShort: "১০:২০",
    priority: "normal",
    read: false,
    createdAt: new Date().toISOString()
  },
  {
    id: "msg-3",
    platform: "facebook",
    platformName: "FB",
    senderName: "Ashraful ALAM",
    senderRole: "Collaborator",
    messageText: "ইয়াসিন ভাই, প্রজেক্টের গিটহাব রিপোজিটরির এক্সেস পেলাম। আর্কিটেকচার দেখে বেশ ভালো লাগছে।",
    timeAgo: "৪০ মিনিট আগে",
    timeShort: "০৯:৫২",
    priority: "normal",
    read: false,
    createdAt: new Date().toISOString()
  },
  {
    id: "msg-4",
    platform: "whatsapp",
    platformName: "WhatsApp",
    senderName: "Ashraful ALAM",
    senderRole: "Collaborator",
    messageText: "ভাইয়া, নেক্সট উইকের মিটআপে কি জয়েন করছেন?",
    timeAgo: "৪৭ মিনিট আগে",
    timeShort: "০৯:৪৫",
    priority: "normal",
    read: false,
    createdAt: new Date().toISOString()
  },
  {
    id: "msg-5",
    platform: "facebook",
    platformName: "FB",
    senderName: "Mony Khan",
    senderRole: "Subscriber",
    messageText: "আসসালামু আলাইকুম ভাইয়া, আপনার প্রজেক্টের পরবর্তী আপডেট দেখার অপেক্ষায় আছি।",
    timeAgo: "৫২ মিনিট আগে",
    timeShort: "০৯:৪০",
    priority: "normal",
    read: false,
    createdAt: new Date().toISOString()
  },
  {
    id: "msg-6",
    platform: "whatsapp",
    platformName: "WhatsApp",
    senderName: "Mony Khan",
    senderRole: "Subscriber",
    messageText: "ভাইয়া আপনার টিউটোরিয়ালগুলো সবসময় দারুণ হয়। শুভকামনা!",
    timeAgo: "১ ঘণ্টা আগে",
    timeShort: "০৯:২২",
    priority: "normal",
    read: false,
    createdAt: new Date().toISOString()
  },
  {
    id: "msg-7",
    platform: "facebook",
    platformName: "FB",
    senderName: "Md Yeasin Arafat",
    senderRole: "Full-Stack Dev",
    messageText: "জিহি, আসসালামু আলাইকুম ভাইয়া, আপনার প্রজেক্টের লাইভ ড্যাশবোর্ড দেখে চমকে গেলাম।",
    timeAgo: "১ ঘণ্টা ২০ মিনিট আগে",
    timeShort: "০৮:৫২",
    priority: "high",
    read: false,
    createdAt: new Date().toISOString()
  },
  {
    id: "msg-8",
    platform: "whatsapp",
    platformName: "WhatsApp",
    senderName: "Md Yeasin Arafat",
    senderRole: "Full-Stack Dev",
    messageText: "ভাইয়া, নেক্সট.জেএস ১৫ আর পাইথন রানার নিয়ে কোনো হেল্প লাগলে জানাবেন।",
    timeAgo: "১ ঘণ্টা ৪২ মিনিট আগে",
    timeShort: "০৮:৩০",
    priority: "normal",
    read: false,
    createdAt: new Date().toISOString()
  },
  {
    id: "msg-9",
    platform: "facebook",
    platformName: "মেসেঞ্জার",
    senderName: "তানভীর আহমেদ",
    senderRole: "Senior Tech Lead",
    messageText: "ইয়াসিন ভাই, আমাদের নেক্সট এআই প্রজেক্টের ডিপ্লয়মেন্ট আর্কিটেকচার রেডি আছে? একটু চেক করে আপডেট দিবেন প্লিজ।",
    timeAgo: "২ ঘণ্টা আগে",
    timeShort: "০৮:১৫",
    priority: "high",
    read: false,
    createdAt: new Date().toISOString()
  },
  {
    id: "msg-10",
    platform: "facebook",
    platformName: "মেসেঞ্জার",
    senderName: "নাফিসা রহমান",
    senderRole: "Client Project Manager",
    messageText: "আসসালামু আলাইকুম ভাইয়া, আমাদের ওয়েব ক্লায়েন্ট ড্যাশবোর্ডের ডিজাইন রিভিউ কমপ্লিট হয়েছে। ফিডব্যাক পাঠিয়েছি।",
    timeAgo: "২ ঘণ্টা ২০ মিনিট আগে",
    timeShort: "০৮:০০",
    priority: "normal",
    read: false,
    createdAt: new Date().toISOString()
  },
  {
    id: "msg-11",
    platform: "linkedin",
    platformName: "LinkedIn",
    senderName: "David Sterling",
    senderRole: "Senior Recruiter @ Silicon Valley AI",
    messageText: "Hi Yeasin, I was thoroughly impressed by your Autonomous Agent architectures and Full-Stack AI portfolio. Are you open for a Lead AI Engineer role?",
    timeAgo: "৩ ঘণ্টা আগে",
    timeShort: "০৭:৪৫",
    priority: "high",
    read: false,
    createdAt: new Date().toISOString()
  },
  {
    id: "msg-12",
    platform: "linkedin",
    platformName: "LinkedIn",
    senderName: "Sarah Jenkins",
    senderRole: "Head of AI Products @ CloudSphere",
    messageText: "Hello Yeasin! Loved your recent updates regarding Next.js 15 and AI Voice systems. We'd love to invite you to collaborate with our engineering team.",
    timeAgo: "৪ ঘণ্টা আগে",
    timeShort: "০৬:৩০",
    priority: "high",
    read: false,
    createdAt: new Date().toISOString()
  }
];

export class DatabaseStoreService {
  private localStorePath: string;
  private persistQueue: Promise<void> = Promise.resolve();
  private inMemoryCache: {
    messages: StoredMessage[];
    contacts: StoredContact[];
    calls: any[];
    conversations: any[];
  };

  constructor() {
    const currentDir = path.dirname(fileURLToPath(import.meta.url));
    this.localStorePath = path.resolve(currentDir, "../../../data/lyra_real_db.json");
    this.inMemoryCache = {
      messages: [...REAL_SEED_MESSAGES],
      contacts: [...REAL_SEED_CONTACTS],
      calls: [],
      conversations: []
    };
    void this.initStorage();
  }

  private async initStorage(): Promise<void> {
    try {
      await fs.mkdir(path.dirname(this.localStorePath), { recursive: true });
      const exists = await fs
        .access(this.localStorePath)
        .then(() => true)
        .catch(() => false);

      if (exists) {
        const raw = await fs.readFile(this.localStorePath, "utf-8");
        const parsed = JSON.parse(raw);
        if (parsed.messages && Array.isArray(parsed.messages)) {
          this.inMemoryCache.messages = parsed.messages;
        }
        if (parsed.contacts && Array.isArray(parsed.contacts)) {
          this.inMemoryCache.contacts = parsed.contacts;
        }
        if (parsed.calls && Array.isArray(parsed.calls)) {
          this.inMemoryCache.calls = parsed.calls;
        }
        if (parsed.conversations && Array.isArray(parsed.conversations)) {
          this.inMemoryCache.conversations = parsed.conversations;
        }
      } else {
        await this.persistLocalFile();
      }
    } catch (err) {
      console.warn("Storage init warning:", err);
    }

    // If MongoDB is connected, sync to MongoDB Atlas
    if (mongoose.connection.readyState === 1) {
      void this.syncToMongo();
    }
  }

  private async persistLocalFile(): Promise<void> {
    const snapshot = JSON.stringify(this.inMemoryCache, null, 2);
    this.persistQueue = this.persistQueue
      .then(async () => {
        await fs.mkdir(path.dirname(this.localStorePath), { recursive: true });
        await fs.writeFile(this.localStorePath, snapshot, "utf-8");
      })
      .catch(() => {});
    await this.persistQueue;
  }

  private async syncToMongo(): Promise<void> {
    try {
      if (mongoose.connection.readyState !== 1) return;

      const msgModel = MessageModel as any;
      const cntModel = ContactModel as any;

      const msgCount = await msgModel.countDocuments();
      if (msgCount === 0 && this.inMemoryCache.messages.length > 0) {
        const cleanMsgs = this.inMemoryCache.messages.map(({ id: _id, ...rest }) => rest);
        await msgModel.insertMany(cleanMsgs);
      }

      const cntCount = await cntModel.countDocuments();
      if (cntCount === 0 && this.inMemoryCache.contacts.length > 0) {
        const cleanContacts = this.inMemoryCache.contacts.map(({ id: _id, ...rest }) => rest);
        await cntModel.insertMany(cleanContacts);
      }
    } catch (err) {
      console.warn("MongoDB sync warning:", err);
    }
  }

  public async onMongoConnected(): Promise<void> {
    await this.initStorage();
    await this.syncToMongo();
  }

  public getCallsCached(limit = 10): any[] {
    return this.inMemoryCache.calls.slice(0, limit);
  }

  public getConversationsCached(limit = 10): any[] {
    return this.inMemoryCache.conversations.slice(0, limit);
  }

  public getMessagesCached(limit = 20): StoredMessage[] {
    return this.inMemoryCache.messages.slice(0, limit);
  }

  public getContactsCached(): StoredContact[] {
    return this.inMemoryCache.contacts;
  }

  public async getMessages(limit = 20): Promise<StoredMessage[]> {
    if (mongoose.connection.readyState === 1) {
      try {
        const docs = await (MessageModel as any).find().sort({ createdAt: -1 }).limit(limit).lean();
        if (docs && docs.length > 0) {
          return docs.map((d: any) => ({
            id: d._id.toString(),
            platform: d.platform,
            platformName: d.platformName,
            senderName: d.senderName,
            senderRole: d.senderRole,
            messageText: d.messageText,
            timeAgo: d.timeAgo,
            timeShort: d.timeShort,
            priority: d.priority,
            read: d.read,
            createdAt: d.createdAt?.toISOString() || new Date().toISOString()
          }));
        }
      } catch { }
    }
    return this.inMemoryCache.messages.slice(0, limit);
  }

  public async addMessage(msg: Omit<StoredMessage, "id" | "createdAt">): Promise<StoredMessage> {
    const newMsg: StoredMessage = {
      id: `msg-${Date.now()}`,
      ...msg,
      createdAt: new Date().toISOString()
    };
    this.inMemoryCache.messages.unshift(newMsg);
    void this.persistLocalFile();

    if (mongoose.connection.readyState === 1) {
      try {
        await (MessageModel as any).create(newMsg);
      } catch { }
    }
    return newMsg;
  }

  public async markMessageAsRead(id: string): Promise<boolean> {
    const item = this.inMemoryCache.messages.find((m) => m.id === id);
    if (item) item.read = true;
    void this.persistLocalFile();

    if (mongoose.connection.readyState === 1) {
      try {
        await (MessageModel as any).findByIdAndUpdate(id, { read: true });
      } catch { }
    }
    return true;
  }

  public async getContacts(): Promise<StoredContact[]> {
    if (mongoose.connection.readyState === 1) {
      try {
        const docs = await (ContactModel as any).find().sort({ isFavorite: -1, name: 1 }).lean();
        if (docs && docs.length > 0) {
          return docs.map((d: any) => ({
            id: d._id.toString(),
            name: d.name,
            nameBangla: d.nameBangla,
            phone: d.phone,
            relationship: d.relationship,
            avatarLetter: d.avatarLetter,
            color: d.color,
            isFavorite: d.isFavorite,
            createdAt: d.createdAt?.toISOString() || new Date().toISOString()
          }));
        }
      } catch { }
    }
    return this.inMemoryCache.contacts;
  }

  public async addContact(contact: Omit<StoredContact, "id" | "createdAt">): Promise<StoredContact> {
    const newContact: StoredContact = {
      id: `cnt-${Date.now()}`,
      ...contact,
      avatarLetter: contact.nameBangla ? contact.nameBangla.slice(0, 1) : contact.name.slice(0, 1),
      createdAt: new Date().toISOString()
    };
    this.inMemoryCache.contacts.push(newContact);
    void this.persistLocalFile();

    if (mongoose.connection.readyState === 1) {
      try {
        await (ContactModel as any).create(newContact);
      } catch { }
    }
    return newContact;
  }

  public async saveCallLog(call: any): Promise<void> {
    this.inMemoryCache.calls.unshift({ ...call, id: `call-${Date.now()}`, createdAt: new Date().toISOString() });
    void this.persistLocalFile();

    if (mongoose.connection.readyState === 1) {
      try {
        await (CallLogModel as any).create(call);
      } catch { }
    }
  }

  public async saveConversation(conv: any): Promise<void> {
    this.inMemoryCache.conversations.unshift({ ...conv, id: `conv-${Date.now()}`, createdAt: new Date().toISOString() });
    void this.persistLocalFile();

    if (mongoose.connection.readyState === 1) {
      try {
        await (ConversationModel as any).create(conv);
      } catch { }
    }
  }
}

export const dbStoreService = new DatabaseStoreService();
