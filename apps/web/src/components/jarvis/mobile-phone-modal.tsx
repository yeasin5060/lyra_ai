"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Smartphone,
  PhoneCall,
  Wifi,
  Usb,
  Battery,
  Search,
  CheckCircle2,
  X,
  Signal
} from "lucide-react";
import { cyberAudio } from "./cyber-audio-engine";

export interface MobileContactItem {
  id: string;
  name: string;
  nameBangla: string;
  phone: string;
  relationship?: string;
  avatarLetter?: string;
  color?: string;
  isFavorite?: boolean;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onInitiateCall: (target: string, name?: string, phone?: string) => void;
}

export default function MobilePhoneModal({ isOpen, onClose, onInitiateCall }: Props) {
  const [contacts, setContacts] = useState<MobileContactItem[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [customNumber, setCustomNumber] = useState("");
  const [wirelessIp, setWirelessIp] = useState("192.168.");
  const [isConnecting, setIsConnecting] = useState(false);
  const [isSyncingContacts, setIsSyncingContacts] = useState(false);
  const [newContactName, setNewContactName] = useState("");
  const [newContactPhone, setNewContactPhone] = useState("");
  const [connectMessage, setConnectMessage] = useState<string | null>(null);
  const [deviceInfo, setDeviceInfo] = useState({
    model: "No Physical Phone Connected",
    status: "disconnected",
    connectionMethod: "wifi",
    batteryLevel: 0
  });

  // Fetch contacts and device status on open
  useEffect(() => {
    if (!isOpen) return;

    fetch("/api/device/contacts")
      .then((res) => res.json())
      .then((resData) => {
        if (resData?.success && Array.isArray(resData.data)) {
          setContacts(resData.data);
        }
      })
      .catch(() => {});

    fetch("/api/device/status")
      .then((res) => res.json())
      .then((resData) => {
        if (resData?.success && resData.data?.primaryDevice) {
          const dev = resData.data.primaryDevice;
          setDeviceInfo({
            model: dev.model || "Android Smartphone Bridge",
            status: dev.status || "connected",
            connectionMethod: dev.connectionMethod || "usb",
            batteryLevel: dev.batteryLevel || 94
          });
        }
      })
      .catch(() => {});
  }, [isOpen]);

  const handleWirelessConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wirelessIp || wirelessIp.length < 8) return;
    setIsConnecting(true);
    setConnectMessage(null);
    cyberAudio.playNodeClick();

    try {
      const res = await fetch("/api/device/connect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ip: wirelessIp })
      });
      const data = await res.json();
      setConnectMessage(data.message || (data.success ? "ডিভাইস ওয়্যারলেসলি কানেক্ট হয়েছে!" : "কানেকশন ব্যর্থ হয়েছে"));
    } catch {
      setConnectMessage("সার্ভারে ওয়্যারলেস রিকোয়েস্ট পাঠানো যায়নি");
    } finally {
      setIsConnecting(false);
    }
  };

  const handleSyncPhonebook = async () => {
    setIsSyncingContacts(true);
    setConnectMessage(null);
    cyberAudio.playNodeClick();
    try {
      const res = await fetch("/api/device/sync-contacts", { method: "POST" });
      const data = await res.json();
      setConnectMessage(data.message || "কন্টাক্ট সিঙ্ক সম্পন্ন।");
      if (data.success) {
        const cRes = await fetch("/api/device/contacts");
        const cData = await cRes.json();
        if (cData?.success && Array.isArray(cData.data)) setContacts(cData.data);
      }
    } catch {
      setConnectMessage("সার্ভার (port 5000) চালু নেই—কন্টাক্ট সিঙ্ক ব্যর্থ।");
    } finally {
      setIsSyncingContacts(false);
    }
  };

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContactName.trim() || !newContactPhone.trim()) return;
    cyberAudio.playNodeClick();
    try {
      const res = await fetch("/api/device/contacts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newContactName.trim(),
          nameBangla: newContactName.trim(),
          phone: newContactPhone.trim(),
          relationship: "Saved Contact"
        })
      });
      const data = await res.json();
      if (data?.success && data.data) {
        setContacts((prev) => [data.data, ...prev]);
        setNewContactName("");
        setNewContactPhone("");
        setConnectMessage("নতুন কন্টাক্ট MongoDB-তে সংরক্ষিত হয়েছে।");
      } else {
        setConnectMessage(data?.message || "কন্টাক্ট সেভ করা যায়নি।");
      }
    } catch {
      setConnectMessage("কন্টাক্ট সেভ করা যায়নি।");
    }
  };

  const handleCallContact = (contact: MobileContactItem) => {
    cyberAudio.playWakeChime();
    onInitiateCall(contact.phone, contact.nameBangla || contact.name, contact.phone);
    onClose();
  };

  const handleDirectDial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customNumber.trim()) return;
    cyberAudio.playWakeChime();
    onInitiateCall(customNumber.trim(), "ফোন ডায়াল", customNumber.trim());
    onClose();
  };

  const filteredContacts = contacts.filter((c) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;
    return (
      c.name.toLowerCase().includes(q) ||
      c.nameBangla.toLowerCase().includes(q) ||
      c.phone.includes(q) ||
      c.relationship?.toLowerCase().includes(q)
    );
  });

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-2xl select-none">
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 15 }}
          className="relative w-full max-w-3xl max-h-[90vh] overflow-hidden rounded-3xl border border-emerald-500/30 bg-[#060c08]/95 p-5 sm:p-6 shadow-[0_0_80px_rgba(16,185,129,0.25)] text-white flex flex-col justify-between"
        >
          {/* Header Bar */}
          <div className="flex items-center justify-between border-b border-white/10 pb-4 shrink-0">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 shadow-md">
                <Smartphone size={22} />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base sm:text-lg font-bold text-white tracking-wide">
                    মোবাইল ফোন কানেকশন ও কন্টাক্ট কল
                  </h3>
                  <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-300 border border-emerald-500/30">
                    ADB BRIDGE ACTIVE
                  </span>
                </div>
                <p className="text-xs text-gray-400 font-mono">
                  LYRA Mobile Hub • Android Intent Call & Phonebook Sync
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                cyberAudio.playNodeClick();
                onClose();
              }}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-gray-400 hover:text-white transition"
            >
              <X size={16} />
            </button>
          </div>

          {/* Content Body: Two Columns (Device Status & Contact Dialing) */}
          <div className="flex-1 overflow-y-auto py-4 space-y-4 pr-1 font-sans text-xs scrollbar-thin scrollbar-thumb-emerald-800">
            {/* Top Device Status Banner */}
            <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-white/[0.03] border border-emerald-500/20">
              <div className="flex items-center gap-2.5">
                <div className="h-3 w-3 rounded-full bg-emerald-400 shadow-[0_0_8px_#10b981] animate-pulse" />
                <div>
                  <div className="font-semibold text-gray-100 text-sm">{deviceInfo.model}</div>
                  <div className="text-[11px] text-emerald-400 flex items-center gap-2 font-mono">
                    <span>USB Debugging / WiFi Bridge Ready</span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Battery size={12} /> {deviceInfo.batteryLevel}%
                    </span>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Signal size={12} /> LTE/VoLTE Ready
                    </span>
                  </div>
                </div>
              </div>

              {/* Quick Wireless IP Connect */}
              <form onSubmit={handleWirelessConnect} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={wirelessIp}
                  onChange={(e) => setWirelessIp(e.target.value)}
                  placeholder="192.168.1.X"
                  className="w-32 sm:w-36 rounded-lg bg-black/60 border border-emerald-500/30 px-2.5 py-1 text-xs text-white placeholder-gray-500 font-mono focus:outline-none focus:border-emerald-400"
                />
                <button
                  type="submit"
                  disabled={isConnecting}
                  className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30 transition font-semibold text-[11px] flex items-center gap-1"
                >
                  <Wifi size={12} />
                  <span>{isConnecting ? "কানেক্ট..." : "ওয়্যারলেস ADB"}</span>
                </button>
              </form>
            </div>

            {connectMessage && (
              <div className="p-2.5 rounded-xl bg-emerald-950/40 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
                <CheckCircle2 size={14} />
                <span>{connectMessage}</span>
              </div>
            )}

            {/* Direct Dialing Box */}
            <div className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/5 space-y-2">
              <span className="text-[11px] font-semibold text-gray-300 uppercase tracking-wider block font-mono">
                সরাসরি যেকোনো নাম্বারে কল করুন:
              </span>
              <form onSubmit={handleDirectDial} className="flex gap-2">
                <input
                  type="tel"
                  value={customNumber}
                  onChange={(e) => setCustomNumber(e.target.value)}
                  placeholder="যেমন: 01712345678 বা +8801..."
                  className="flex-1 rounded-xl bg-black/70 border border-emerald-500/30 px-3.5 py-2 text-sm text-white placeholder-gray-500 font-mono focus:outline-none focus:border-emerald-400"
                />
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-black font-bold text-xs transition shadow-lg shadow-emerald-600/30 active:scale-95 cursor-pointer"
                >
                  <PhoneCall size={14} />
                  <span>কল দিন</span>
                </button>
              </form>
            </div>

            {/* Synced Contacts Phonebook */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-gray-200 flex items-center gap-2">
                  <span>মোবাইল ফোনবুক কন্টাক্টস ({filteredContacts.length})</span>
                  <button
                    type="button"
                    onClick={handleSyncPhonebook}
                    disabled={isSyncingContacts}
                    className="rounded-lg bg-cyan-500/20 border border-cyan-500/40 px-2 py-0.5 text-[10px] font-semibold text-cyan-300 hover:bg-cyan-500/30 transition"
                  >
                    {isSyncingContacts ? "সিঙ্ক হচ্ছে..." : "ফোন থেকে কন্টাক্ট সিঙ্ক"}
                  </button>
                </span>

                {/* Search Bar */}
                <div className="relative w-44 sm:w-56">
                  <Search size={13} className="absolute left-2.5 top-2.5 text-gray-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="কন্টাক্ট খুঁজুন..."
                    className="w-full pl-8 pr-2.5 py-1.5 rounded-xl bg-black/60 border border-white/10 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-400"
                  />
                </div>
              </div>

              {/* Add Real Contact to MongoDB */}
              <form onSubmit={handleSaveContact} className="flex flex-wrap gap-2">
                <input
                  type="text"
                  value={newContactName}
                  onChange={(e) => setNewContactName(e.target.value)}
                  placeholder="নাম (যেমন: কোকো)"
                  className="flex-1 min-w-[120px] rounded-xl bg-black/60 border border-white/10 px-3 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-emerald-400"
                />
                <input
                  type="tel"
                  value={newContactPhone}
                  onChange={(e) => setNewContactPhone(e.target.value)}
                  placeholder="নাম্বার (যেমন: 017...)"
                  className="flex-1 min-w-[130px] rounded-xl bg-black/60 border border-white/10 px-3 py-1.5 text-xs text-white placeholder-gray-500 font-mono focus:outline-none focus:border-emerald-400"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/30 text-xs font-semibold transition"
                >
                  + সেভ করুন
                </button>
              </form>

              {filteredContacts.length === 0 ? (
                <div className="p-4 rounded-xl border border-white/10 bg-white/[0.02] text-center text-xs text-gray-400">
                  এখনো কোনো কন্টাক্ট নেই। উপরে নাম্বার লিখে সেভ করুন অথবা ফোন কানেক্ট করে <b>&quot;ফোন থেকে কন্টাক্ট সিঙ্ক&quot;</b> বাটনে চাপুন।
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-[220px] overflow-y-auto pr-1">
                {filteredContacts.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center justify-between p-2.5 rounded-xl bg-white/[0.02] border border-white/5 hover:border-emerald-500/40 hover:bg-white/[0.04] transition group"
                  >
                    <div className="flex items-center gap-2.5 truncate">
                      <div
                        className="h-9 w-9 rounded-full flex items-center justify-center font-bold text-xs text-white shrink-0 shadow-sm"
                        style={{ backgroundColor: c.color || "#10B981" }}
                      >
                        {c.avatarLetter || c.name.slice(0, 1)}
                      </div>
                      <div className="truncate">
                        <div className="font-semibold text-gray-100 text-xs truncate">
                          {c.nameBangla || c.name}
                        </div>
                        <div className="text-[10px] text-gray-400 font-mono truncate">{c.phone}</div>
                        {c.relationship && (
                          <div className="text-[9px] text-emerald-400 font-sans">{c.relationship}</div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCallContact(c)}
                      className="h-8 px-2.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500 text-emerald-300 hover:text-black font-semibold text-xs border border-emerald-500/40 flex items-center gap-1 transition shrink-0 ml-2 cursor-pointer"
                      title="কল দিন"
                    >
                      <PhoneCall size={12} />
                      <span>কল</span>
                    </button>
                  </div>
                ))}
                </div>
              )}
            </div>

            {/* Help / Instructions for Android Mobile Connection */}
            <div className="p-3 rounded-2xl bg-emerald-950/20 border border-emerald-500/20 text-[11px] text-gray-400 space-y-1">
              <div className="font-bold text-emerald-300 flex items-center gap-1.5">
                <Usb size={13} />
                <span>আপনার মোবাইল ফোন কানেক্ট করার নিয়ম:</span>
              </div>
              <p>১. আপনার অ্যান্ড্রয়েড মোবাইলের <b>Settings &gt; Developer Options</b> থেকে <b>USB Debugging</b> চালু করে USB কেবল বা একই ওয়াইফাইতে কানেক্ট করুন।</p>
              <p>২. এরপর লায়রাকে ভয়েসে বলুন: <i>“আমার ০১৭১২৩৪৫৬৭৮ এই নাম্বারে কল দেও”</i> অথবা সেভ করা কন্টাক্টের নাম বলুন — লায়রা আপনার ফোন দিয়ে সরাসরি কল ডায়াল করে দেবে।</p>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
