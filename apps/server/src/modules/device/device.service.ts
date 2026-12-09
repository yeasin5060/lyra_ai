import { spawn } from "node:child_process";
import path from "node:path";
import fs from "node:fs/promises";
import type { ConnectedDevice, MobileContact, CallSession } from "./device.types.js";
import { dbStoreService, type StoredMessage } from "../database/db-store.service.js";
import { isValidIPv4, sanitizePhoneNumber } from "../../security/security-guard.service.js";

const BENGALI_DIGITS: Record<string, string> = {
  "০": "0",
  "১": "1",
  "২": "2",
  "৩": "3",
  "৪": "4",
  "৫": "5",
  "৬": "6",
  "৭": "7",
  "৮": "8",
  "৯": "9"
};

/**
 * Extracts a normalized phone number from Bengali/English speech or text.
 * Handles spaces/dashes between digits (e.g. "০১৭ ১২ ৩৪ ৫৬ ৭৮" -> "01712345678").
 */
export function extractPhoneNumberFromSpeech(rawText: string): string | null {
  if (!rawText) return null;
  const ascii = rawText.replace(/[০-৯]/g, (d) => BENGALI_DIGITS[d] || d);
  // Collapse whitespace or dashes between adjacent digits
  const collapsed = ascii.replace(/(?<=\d)[\s\-]+(?=\d)/g, "");
  const bdMatch = collapsed.match(/(?:\+?88)?01[3-9]\d{8}/);
  if (bdMatch) return sanitizePhoneNumber(bdMatch[0]);

  const intlMatch = collapsed.match(/\+\d{7,15}/);
  if (intlMatch) return sanitizePhoneNumber(intlMatch[0]);

  const plainDigits = collapsed.match(/\b\d{7,15}\b/);
  if (plainDigits) return sanitizePhoneNumber(plainDigits[0]);

  return null;
}

export class DeviceService {
  private activeCall: CallSession | null = null;

  /**
   * Discovers the ADB binary path on Windows or POSIX.
   */
  public async getAdbPath(): Promise<string> {
    const candidates = [
      path.join(process.env.LOCALAPPDATA || "", "Android", "Sdk", "platform-tools", "adb.exe"),
      "adb",
      "adb.exe"
    ];

    for (const p of candidates) {
      if (!p) continue;
      try {
        if (p.includes(path.sep)) {
          await fs.access(p);
          return p;
        }
      } catch { }
    }
    return candidates[0] || "adb";
  }

  private async runAdbCommand(args: string[], timeoutMs = 6000): Promise<{ ok: boolean; stdout: string; stderr: string }> {
    const adbPath = await this.getAdbPath();
    return await new Promise((resolve) => {
      let stdout = "";
      let stderr = "";
      const child = spawn(adbPath, args, { timeout: timeoutMs });
      child.stdout.on("data", (d) => (stdout += d.toString("utf-8")));
      child.stderr.on("data", (d) => (stderr += d.toString("utf-8")));
      child.on("error", (err) => resolve({ ok: false, stdout, stderr: err.message }));
      child.on("close", (code) => resolve({ ok: code === 0, stdout, stderr }));
    });
  }

