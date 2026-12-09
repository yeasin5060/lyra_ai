import mongoose from "mongoose";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { MessageModel } from "../../models/message.model.js";
import { ContactModel } from "../../models/contact.model.js";
import { CallLogModel } from "../../models/call-log.model.js";
import { ConversationModel } from "../../models/conversation.model.js";
import { SocialAccountModel } from "../../models/social-account.model.js";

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

export interface StoredSocialAccount {
  id: string;
  platform: string;
  name: string;
  owner: string;
  username: string;
  profileUrl: string;
  messengerUrl?: string;
  status: string;
  unreadCount: number;
  accentColor: string;
  lastSyncedAt: string;
}

const DEFAULT_SOCIAL_ACCOUNTS: StoredSocialAccount[] = [
  {
    id: "messenger",
    platform: "messenger",
    name: "Facebook Messenger",
    owner: "Yeasin Munshi",
    username: "yeasin.munshi.980",
    profileUrl: "https://www.messenger.com/",
    messengerUrl: "https://m.me/yeasin.munshi.980",
    status: "Linked",
    unreadCount: 0,
    accentColor: "#0084FF",
    lastSyncedAt: new Date().toISOString()
  },
  {
    id: "facebook",
    platform: "facebook",
    name: "Facebook Profile",
    owner: "Yeasin Munshi",
    username: "yeasin.munshi.980",
    profileUrl: "https://www.facebook.com/yeasin.munshi.980/",
    messengerUrl: "https://www.facebook.com/messages/",
    status: "Linked",
    unreadCount: 0,
    accentColor: "#1877F2",
    lastSyncedAt: new Date().toISOString()
  },
  {
    id: "whatsapp",
    platform: "whatsapp",
    name: "WhatsApp",
    owner: "Yeasin Munshi",
    username: "Connected via Mobile / Cloud Bridge",
    profileUrl: "https://web.whatsapp.com/",
    status: "Ready",
    unreadCount: 0,
    accentColor: "#25D366",
    lastSyncedAt: new Date().toISOString()
  },
  {
    id: "linkedin",
    platform: "linkedin",
    name: "LinkedIn",
    owner: "Yeasin Munshi",
    username: "yeasin-munshi-aa7467288",
    profileUrl: "https://www.linkedin.com/in/yeasin-munshi-aa7467288/",
    status: "Linked",
    unreadCount: 0,
    accentColor: "#0A66C2",
    lastSyncedAt: new Date().toISOString()
  },
  {
    id: "gmail",
    platform: "gmail",
    name: "Gmail",
    owner: "Yeasin Munshi",
    username: "yeasindev01@gmail.com",
    profileUrl: "https://mail.google.com/",
    status: "Linked",
    unreadCount: 0,
    accentColor: "#EA4335",
    lastSyncedAt: new Date().toISOString()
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
    socialAccounts: StoredSocialAccount[];
  };

  constructor() {
    const currentDir = path.dirname(fileURLToPath(import.meta.url));
    this.localStorePath = path.resolve(currentDir, "../../../data/lyra_real_db.json");
    this.inMemoryCache = {
      messages: [],
      contacts: [],
      calls: [],
      conversations: [],
      socialAccounts: [...DEFAULT_SOCIAL_ACCOUNTS]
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
        if (Array.isArray(parsed.messages)) {
          this.inMemoryCache.messages = parsed.messages;
        }
        if (Array.isArray(parsed.contacts)) {
          this.inMemoryCache.contacts = parsed.contacts;
        }
        if (Array.isArray(parsed.calls)) {
          this.inMemoryCache.calls = parsed.calls;
        }
        if (Array.isArray(parsed.conversations)) {
          this.inMemoryCache.conversations = parsed.conversations;
        }
        if (Array.isArray(parsed.socialAccounts) && parsed.socialAccounts.length > 0) {
          this.inMemoryCache.socialAccounts = parsed.socialAccounts;
        }
      } else {
        await this.persistLocalFile();
      }
    } catch (err) {
      console.warn("Storage init warning:", err);
    }

    if (mongoose.connection.readyState === 1) {
      await this.syncWithMongo();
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

  private async syncWithMongo(): Promise<void> {
    try {
      if (mongoose.connection.readyState !== 1) return;

      const socialModel = SocialAccountModel as any;
      const socialCount = await socialModel.countDocuments();
      if (socialCount === 0) {
        for (const acc of this.inMemoryCache.socialAccounts) {
          await socialModel.findOneAndUpdate(
            { accountId: acc.id },
            {
              accountId: acc.id,
              platform: acc.platform,
              name: acc.name,
              owner: acc.owner,
              username: acc.username,
              profileUrl: acc.profileUrl,
              messengerUrl: acc.messengerUrl || "",
              status: acc.status,
              unreadCount: acc.unreadCount,
              accentColor: acc.accentColor,
              lastSyncedAt: new Date(acc.lastSyncedAt)
            },
            { upsert: true }
          );
        }
      }

      // Refresh cache from MongoDB when connected
      const [msgs, contacts, calls, convs, socials] = await Promise.all([
        this.getMessages(100),
        this.getContacts(),
        (CallLogModel as any).find().sort({ createdAt: -1 }).limit(30).lean(),
        (ConversationModel as any).find().sort({ createdAt: -1 }).limit(50).lean(),
        this.getSocialAccounts()
      ]);

      this.inMemoryCache.messages = msgs;
      this.inMemoryCache.contacts = contacts;
      this.inMemoryCache.calls = calls || [];
      this.inMemoryCache.conversations = convs || [];
      if (socials.length > 0) this.inMemoryCache.socialAccounts = socials;
      await this.persistLocalFile();
    } catch (err) {
      console.warn("MongoDB sync warning:", err);
    }
  }

  public async onMongoConnected(): Promise<void> {
    await this.initStorage();
    await this.syncWithMongo();
  }

  public isMongoConnected(): boolean {
    return mongoose.connection.readyState === 1;
  }

  public getCallsCached(limit = 10): any[] {
    return this.inMemoryCache.calls.slice(0, limit);
  }

  public getConversationsCached(limit = 10): any[] {
    return this.inMemoryCache.conversations.slice(0, limit);
  }

  public getMessagesCached(limit = 50): StoredMessage[] {
    return this.inMemoryCache.messages.slice(0, limit);
  }

  public getContactsCached(): StoredContact[] {
    return this.inMemoryCache.contacts;
  }

  public async getSocialAccounts(): Promise<StoredSocialAccount[]> {
    if (mongoose.connection.readyState === 1) {
      try {
        const docs = await (SocialAccountModel as any).find().lean();
        if (docs && docs.length > 0) {
          return docs.map((d: any) => ({
            id: d.accountId || d._id.toString(),
            platform: d.platform,
            name: d.name,
            owner: d.owner || "Yeasin Munshi",
            username: d.username || "",
            profileUrl: d.profileUrl,
            messengerUrl: d.messengerUrl || "",
            status: d.status || "Linked",
            unreadCount: Number(d.unreadCount || 0),
            accentColor: d.accentColor || "#1877F2",
            lastSyncedAt: d.lastSyncedAt ? new Date(d.lastSyncedAt).toISOString() : new Date().toISOString()
          }));
        }
      } catch {}
    }
    return this.inMemoryCache.socialAccounts;
  }

  public async upsertSocialAccount(
    accountId: string,
    updates: Partial<StoredSocialAccount>
  ): Promise<StoredSocialAccount | null> {
    const idx = this.inMemoryCache.socialAccounts.findIndex((a) => a.id === accountId);
    const existing =
      idx >= 0
        ? this.inMemoryCache.socialAccounts[idx]!
        : {
            id: accountId,
            platform: updates.platform || accountId,
            name: updates.name || accountId,
            owner: updates.owner || "Yeasin Munshi",
            username: updates.username || "",
            profileUrl: updates.profileUrl || "https://www.messenger.com/",
            messengerUrl: updates.messengerUrl || "",
            status: updates.status || "Connected",
            unreadCount: 0,
            accentColor: updates.accentColor || "#0084FF",
            lastSyncedAt: new Date().toISOString()
          };

    const merged: StoredSocialAccount = {
      ...existing,
      ...updates,
      id: accountId,
      lastSyncedAt: new Date().toISOString()
    };

    if (idx >= 0) this.inMemoryCache.socialAccounts[idx] = merged;
    else this.inMemoryCache.socialAccounts.unshift(merged);

    void this.persistLocalFile();

    if (mongoose.connection.readyState === 1) {
      try {
        await (SocialAccountModel as any).findOneAndUpdate(
          { accountId },
          {
            accountId,
            platform: merged.platform,
            name: merged.name,
            owner: merged.owner,
            username: merged.username,
            profileUrl: merged.profileUrl,
            messengerUrl: merged.messengerUrl || "",
            status: merged.status,
            unreadCount: merged.unreadCount,
            accentColor: merged.accentColor,
            lastSyncedAt: new Date()
          },
          { upsert: true, new: true }
        );
      } catch {}
    }
    return merged;
  }

  public async getMessages(limit = 50): Promise<StoredMessage[]> {
    if (mongoose.connection.readyState === 1) {
      try {
        const docs = await (MessageModel as any).find().sort({ createdAt: -1 }).limit(limit).lean();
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
      } catch {}
    }
    return this.inMemoryCache.messages.slice(0, limit);
  }

  public async addMessage(msg: Omit<StoredMessage, "id" | "createdAt">): Promise<StoredMessage> {
    const duplicate = this.inMemoryCache.messages.find(
      (m) =>
        m.platform === msg.platform &&
        m.senderName === msg.senderName &&
        m.messageText === msg.messageText
    );
    if (duplicate) return duplicate;

    const newMsg: StoredMessage = {
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...msg,
      createdAt: new Date().toISOString()
    };
    this.inMemoryCache.messages.unshift(newMsg);
    void this.persistLocalFile();

    if (mongoose.connection.readyState === 1) {
      try {
        const createdDoc = await (MessageModel as any).create({
          platform: newMsg.platform,
          platformName: newMsg.platformName,
          senderName: newMsg.senderName,
          senderRole: newMsg.senderRole || "",
          messageText: newMsg.messageText,
          timeAgo: newMsg.timeAgo,
          timeShort: newMsg.timeShort,
          priority: newMsg.priority,
          read: newMsg.read
        });
        if (createdDoc?._id) newMsg.id = createdDoc._id.toString();
      } catch {}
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
      } catch {}
    }
    return true;
  }

  public async getContacts(): Promise<StoredContact[]> {
    if (mongoose.connection.readyState === 1) {
      try {
        const docs = await (ContactModel as any).find().sort({ isFavorite: -1, name: 1 }).lean();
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
      } catch {}
    }
    return this.inMemoryCache.contacts;
  }

  public async addContact(contact: Omit<StoredContact, "id" | "createdAt">): Promise<StoredContact> {
    const existing = this.inMemoryCache.contacts.find((c) => c.phone === contact.phone);
    if (existing) return existing;

    const newContact: StoredContact = {
      id: `cnt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ...contact,
      avatarLetter: contact.nameBangla ? contact.nameBangla.slice(0, 1) : contact.name.slice(0, 1),
      createdAt: new Date().toISOString()
    };
    this.inMemoryCache.contacts.push(newContact);
    void this.persistLocalFile();

    if (mongoose.connection.readyState === 1) {
      try {
        const doc = await (ContactModel as any).create({
          name: newContact.name,
          nameBangla: newContact.nameBangla,
          phone: newContact.phone,
          relationship: newContact.relationship,
          avatarLetter: newContact.avatarLetter,
          color: newContact.color,
          isFavorite: newContact.isFavorite
        });
        if (doc?._id) newContact.id = doc._id.toString();
      } catch {}
    }
    return newContact;
  }

  public async saveCallLog(call: any): Promise<void> {
    this.inMemoryCache.calls.unshift({ ...call, id: `call-${Date.now()}`, createdAt: new Date().toISOString() });
    void this.persistLocalFile();

    if (mongoose.connection.readyState === 1) {
      try {
        await (CallLogModel as any).create(call);
      } catch {}
    }
  }

  public async saveConversation(conv: any): Promise<void> {
    this.inMemoryCache.conversations.unshift({ ...conv, id: `conv-${Date.now()}`, createdAt: new Date().toISOString() });
    void this.persistLocalFile();

    if (mongoose.connection.readyState === 1) {
      try {
        await (ConversationModel as any).create(conv);
      } catch {}
    }
  }
}

export const dbStoreService = new DatabaseStoreService();
