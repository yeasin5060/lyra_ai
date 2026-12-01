"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Globe,
  Lock,
  RotateCw,
  ArrowLeft,
  ArrowRight,
  Volume2,
  VolumeX,
  ExternalLink,
  BookOpen,
  Sparkles,
  Search,
  X,
  Clock,
  FileText
} from "lucide-react";
import { cyberAudio } from "./cyber-audio-engine";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onReadAloud?: (text: string, onComplete?: () => void) => void;
  initialUrl?: string;
}

interface InspectionData {
  url: string;
  title: string;
  description: string;
  content: string;
  paragraphs: string[];
  headings: string[];
  wordCount: number;
  readingTimeMin: number;
  summaryBangla: string;
  summaryEnglish: string;
  source: string;
}

const PRESET_SITES = [
  { name: "প্রথম আলো", url: "https://www.prothomalo.com", category: "News" },
  { name: "বিবিসি বাংলা", url: "https://www.bbc.com/bengali", category: "Global" },
  { name: "গুগল নিউজ", url: "https://news.google.com", category: "Live Feed" },
  { name: "উইকিপিডিয়া", url: "https://bn.wikipedia.org", category: "Knowledge" },
  { name: "টেকক্রাঞ্চ", url: "https://techcrunch.com", category: "Tech" }
];