  /**
   * Retrieves list of connected Android devices via ADB.
   */
  public async getConnectedDevices(): Promise<ConnectedDevice[]> {
    const devices: ConnectedDevice[] = [];

    try {
      const { stdout } = await this.runAdbCommand(["devices", "-l"], 4000);
      const lines = stdout.split("\n");
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("List of devices") || trimmed.startsWith("*")) continue;
        const parts = trimmed.split(/\s+/);
        const deviceId = parts[0] || "android-device";
        const state = parts[1] || "offline";

        if (state === "device") {
          const modelMatch = trimmed.match(/model:(\S+)/);
          const modelName = modelMatch ? modelMatch[1]!.replace(/_/g, " ") : "Android Smartphone";
          devices.push({
            id: deviceId,
            model: modelName,
            type: deviceId.includes(":") ? "wireless" : "android-adb",
            status: "connected",
            batteryLevel: 90,
            connectionMethod: deviceId.includes(":") ? "wifi" : "usb"
          });
        }
      }
    } catch { }

    if (devices.length === 0) {
      devices.push({
        id: "lyra-mobile-bridge-standby",
        model: "No Physical Phone Connected (Pair via USB/WiFi ADB)",
        type: "web-companion",
        status: "disconnected",
        batteryLevel: 0,
        connectionMethod: "wifi"
      });
    }

    return devices;
  }

  /**
   * Connects to an Android phone wirelessly using IP address and port (default 5555).
   */
  public async connectWirelessDevice(ip: string, port = 5555): Promise<{ success: boolean; message: string }> {
    const cleanIp = ip.trim();
    const numericPort = Number(port);
    if (!isValidIPv4(cleanIp) || !Number.isInteger(numericPort) || numericPort < 1 || numericPort > 65535) {
      return {
        success: false,
        message: "Security Policy: Invalid IPv4 address or port (must be 1-65535)."
      };
    }

    const res = await this.runAdbCommand(["connect", `${cleanIp}:${numericPort}`], 6000);
    const success = res.ok && (res.stdout.includes("connected to") || res.stdout.includes("already connected"));
    return {
      success,
      message: res.stdout.trim() || res.stderr.trim() || (success ? "মোবাইল ওয়্যারলেসলি কানেক্ট হয়েছে" : "ফোনের সাথে কানেকশন টাইমআউট হয়েছে")
    };
  }

  /**
   * Syncs real contacts directly from the connected Android phone's phonebook via ADB.
   */
  public async syncContactsFromAdb(): Promise<{ success: boolean; importedCount: number; message: string }> {
    const devices = await this.getConnectedDevices();
    const hasPhone = devices.some((d) => d.status === "connected");
    if (!hasPhone) {
      return {
        success: false,
        importedCount: 0,
        message: "কোনো ফিজিক্যাল অ্যান্ড্রয়েড মোবাইল কানেক্টেড নেই। আগে USB বা ওয়্যারলেস ADB কানেক্ট করুন।"
      };
    }

    const res = await this.runAdbCommand(
      ["shell", "content", "query", "--uri", "content://com.android.contacts/data/phones", "--projection", "display_name:data1"],
      8000
    );

    if (!res.ok || !res.stdout) {
      return {
        success: false,
        importedCount: 0,
        message: "ফোনের কন্টাক্ট পড়া যায়নি (USB Debugging ও Contact পারমিশন নিশ্চিত করুন)।"
      };
    }

    let importedCount = 0;
    const rows = res.stdout.split(/\r?\n/);
    for (const row of rows) {
      const nameMatch = row.match(/display_name=([^,]+?)(?:,\s*data1=|$)/);
      const phoneMatch = row.match(/data1=(.+)$/);
      if (!nameMatch || !phoneMatch) continue;

      const rawName = nameMatch[1]!.trim();
      const safePhone = sanitizePhoneNumber(phoneMatch[1]!.trim());
      if (!rawName || rawName === "NULL" || !safePhone) continue;

      await dbStoreService.addContact({
        name: rawName,
        nameBangla: rawName,
        phone: safePhone,
        relationship: "Mobile Synced",
        color: "#10B981",
        isFavorite: false
      });
      importedCount++;
    }

    return {
      success: true,
      importedCount,
      message:
        importedCount > 0
          ? `আপনার মোবাইল থেকে ${importedCount}টি রিয়েল কন্টাক্ট ডাটাবেসে সিঙ্ক করা হয়েছে।`
          : "ফোনে কোনো নতুন কন্টাক্ট পাওয়া যায়নি।"
    };
  }

  /**
   * Reads real incoming Messenger, WhatsApp & social notifications from connected Android phone via ADB.
   */
  public async syncNotificationsFromAdb(): Promise<{ success: boolean; syncedCount: number; messages: StoredMessage[]; message: string }> {
    const devices = await this.getConnectedDevices();
    const hasPhone = devices.some((d) => d.status === "connected");
    if (!hasPhone) {
      return {
        success: false,
        syncedCount: 0,
        messages: [],
        message: "Messenger ও WhatsApp নোটিফিকেশন পড়তে আপনার অ্যান্ড্রয়েড মোবাইলটি USB বা ওয়্যারলেস ADB-তে কানেক্ট করুন।"
      };
    }

    const res = await this.runAdbCommand(["shell", "dumpsys", "notification", "--noredact"], 8000);
    if (!res.ok || !res.stdout) {
      return {
        success: false,
        syncedCount: 0,
        messages: [],
        message: "অ্যান্ড্রয়েড নোটিফিকেশন স্ট্রিম পাওয়া যায়নি।"
      };
    }

    const blocks = res.stdout.split(/NotificationRecord\(/);
    const parsedMessages: StoredMessage[] = [];

    const pkgMap: Record<string, { platform: string; platformName: string }> = {
      "com.facebook.orca": { platform: "messenger", platformName: "Messenger" },
      "com.facebook.mlite": { platform: "messenger", platformName: "Messenger Lite" },
      "com.whatsapp": { platform: "whatsapp", platformName: "WhatsApp" },
      "com.whatsapp.w4b": { platform: "whatsapp", platformName: "WhatsApp Business" },
      "com.facebook.katana": { platform: "facebook", platformName: "Facebook" },
      "com.linkedin.android": { platform: "linkedin", platformName: "LinkedIn" },
      "com.google.android.gm": { platform: "gmail", platformName: "Gmail" }
    };

    for (const block of blocks) {
      const pkgMatch = block.match(/pkg=([a-zA-Z0-9._]+)/);
      const pkg = pkgMatch?.[1];
      if (!pkg || !pkgMap[pkg]) continue;

      const titleMatch = block.match(/android\.title=(?:String\s*\(|)?([^\n\)]+)/);
      const textMatch = block.match(/android\.text=(?:String\s*\(|)?([^\n\)]+)/);
      const senderName = titleMatch?.[1]?.replace(/^"|"$/g, "").trim();
      const messageText = textMatch?.[1]?.replace(/^"|"$/g, "").trim();

      if (!senderName || !messageText || senderName === "null" || messageText === "null") continue;
      if (/checking for new messages|chat heads active|অনলাইনে|running/i.test(messageText)) continue;

      const meta = pkgMap[pkg]!;
      const saved = await dbStoreService.addMessage({
        platform: meta.platform,
        platformName: meta.platformName,
        senderName,
        senderRole: "Real Notification",
        messageText,
        timeAgo: "এইমাত্র",
        timeShort: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        priority: "high",
        read: false
      });
      parsedMessages.push(saved);
    }

    return {
      success: true,
      syncedCount: parsedMessages.length,
      messages: parsedMessages,
      message:
        parsedMessages.length > 0
          ? `আপনার মোবাইল থেকে Messenger/WhatsApp-এর ${parsedMessages.length}টি রিয়েল মেসেজ ডাটাবেসে সংরক্ষিত হয়েছে।`
          : "এই মুহূর্তে ফোনের নোটিফিকেশনে নতুন কোনো Messenger/WhatsApp মেসেজ নেই।"
    };
  }

  /**
   * Returns full phonebook contact list from MongoDB / database store.
   */
  public getContacts(): MobileContact[] {
    const list = dbStoreService.getContactsCached();
    return list.map((c) => ({
      id: c.id,
      name: c.name,
      nameBangla: c.nameBangla,
      phone: c.phone,
      relationship: c.relationship,
      avatarLetter: c.avatarLetter,
      color: c.color,
      isFavorite: c.isFavorite
    }));
  }

  public async getContactsAsync(): Promise<MobileContact[]> {
    const list = await dbStoreService.getContacts();
    return list.map((c) => ({
      id: c.id,
      name: c.name,
      nameBangla: c.nameBangla,
      phone: c.phone,
      relationship: c.relationship,
      avatarLetter: c.avatarLetter,
      color: c.color,
      isFavorite: c.isFavorite
    }));
  }

  /**
   * Finds a real saved contact by name, Bangla name, phone, or relationship.
   */
  public findContact(query: string): MobileContact | undefined {
    const clean = query.toLowerCase().trim();
    if (!clean) return undefined;

    const list = this.getContacts();
    const extractedNum = extractPhoneNumberFromSpeech(clean);
    const cleanDigits = extractedNum ? extractedNum.replace(/\D/g, "") : clean.replace(/\D/g, "");

    return list.find((c) => {
      const nameLower = c.name.toLowerCase();
      const bnLower = c.nameBangla.toLowerCase();
      const nameMatch =
        nameLower.includes(clean) || (nameLower.length >= 2 && clean.includes(nameLower));
      const bnMatch =
        bnLower.includes(clean) || (bnLower.length >= 2 && clean.includes(bnLower));
      const phoneMatch =
        cleanDigits.length >= 3 && c.phone.replace(/\D/g, "").includes(cleanDigits);
      const relLower = c.relationship?.toLowerCase() || "";
      const relMatch =
        Boolean(relLower) &&
        (relLower.includes(clean) || (relLower.length >= 3 && clean.includes(relLower)));
      return nameMatch || bnMatch || phoneMatch || relMatch;
    });
  }

  public async findContactAsync(query: string): Promise<MobileContact | undefined> {
    const list = await this.getContactsAsync();
    const clean = query.toLowerCase().trim();
    if (!clean) return undefined;

    const extractedNum = extractPhoneNumberFromSpeech(clean);
    const cleanDigits = extractedNum ? extractedNum.replace(/\D/g, "") : clean.replace(/\D/g, "");

    return list.find((c) => {
      const nameLower = c.name.toLowerCase();
      const bnLower = c.nameBangla.toLowerCase();
      const nameMatch =
        nameLower.includes(clean) || (nameLower.length >= 2 && clean.includes(nameLower));
      const bnMatch =
        bnLower.includes(clean) || (bnLower.length >= 2 && clean.includes(bnLower));
      const phoneMatch =
        cleanDigits.length >= 3 && c.phone.replace(/\D/g, "").includes(cleanDigits);
      const relLower = c.relationship?.toLowerCase() || "";
      const relMatch =
        Boolean(relLower) &&
        (relLower.includes(clean) || (relLower.length >= 3 && clean.includes(relLower)));
      return nameMatch || bnMatch || phoneMatch || relMatch;
    });
  }

  /**
   * Adds or updates a contact in MongoDB / database store.
   */
  public async addContact(contact: Omit<MobileContact, "id">): Promise<MobileContact> {
    const stored = await dbStoreService.addContact({
      name: contact.name,
      nameBangla: contact.nameBangla || contact.name,
      phone: contact.phone,
      relationship: contact.relationship,
      color: contact.color || "#10B981",
      isFavorite: contact.isFavorite ?? false
    });

    return {
      id: stored.id,
      name: stored.name,
      nameBangla: stored.nameBangla,
      phone: stored.phone,
      relationship: stored.relationship,
      avatarLetter: stored.avatarLetter,
      color: stored.color,
      isFavorite: stored.isFavorite
    };
  }

  /**
   * Initiates a real phone call to ANY spoken phone number or saved DB contact via connected ADB device.
   */
  public async initiateCall(target: string): Promise<CallSession> {
    const rawNumber = extractPhoneNumberFromSpeech(target);
    const matchedContact = await this.findContactAsync(target);

    if (!matchedContact && !rawNumber) {
      throw new Error(
        `"${target}" নামে কোনো সেভ করা কন্টাক্ট বা বৈধ ফোন নাম্বার পাওয়া যায়নি। দয়া করে সঠিক নাম্বার বলুন অথবা মোবাইল থেকে কন্টাক্ট সিঙ্ক করুন।`
      );
    }

    const contactName = matchedContact
      ? matchedContact.nameBangla || matchedContact.name
      : rawNumber!;
    const candidatePhone = rawNumber || matchedContact!.phone;
    const safePhone = sanitizePhoneNumber(candidatePhone);
    if (!safePhone) {
      throw new Error("Security Policy: Invalid or unsafe phone number format.");
    }
    const phoneNumber = safePhone;

    const devices = await this.getConnectedDevices();
    const hasAdbDevice = devices.some((d) => d.status === "connected");

    let method: "adb-call" | "adb-dial" | "web-bridge" = "web-bridge";
    let message = "";

    if (hasAdbDevice) {
      const callRes = await this.runAdbCommand(
        ["shell", "am", "start", "-a", "android.intent.action.CALL", "-d", `tel:${phoneNumber}`],
        5000
      );

      if (callRes.ok) {
        method = "adb-call";
        message = `আপনার সংযুক্ত অ্যান্ড্রয়েড মোবাইল দিয়ে ${contactName} (${phoneNumber}) নাম্বারে সরাসরি কল দেওয়া হচ্ছে।`;
      } else {
        await this.runAdbCommand(
          ["shell", "am", "start", "-a", "android.intent.action.DIAL", "-d", `tel:${phoneNumber}`],
          5000
        );
        method = "adb-dial";
        message = `আপনার সংযুক্ত ফোনের ডায়লারে ${contactName} (${phoneNumber}) লোড করা হয়েছে।`;
      }
    } else {
      method = "web-bridge";
      message = `নম্বর প্রস্তুত: ${contactName} (${phoneNumber})। ফিজিক্যাল ফোনে কল দিতে আপনার মোবাইলটি USB বা ওয়্যারলেস ADB-তে কানেক্ট করুন।`;
    }

    const session: CallSession = {
      id: `call-${Date.now()}`,
      caller: "ইয়াসিন স্যার",
      contactName,
      phoneNumber,
      status: "connected",
      startedAt: new Date().toISOString(),
      method,
      message
    };

    this.activeCall = session;
    void dbStoreService.saveCallLog(session);
    return session;
  }

  /**
   * Ends active call via ADB keyevent or web bridge.
   */
  public async endCall(): Promise<{ success: boolean; message: string }> {
    try {
      await this.runAdbCommand(["shell", "input", "keyevent", "KEYCODE_ENDCALL"], 3000);
    } catch { }

    this.activeCall = null;
    return { success: true, message: "কল সমাপ্ত করা হয়েছে।" };
  }

  public getActiveCall(): CallSession | null {
    return this.activeCall;
  }
}

export const deviceService = new DeviceService();
