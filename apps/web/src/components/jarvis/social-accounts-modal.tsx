"use client";

import React, { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ExternalLink,
  Facebook,
  Linkedin,
  Mail,
  MessageCircle,
  Share2,
  X,
  CheckCircle2,
  Volume2,
  Clock,
  RefreshCw,
  Link2
} from "lucide-react";
import { cyberAudio } from "./cyber-audio-engine";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onAskAccount: (query: string) => void;
}

interface SocialAccountItem {
  id: string;
  platform: string;
  name: string;
  displayName?: string;
  username: string;
  profileUrl: string;
  messengerUrl?: string;
  status: string;
  unreadCount?: number;
  accentColor?: string;
}

export default function SocialAccountsModal({
  isOpen,
  onClose,
  onAskAccount
}: Props) {
  const [activeTab, setActiveTab] = useState<"accounts" | "messages">("messages");
  const [messages, setMessages] = useState<any[]>([]);
  const [accounts, setAccounts] = useState<SocialAccountItem[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [syncingDevice, setSyncingDevice] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [messengerLinkInput, setMessengerLinkInput] = useState("https://www.messenger.com/");
  const [savingLink, setSavingLink] = useState(false);

  const loadSocialData = useCallback(() => {
    setLoadingMessages(true);
    fetch("/api/media/messages")
      .then((res) => res.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.data)) {
          const mapped = data.data.map((m: any) => ({
            id: m.id,
            platform: m.platformName || (m.platform === "whatsapp" ? "WhatsApp" : "Messenger"),
            sender: m.senderName,
            role: m.senderRole || "Contact",
            text: m.messageText,
            time: m.timeAgo || m.timeShort || "সম্প্রতি",
            color: m.platform === "linkedin" ? "#0A66C2" : m.platform === "whatsapp" ? "#25D366" : "#0084FF",
            icon: m.platform === "linkedin" ? Linkedin : m.platform === "whatsapp" ? MessageCircle : Facebook
          }));
          setMessages(mapped);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingMessages(false));

    fetch("/api/integrations/accounts")
      .then((res) => res.json())
      .then((data) => {
        if (data?.success && Array.isArray(data.data)) {
          setAccounts(data.data);
          const messengerAcc = data.data.find((a: SocialAccountItem) => a.id === "messenger");
          if (messengerAcc?.profileUrl) {
            setMessengerLinkInput(messengerAcc.profileUrl);
          }
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (isOpen) {
      setSyncNotice(null);
      loadSocialData();
    }
  }, [isOpen, loadSocialData]);

  const handleSyncFromMobile = async () => {
    setSyncingDevice(true);
    setSyncNotice(null);
    cyberAudio.playNodeClick();
    try {
      const res = await fetch("/api/media/sync-device", { method: "POST" });
      const data = await res.json();
      setSyncNotice(data.message || "সিঙ্ক সম্পন্ন হয়েছে।");
      if (data.success) {
        loadSocialData();
      }
    } catch {
      setSyncNotice("মোবাইল নোটিফিকেশন সিঙ্ক করা যায়নি।");
    } finally {
      setSyncingDevice(false);
    }
  };

  const handleSaveMessengerLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messengerLinkInput.trim()) return;
    setSavingLink(true);
    cyberAudio.playNodeClick();
    try {
      const res = await fetch("/api/integrations/accounts/messenger", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profileUrl: messengerLinkInput.trim(),
          status: "Connected"
        })
      });
      const data = await res.json();
      if (data.success) {
        setSyncNotice("আপনার আসল Messenger লিংক MongoDB-তে সংরক্ষিত হয়েছে!");
        loadSocialData();
      } else {
        setSyncNotice(data.message || "লিংক আপডেট করা যায়নি।");
      }
    } catch {
      setSyncNotice("সার্ভার (port 5000) চালু নেই—MongoDB-তে সেভ করতে সার্ভার চালু করুন।");
    } finally {
      setSavingLink(false);
    }
  };

  const resolvePlatformIcon = (platform: string) => {
    if (platform === "whatsapp") return MessageCircle;
    if (platform === "linkedin") return Linkedin;
    if (platform === "gmail") return Mail;
    return Facebook;
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          key="social-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl select-none"
        >
          <motion.div
            key="social-modal-card"
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="relative w-full max-w-3xl overflow-hidden rounded-3xl border border-violet-500/30 bg-gradient-to-b from-[#0e0c1f] via-[#0d1222] to-[#06050e] p-6 shadow-[0_0_60px_rgba(139,92,246,0.3)] text-white"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-tr from-violet-600 to-indigo-600 text-white shadow-md">
                  <Share2 size={20} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-white tracking-wide">
                      Yeasin Munshi • Messenger, WhatsApp &amp; MongoDB Vault
                    </h3>
                    <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300 border border-emerald-500/30">
                      Real DB Sync
                    </span>
                  </div>
                  <p className="text-xs text-gray-400 font-mono">
                    Real Messenger Link • Android Notification Bridge • MongoDB Inbox
                  </p>
                </div>
              </div>

              <button
                onClick={() => {
                  cyberAudio.playNodeClick();
                  onClose();
                }}
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white transition"
              >
                <X size={16} />
              </button>
            </div>

            {/* Real Messenger Link Save Bar + ADB Sync Trigger */}
            <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto] items-center rounded-2xl border border-white/10 bg-white/[0.03] p-3">
              <form onSubmit={handleSaveMessengerLink} className="flex items-center gap-2">
                <Link2 size={14} className="text-cyan-400 shrink-0" />
                <input
                  type="url"
                  value={messengerLinkInput}
                  onChange={(e) => setMessengerLinkInput(e.target.value)}
                  placeholder="https://www.messenger.com/t/... বা আপনার Messenger লিংক"
                  className="flex-1 rounded-lg bg-black/50 border border-white/15 px-2.5 py-1.5 text-xs text-white placeholder-gray-500 font-mono focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="submit"
                  disabled={savingLink}
                  className="rounded-lg bg-cyan-500/20 border border-cyan-500/40 px-3 py-1.5 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/30 transition shrink-0"
                >
                  {savingLink ? "সেভ হচ্ছে..." : "Messenger লিংক সেভ"}
                </button>
              </form>

              <button
                type="button"
                onClick={handleSyncFromMobile}
                disabled={syncingDevice}
                className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-500/20 border border-emerald-500/40 px-3 py-1.5 text-[11px] font-bold text-emerald-300 hover:bg-emerald-500/30 transition"
              >
                <RefreshCw size={12} className={syncingDevice ? "animate-spin" : ""} />
                <span>{syncingDevice ? "সিঙ্ক হচ্ছে..." : "ফোন থেকে মেসেজ সিঙ্ক"}</span>
              </button>
            </div>

            {syncNotice && (
              <div className="mt-2 rounded-xl border border-emerald-500/30 bg-emerald-950/40 px-3 py-2 text-xs text-emerald-200">
                {syncNotice}
              </div>
            )}

            {/* Tab Selector & Voice Trigger Bar */}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div className="flex items-center rounded-xl bg-white/5 border border-white/10 p-0.5 text-xs font-semibold">
                <button
                  onClick={() => {
                    cyberAudio.playNodeClick();
                    setActiveTab("messages");
                  }}
                  className={`rounded-lg px-3 py-1.5 transition ${activeTab === "messages"
                    ? "bg-violet-600 text-white font-bold shadow"
                    : "text-gray-400 hover:text-white"
                    }`}
                >
                  রিয়েল ইনবক্স বার্তা ({messages.length})
                </button>
                <button
                  onClick={() => {
                    cyberAudio.playNodeClick();
                    setActiveTab("accounts");
                  }}
                  className={`rounded-lg px-3 py-1.5 transition ${activeTab === "accounts"
                    ? "bg-violet-600 text-white font-bold shadow"
                    : "text-gray-400 hover:text-white"
                    }`}
                >
                  সংযুক্ত লিংকসমূহ ({accounts.length})
                </button>
              </div>

              <button
                onClick={() => {
                  cyberAudio.playNodeClick();
                  onAskAccount("কে কে মেসেজ দিয়েছে সব বিস্তারিত বলো");
                  onClose();
                }}
                className="flex items-center gap-1.5 rounded-xl bg-violet-600/20 border border-violet-500/30 px-3.5 py-1.5 text-xs font-bold text-violet-300 hover:bg-violet-600/30 transition shadow-sm"
              >
                <Volume2 size={13} />
                <span>ভয়েসে মেসেজ শুনুন</span>
              </button>
            </div>

            {/* Tab 1: Messages Feed (MongoDB Stream Only — Zero Dummy Data) */}
            {activeTab === "messages" && (
              <div className="mt-4 space-y-3 max-h-[340px] overflow-y-auto pr-1">
                {loadingMessages ? (
                  <div className="py-10 text-center text-xs text-emerald-400 font-mono animate-pulse">
                    MongoDB ডাটাবেস থেকে রিয়েল মেসেজ লোড হচ্ছে...
                  </div>
                ) : messages.length === 0 ? (
                  <div className="py-8 px-4 text-center text-xs text-gray-400 rounded-2xl border border-white/10 bg-white/[0.02] space-y-1.5">
                    <div className="text-gray-200 font-semibold">ডাটাবেসে এখনো কোনো রিয়েল মেসেজ আসেনি</div>
                    <p className="text-[11px] text-gray-400">
                      সব ডামি ডাটা মুছে ফেলা হয়েছে। আপনার অ্যান্ড্রয়েড ফোন কানেক্ট করে উপরে <b>&quot;ফোন থেকে মেসেজ সিঙ্ক&quot;</b> বাটনে ক্লিক করলে Messenger ও WhatsApp-এর আসল মেসেজ এখানে চলে আসবে।
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const Icon = msg.icon;
                    return (
                      <div
                        key={msg.id}
                        className="group relative flex flex-col justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition hover:border-violet-500/40 hover:bg-white/[0.06]"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div
                              className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/10 shadow-sm"
                              style={{
                                backgroundColor: `${msg.color}20`,
                                borderColor: `${msg.color}40`,
                                color: msg.color
                              }}
                            >
                              {Icon ? <Icon size={14} /> : null}
                            </div>
                            <div>
                              <span className="text-xs font-bold text-white group-hover:text-violet-200 transition">
                                {msg.sender}
                              </span>
                              <span className="ml-2 text-[10px] text-gray-400 font-mono">
                                • {msg.role}
                              </span>
                            </div>
                          </div>
                          <span className="flex items-center gap-1 text-[10px] text-gray-500 font-mono">
                            <Clock size={10} />
                            {msg.time}
                          </span>
                        </div>

                        <p className="mt-1 text-xs text-gray-300 leading-relaxed font-light pl-9">
                          &quot;{msg.text}&quot;
                        </p>

                        <div className="mt-1 pl-9 flex items-center justify-between text-[11px] pt-1.5 border-t border-white/5">
                          <span className="text-violet-300 font-medium">
                            {msg.platform}
                          </span>
                          <button
                            onClick={() => {
                              cyberAudio.playNodeClick();
                              onAskAccount(`${msg.sender} এর মেসেজ পড়ে শোনাও`);
                              onClose();
                            }}
                            className="text-cyan-400 hover:text-cyan-300 font-semibold transition"
                          >
                            লায়রাকে দিয়ে পড়ান
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {/* Tab 2: Connected Real Accounts & Messenger Links */}
            {activeTab === "accounts" && (
              <div className="mt-4 grid gap-3 sm:grid-cols-2 max-h-[340px] overflow-y-auto pr-1">
                {accounts.map((acc) => {
                  const Icon = resolvePlatformIcon(acc.platform);
                  const color = acc.accentColor || "#0084FF";
                  return (
                    <div
                      key={acc.id}
                      className="group relative flex flex-col justify-between rounded-2xl border border-white/10 bg-white/[0.03] p-3.5 transition hover:border-violet-500/40 hover:bg-white/[0.06]"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <div
                            className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 shadow-sm"
                            style={{
                              backgroundColor: `${color}20`,
                              borderColor: `${color}40`,
                              color
                            }}
                          >
                            <Icon size={16} />
                          </div>
                          <span className="flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[9px] font-bold text-emerald-300 border border-emerald-500/30">
                            <CheckCircle2 size={10} />
                            {acc.status}
                          </span>
                        </div>

                        <div className="mt-2.5">
                          <h4 className="text-xs font-bold text-white group-hover:text-violet-200 transition">
                            {acc.name}
                          </h4>
                          <p className="text-[11px] text-gray-300 font-medium">{acc.displayName || "Yeasin Munshi"}</p>
                          <p className="text-[10px] text-gray-500 font-mono truncate">{acc.profileUrl}</p>
                        </div>
                      </div>

                      <div className="mt-3 pt-2 border-t border-white/5 flex items-center justify-between text-xs">
                        <button
                          onClick={() => {
                            cyberAudio.playNodeClick();
                            onAskAccount(`${acc.name} এর মেসেজ বলো`);
                            onClose();
                          }}
                          className="text-violet-300 hover:text-white font-medium text-[11px] transition"
                        >
                          মেসেজ শুনুন
                        </button>

                        <a
                          href={acc.profileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 text-cyan-400 hover:text-cyan-300 font-semibold text-[11px] transition"
                        >
                          <span>ওপেন করুন</span>
                          <ExternalLink size={11} />
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