export default function ChromeBrowserModal({
  isOpen,
  onClose,
  onReadAloud,
  initialUrl = "https://www.prothomalo.com"
}: Props) {
  const [urlInput, setUrlInput] = useState(initialUrl);
  const [isLoading, setIsLoading] = useState(false);
  const [pageData, setPageData] = useState<InspectionData | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [activeTab, setActiveTab] = useState<"reader" | "summary" | "source">("reader");

  const handleInspect = async (targetToInspect?: string) => {
    const target = (targetToInspect || urlInput).trim();
    if (!target) return;

    setIsLoading(true);
    cyberAudio.playNodeClick();

    try {
      const res = await fetch("/api/browser/inspect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urlOrQuery: target, lang: "bn" })
      });

      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          setPageData(json.data);
          setUrlInput(json.data.url || target);
          cyberAudio.playSuccessChime();
        }
      }
    } catch (err) {
      console.error("Chrome inspector error:", err);
    } finally {
      setIsLoading(false);
    }
  };

  // Fetch page inspection on open or initial URL change
  useEffect(() => {
    if (isOpen && initialUrl) {
      setUrlInput(initialUrl);
      void handleInspect(initialUrl);
    }
    if (!isOpen) {
      setIsSpeaking(false);
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    }
  }, [isOpen, initialUrl]);

  const handleVoiceReadout = () => {
    if (!pageData) return;
    cyberAudio.playWakeChime();
    setIsSpeaking(true);

    const spokenText =
      pageData.summaryBangla ||
      `জি ইয়াসিন স্যার, ${pageData.title} পেজের বিস্তারিত তথ্য পড়ে শোনানো হচ্ছে। ${pageData.paragraphs.slice(0, 3).join(" ")}`;

    if (onReadAloud) {
      onReadAloud(spokenText, () => setIsSpeaking(false));
    } else {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(spokenText);
        utterance.lang = "bn-BD";
        utterance.rate = 1.0;
        utterance.onend = () => setIsSpeaking(false);
        utterance.onerror = () => setIsSpeaking(false);
        window.speechSynthesis.speak(utterance);
      }
    }
  };

  const handleStopVoice = () => {
    cyberAudio.playNodeClick();
    setIsSpeaking(false);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md">
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 15 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 15 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="relative flex flex-col w-full max-w-5xl h-[88vh] rounded-2xl bg-[#09110d] border border-emerald-500/30 shadow-[0_0_60px_rgba(16,185,129,0.2)] text-white overflow-hidden"
          >
            {/* 1. Chrome Tab Titlebar */}
            <div className="flex items-center justify-between px-3 pt-2 pb-1.5 bg-[#050b07] border-b border-emerald-500/20 select-none">
              <div className="flex items-center gap-2">
                {/* Windows/Chrome Traffic Dots */}
                <div className="flex items-center gap-1.5 px-1">
                  <button
                    onClick={onClose}
                    className="w-3 h-3 rounded-full bg-rose-500/80 hover:bg-rose-500 cursor-pointer transition"
                    title="Close"
                  />
                  <div className="w-3 h-3 rounded-full bg-amber-500/80" />
                  <div className="w-3 h-3 rounded-full bg-emerald-500/80" />
                </div>

                {/* Active Tab */}
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-t-lg bg-[#0d1c13] border-t border-x border-emerald-500/30 text-xs font-mono text-emerald-300 max-w-[260px] truncate">
                  <Globe size={14} className="text-emerald-400 shrink-0 animate-spin-slow" />
                  <span className="truncate">{pageData?.title || "Chrome Web Inspector"}</span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono text-emerald-400/80 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">
                  LYRA CHROME READER v2.4
                </span>
                <button
                  onClick={onClose}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* 2. Chrome Omnibox Toolbar */}
            <div className="flex items-center gap-2 px-3 py-2 bg-[#08140c] border-b border-emerald-500/20">
              <div className="flex items-center gap-1 text-gray-400">
                <button
                  type="button"
                  onClick={() => cyberAudio.playNodeClick()}
                  className="p-1 rounded hover:bg-white/10 hover:text-white transition cursor-pointer"
                  title="Back"
                >
                  <ArrowLeft size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => cyberAudio.playNodeClick()}
                  className="p-1 rounded hover:bg-white/10 hover:text-white transition cursor-pointer"
                  title="Forward"
                >
                  <ArrowRight size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => handleInspect()}
                  className={`p-1 rounded hover:bg-white/10 hover:text-white transition cursor-pointer ${
                    isLoading ? "animate-spin text-emerald-400" : ""
                  }`}
                  title="Reload"
                >
                  <RotateCw size={16} />
                </button>
              </div>

              {/* URL Address Bar Input */}
              <div className="relative flex-1 flex items-center">
                <div className="absolute left-3 flex items-center gap-1.5 text-emerald-400 font-mono text-xs">
                  <Lock size={12} />
                  <span className="hidden sm:inline text-emerald-400/70">https://</span>
                </div>
                <input
                  type="text"
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleInspect();
                  }}
                  placeholder="URL বা যেকোনো বিষয় লিখে সার্চ করুন (যেমন: prothomalo.com বা সোনার দাম)"
                  className="w-full bg-[#040905] border border-emerald-500/40 focus:border-emerald-400 rounded-full py-1.5 pl-20 sm:pl-24 pr-24 text-xs font-mono text-white placeholder-gray-500 focus:outline-none focus:ring-1 focus:ring-emerald-500 shadow-inner"
                />
                <button
                  type="button"
                  onClick={() => handleInspect()}
                  disabled={isLoading}
                  className="absolute right-1.5 px-3 py-1 rounded-full bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-bold transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  {isLoading ? <RotateCw size={12} className="animate-spin" /> : <Search size={12} />}
                  <span>{isLoading ? "পড়ছি..." : "পরিদর্শন"}</span>
                </button>
              </div>

              {/* Read Aloud Voice Button */}
              {isSpeaking ? (
                <button
                  type="button"
                  onClick={handleStopVoice}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 border border-rose-500/40 text-xs font-bold hover:bg-rose-500/30 transition cursor-pointer"
                >
                  <VolumeX size={14} className="animate-pulse" />
                  <span className="hidden sm:inline">ভয়েস থামান</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleVoiceReadout}
                  disabled={!pageData || isLoading}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-xs font-bold hover:bg-emerald-500/30 transition cursor-pointer disabled:opacity-40"
                  title="Lyra will read the entire webpage aloud in sweet Bengali"
                >
                  <Volume2 size={14} />
                  <span className="hidden sm:inline">লাইভ পড়ুন (Voice)</span>
                </button>
              )}
            </div>

            {/* 3. Preset Bookmarks Bar */}
            <div className="flex items-center gap-2 px-3 py-1.5 bg-[#050c07] border-b border-emerald-500/10 overflow-x-auto select-none no-scrollbar">
              <span className="text-[10px] font-mono text-gray-500 uppercase shrink-0">বুকমার্কস:</span>
              {PRESET_SITES.map((site) => (
                <button
                  key={site.url}
                  onClick={() => {
                    setUrlInput(site.url);
                    handleInspect(site.url);
                  }}
                  className="flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-white/[0.04] hover:bg-emerald-500/20 border border-emerald-500/20 hover:border-emerald-500/40 text-[11px] font-sans text-gray-300 hover:text-emerald-300 transition cursor-pointer shrink-0"
                >
                  <Globe size={11} className="text-emerald-400" />
                  <span>{site.name}</span>
                </button>
              ))}

              <div className="ml-auto flex items-center gap-2 shrink-0">
                {pageData && (
                  <a
                    href={pageData.url}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1 text-[11px] font-mono text-emerald-400 hover:underline"
                  >
                    <span>মূল সাইট খুলুন</span>
                    <ExternalLink size={12} />
                  </a>
                )}
              </div>
            </div>

            {/* 4. Main Body: Chrome Clean Reader Mode */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
              {isLoading ? (
                <div className="flex flex-col items-center justify-center h-full min-h-[300px] gap-3 text-emerald-400">
                  <RotateCw size={36} className="animate-spin text-emerald-500" />
                  <p className="text-sm font-mono tracking-wide animate-pulse">
                    ক্রোম ব্রাউজার পেজটি বিশ্লেষণ করছে এবং টেক্সট সংগ্রহ করছে...
                  </p>
                </div>
              ) : pageData ? (
                <div className="max-w-3xl mx-auto space-y-5">
                  {/* Article Header Card */}
                  <div className="p-4 rounded-xl bg-emerald-950/20 border border-emerald-500/30 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold">
                        {pageData.source || "Web"}
                      </span>
                      <span className="flex items-center gap-1 text-gray-400">
                        <Clock size={12} />
                        পড়ার সময়: ~{pageData.readingTimeMin} মিনিট
                      </span>
                      <span className="flex items-center gap-1 text-gray-400">
                        <FileText size={12} />
                        {pageData.wordCount}টি শব্দ
                      </span>
                      {isSpeaking && (
                        <span className="ml-auto flex items-center gap-1.5 px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px] animate-pulse">
                          <Volume2 size={12} />
                          লায়রা ভয়েস পাঠ চলছে...
                        </span>
                      )}
                    </div>

                    <h1 className="text-xl sm:text-2xl font-black text-white leading-snug">
                      {pageData.title}
                    </h1>

                    {pageData.description && (
                      <p className="text-xs sm:text-sm text-gray-300 italic border-l-2 border-emerald-500 pl-3">
                        {pageData.description}
                      </p>
                    )}
                  </div>

                  {/* Mode Tabs: রিডার ভিউ | লাইভ সারাংশ */}
                  <div className="flex items-center gap-2 border-b border-emerald-500/20 pb-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab("reader");
                        cyberAudio.playNodeClick();
                      }}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        activeTab === "reader"
                          ? "bg-emerald-500 text-black shadow-md shadow-emerald-500/30"
                          : "bg-white/[0.04] text-gray-300 hover:bg-white/[0.08]"
                      }`}
                    >
                      <BookOpen size={14} />
                      <span>সম্পূর্ণ পেজ রিডার ভিউ</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab("summary");
                        cyberAudio.playNodeClick();
                      }}
                      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        activeTab === "summary"
                          ? "bg-emerald-500 text-black shadow-md shadow-emerald-500/30"
                          : "bg-white/[0.04] text-gray-300 hover:bg-white/[0.08]"
                      }`}
                    >
                      <Sparkles size={14} />
                      <span>লায়রা স্পিচ সামারি</span>
                    </button>
                  </div>

                  {/* Tab 1: Clean Reader View */}
                  {activeTab === "reader" && (
                    <div className="space-y-4 text-sm sm:text-base leading-relaxed text-gray-200 font-sans">
                      {pageData.paragraphs.length > 0 ? (
                        pageData.paragraphs.map((paragraph, index) => (
                          <p key={index} className="bg-black/20 p-2.5 rounded-lg border border-white/[0.03]">
                            {paragraph}
                          </p>
                        ))
                      ) : (
                        <p className="text-gray-400 italic">
                          {pageData.content || "পেজের মূল টেক্সট সফলভাবে নিষ্কাশন করা হয়েছে।"}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Tab 2: Lyra Speech Summary */}
                  {activeTab === "summary" && (
                    <div className="p-4 rounded-xl bg-[#07130b] border border-emerald-500/30 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono text-emerald-400 font-bold uppercase tracking-wider">
                          লায়রার ভয়েস অডিও স্ক্রিপ্ট (বাংলা)
                        </span>
                        <button
                          type="button"
                          onClick={handleVoiceReadout}
                          className="px-2.5 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-bold transition flex items-center gap-1 cursor-pointer"
                        >
                          <Volume2 size={12} />
                          <span>শুনুন</span>
                        </button>
                      </div>

                      <div className="text-sm sm:text-base text-emerald-100 whitespace-pre-line leading-relaxed">
                        {pageData.summaryBangla}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center h-full min-h-[300px] gap-3 text-center">
                  <Globe size={48} className="text-emerald-500/60" />
                  <h3 className="text-base font-bold text-white">ক্রোম ব্রাউজার রেডি</h3>
                  <p className="text-xs text-gray-400 max-w-sm">
                    উপরে যেকোনো ওয়েবসাইটের অ্যাড্রেস (যেমন: <code className="text-emerald-400">prothomalo.com</code>)
                    বা সার্চ কিওয়ার্ড টাইপ করে এন্টার চাপুন। লায়রা পুরো পেজটি পড়ে আপনাকে শুনিয়ে দেবে।
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}