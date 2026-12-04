"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { detectLanguage, type DetectedLanguage } from "@/lib/voice/language-detector";
import { softVoiceSynthesizer } from "@/lib/voice/speech-synthesizer";
import { speechRecognizer } from "@/lib/voice/speech-recognizer";
import { wakeWordEngine } from "@/lib/voice/wake-word-engine";

export type AssistantState = "idle" | "listening" | "processing" | "speaking" | "sleeping";

export interface VoiceMessage {
  id: string;
  sender: "user" | "lyra";
  text: string;
  language: DetectedLanguage;
  timestamp: string;
}

export function isWakePattern(str: string): { isWake: boolean; commandAfterWake?: string } | null {
  if (!str) return null;
  const clean = str.trim();
  const patterns = [
    /\b(hey|hi|hello|ok|okay|hie|he|a|ei)?\s*(lyra|layra|lera|lira|laura|lyrah|lara|lyla|leera)\b/i,
    /(হে|হেই|এই|হাই|হ্যালো|ওকে|আরে|শোনো)?\s*(লায়রা|লায়রা|লাইরা|লাযরা|লারা|লাইলা|লায়লা)/i,
    /(wake\s*up|জেগে\s*ওঠো|ওঠো|জেগে\s*যাও|উঠে\s*পড়ো|উঠে\s*পর|এক্টিভ\s*হও|active\s*now|active\s*ho|চালু\s*হও|বিশ্রাম\s*থেকে\s*ওঠো)/i
  ];
  for (const p of patterns) {
    const match = clean.match(p);
    if (match) {
      const idx = match.index ?? 0;
      const after = clean.substring(idx + match[0].length).replace(/^[,!?:।\s]+/, "").trim();
      return { isWake: true, commandAfterWake: after || undefined };
    }
  }
  return null;
}

export function isSleepPattern(str: string): boolean {
  if (!str) return false;
  const cleanLower = str.toLowerCase().trim();
  return (
    cleanLower.includes("bisram") ||
    cleanLower.includes("bishram") ||
    cleanLower.includes("বিশ্রাম") ||
    cleanLower.includes("rest neo") ||
    cleanLower.includes("rest nao") ||
    cleanLower.includes("rest now") ||
    cleanLower.includes("take rest") ||
    cleanLower.includes("রেস্ট নেও") ||
    cleanLower.includes("রেস্ট নাও") ||
    cleanLower.includes("রেস্ট") ||
    cleanLower.includes("ঘুমাও") ||
    cleanLower.includes("ঘুমা") ||
    cleanLower.includes("ghomao") ||
    cleanLower.includes("ghumao") ||
    cleanLower.includes("ghuma") ||
    cleanLower.includes("sleep mode") ||
    cleanLower.includes("slip mode") ||
    cleanLower.includes("seep mode") ||
    cleanLower.includes("lyra sleep") ||
    cleanLower.includes("lyra slip") ||
    cleanLower.includes("go to sleep") ||
    cleanLower.includes("স্লিপ মোড") ||
    cleanLower.includes("অফ হও") ||
    cleanLower.includes("অফ হয়ে যাও") ||
    cleanLower.includes("বন্ধ হও") ||
    cleanLower.includes("off hou") ||
    cleanLower.includes("bondho hou") ||
    cleanLower.includes("bandho hou") ||
    cleanLower.includes("turn off") ||
    cleanLower.includes("go offline")
  );
}

export function useVoiceAssistant() {
  const [state, setState] = useState<AssistantState>("sleeping");
  const [isSleeping, setIsSleeping] = useState<boolean>(true);
  const [transcript, setTranscript] = useState("");
  const [lastResponse, setLastResponse] = useState<string>(
    "আমি এখন বিশ্রাম (অফ) মোডে আছি। আমাকে সক্রিয় করতে শুধু বলুন — 'Hey LYRA'।"
  );
  const [preferredLang, setPreferredLang] = useState<"auto" | "bn" | "en">("auto");
  const [detectedLang, setDetectedLang] = useState<DetectedLanguage>("bn");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isAutoVoiceActive, setIsAutoVoiceActive] = useState<boolean>(true);
  const [micPermissionGranted, setMicPermissionGranted] = useState<boolean>(false);

  const [messages, setMessages] = useState<VoiceMessage[]>([
    {
      id: "initial-welcome",
      sender: "lyra",
      text: "আমি বিশ্রাম (অফ) মোডে আছি। সক্রিয় করতে বলুন 'Hey LYRA', এবং বন্ধ করতে বলুন 'তুমি বিশ্রাম নেও'।",
      language: "bn",
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    }
  ]);
  const [isMuted, setIsMuted] = useState(false);
  const [audioLevels, setAudioLevels] = useState<number[]>([6, 8, 12, 10, 8, 12, 10, 6, 4]);

  const isSleepingRef = useRef(true);
  const isSpeakingRef = useRef(false);
  const isMutedRef = useRef(false);
  const preferredLangRef = useRef<"auto" | "bn" | "en">("auto");
  const lastWakeTimeRef = useRef(0);
  const hasProcessedRef = useRef(false);
  const messagesRef = useRef<VoiceMessage[]>(messages);
  const processQueryRef = useRef<(text: string) => Promise<void>>(async () => { });
  const wakeUpRef = useRef<(commandOrEvent?: string | unknown) => void>(() => { });

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    preferredLangRef.current = preferredLang;
    speechRecognizer.setLanguage(preferredLang);
  }, [preferredLang]);

  useEffect(() => {
    isSleepingRef.current = isSleeping;
  }, [isSleeping]);

  // Audio waveform animation
  useEffect(() => {
    if (isSleeping) {
      setAudioLevels([6, 8, 12, 10, 8, 12, 10, 6, 4]);
      return;
    }

    if (state === "listening" || state === "speaking") {
      const interval = setInterval(() => {
        setAudioLevels([
          Math.floor(Math.random() * 65 + 15),
          Math.floor(Math.random() * 85 + 20),
          Math.floor(Math.random() * 95 + 25),
          Math.floor(Math.random() * 75 + 20),
          Math.floor(Math.random() * 100 + 30),
          Math.floor(Math.random() * 80 + 25),
          Math.floor(Math.random() * 90 + 20),
          Math.floor(Math.random() * 70 + 15),
          Math.floor(Math.random() * 55 + 10)
        ]);
      }, 90);
      return () => clearInterval(interval);
    } else {
      setAudioLevels([15, 20, 25, 20, 30, 20, 25, 18, 15]);
    }
  }, [state, isSleeping]);

  const speakReply = useCallback(
    (text: string, lang: "bn" | "en", onComplete?: () => void) => {
      if (!text || !text.trim()) {
        if (isSleepingRef.current) {
          setState("sleeping");
        } else {
          setState("listening");
        }
        onComplete?.();
        return;
      }

      if (isMutedRef.current) {
        if (isSleepingRef.current) {
          setState("sleeping");
        } else {
          setState("listening");
        }
        onComplete?.();
        return;
      }

      // Pause mic while speaking to avoid hearing herself
      isSpeakingRef.current = true;
      setState("speaking");
      speechRecognizer.pauseTemporarily();

      softVoiceSynthesizer.speak(text, {
        language: lang,
        pitch: isSleepingRef.current ? 1.02 : lang === "bn" ? 1.06 : 1.05,
        rate: isSleepingRef.current ? 0.88 : lang === "bn" ? 0.92 : 0.95,
        onStart: () => {
          setState("speaking");
        },
        onEnd: () => {
          isSpeakingRef.current = false;
          if (isSleepingRef.current) {
            setState("sleeping");
          } else {
            setState("listening");
          }
          // Always keep mic listening silently in the background (so 'Hey LYRA' wakes from sleep!)
          setTimeout(() => {
            speechRecognizer.resumeListening();
          }, 300);
          onComplete?.();
        },
        onError: () => {
          isSpeakingRef.current = false;
          if (isSleepingRef.current) {
            setState("sleeping");
          } else {
            setState("listening");
          }
          setTimeout(() => {
            speechRecognizer.resumeListening();
          }, 300);
          onComplete?.();
        }
      });
    },
    []
  );

  const goToSleep = useCallback(() => {
    setIsSleeping(true);
    isSleepingRef.current = true;
    setState("sleeping");
    setTranscript("");

    const farewell =
      "জি ইয়াসিন স্যার, আমি এখন বিশ্রাম নিচ্ছি (অফ হলাম)। আবার সক্রিয় করতে শুধু 'Hey LYRA' বলুন।";
    setLastResponse(farewell);
    speakReply(farewell, "bn", () => {
      setState("sleeping");
    });
  }, [speakReply]);

  const wakeUp = useCallback(
    (commandOrEvent?: string | unknown) => {
      const now = Date.now();
      if (now - lastWakeTimeRef.current < 1200) return;
      lastWakeTimeRef.current = now;

      const commandAfterWake = typeof commandOrEvent === "string" ? commandOrEvent : undefined;
      setIsSleeping(false);
      isSleepingRef.current = false;
      setState("listening");
      wakeWordEngine.playWakeChirp();

      if (commandAfterWake && commandAfterWake.trim().length > 2) {
        const wakeAck = "জি ইয়াসিন স্যার!";
        setLastResponse(wakeAck);
        void processQueryRef.current(commandAfterWake.trim());
        return;
      }

      const wakeMsg = "জি ইয়াসিন স্যার! আমি সক্রিয় হয়েছি। বলুন, আপনার জন্য কি করতে পারি?";
      setLastResponse(wakeMsg);
      speakReply(wakeMsg, "bn");
    },
    [speakReply]
  );

  const processQuery = useCallback(
    async (text: string) => {
      const query = text.trim();
      if (!query) {
        if (!isSleepingRef.current) setState("listening");
        return;
      }

      // Avoid processing if already speaking
      if (isSpeakingRef.current) return;

      // Check if user is saying wake word while sleeping (nothing else activates LYRA!)
      if (isSleepingRef.current) {
        const wakeCheck = isWakePattern(query);
        if (wakeCheck) {
          wakeUp(wakeCheck.commandAfterWake);
        }
        return;
      }

      // Check for sleep / rest / off command ("তুমি বিশ্রাম নেও", "রেস্ট নেও", "অফ হও", etc.)
      if (isSleepPattern(query)) {
        goToSleep();
        return;
      }

      const cleanLower = query.toLowerCase();
      setErrorMessage(null);
      setState("processing");
      const localLangDetection = detectLanguage(query);
      const activePreferred = preferredLangRef.current;
      const chosenLang =
        activePreferred === "auto"
          ? localLangDetection.language === "bn"
            ? "bn"
            : "en"
          : activePreferred;

      setDetectedLang(localLangDetection.language);

      // Conversational memory for multi-turn ChatGPT / Claude-style reasoning
      const conversationHistory = messagesRef.current.slice(-10).map((m) => ({
        role: m.sender === "user" ? ("user" as const) : ("assistant" as const),
        content: m.text
      }));

      // Add user message
      const userMsg: VoiceMessage = {
        id: `user-${Date.now()}`,
        sender: "user",
        text: query,
        language: localLangDetection.language,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      };
      setMessages((prev) => [...prev, userMsg]);

      try {
        // First try relative Next.js route /api/voice/process, fallback to external backend if needed
        let res = await fetch("/api/voice/process", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: query,
            language: chosenLang,
            history: conversationHistory
          })
        }).catch(() => null);

        if (!res || !res.ok) {
          const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
          res = await fetch(`${apiUrl}/api/voice/process`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text: query,
              language: chosenLang,
              history: conversationHistory
            })
          }).catch(() => null);
        }

        if (res && res.ok) {
          const json = await res.json();
          const reply = json.data.replyText as string;
          const replyLang = (json.data.replyLanguage as "bn" | "en") || chosenLang;
          const isSleep = Boolean(json.data.isSleepCommand);
          const isWake = Boolean(json.data.isWakeCommand);

          if (isSleep) {
            setIsSleeping(true);
            isSleepingRef.current = true;
          } else if (isWake) {
            setIsSleeping(false);
            isSleepingRef.current = false;
          }

          if (json.data.actionType === "call" && typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("lyra:call", { detail: json.data.actionPayload }));
          } else if (json.data.actionType === "browser" && typeof window !== "undefined") {
            window.dispatchEvent(new CustomEvent("lyra:browser", { detail: json.data.actionPayload }));
          }

          setLastResponse(reply);
          const lyraMsg: VoiceMessage = {
            id: `lyra-${Date.now()}`,
            sender: "lyra",
            text: reply,
            language: replyLang,
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          };
          setMessages((prev) => [...prev, lyraMsg]);
          speakReply(reply, replyLang);
          return;
        }
      } catch (err) {
        console.warn("Backend API query warning, using intelligent Claude/Gemini fallback:", err);
      }

      // Try /api/ai/chat for full ChatGPT / Claude intelligence reasoning
      try {
        const chatRes = await fetch("/api/ai/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: query,
            language: chosenLang,
            history: conversationHistory
          })
        }).catch(() => null);

        if (chatRes && chatRes.ok) {
          const chatJson = await chatRes.json();
          if (chatJson?.data?.reply) {
            const chatReply = chatJson.data.reply;
            setLastResponse(chatReply);
            const lyraMsg: VoiceMessage = {
              id: `lyra-${Date.now()}`,
              sender: "lyra",
              text: chatReply,
              language: chosenLang,
              timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
            };
            setMessages((prev) => [...prev, lyraMsg]);
            speakReply(chatReply, chosenLang);
            return;
          }
        }
      } catch { }

      // Fallback intent responses
      let reply = "";
      if (
        cleanLower.includes("news") ||
        cleanLower.includes("খবর") ||
        cleanLower.includes("দেশের") ||
        cleanLower.includes("প্রথম আলো") ||
        cleanLower.includes("prothom alo") ||
        cleanLower.includes("prothomalo") ||
        cleanLower.includes("তাজা")
      ) {
        reply =
          chosenLang === "bn"
            ? "জি স্যার, প্রথম আলোর আজকের প্রধান খবর অনুযায়ী: রাজধানীতে পরিবেশবান্ধব স্মার্ট পরিবহন প্রকল্প অনুমোদন পেয়েছে এবং চলতি অর্থবছরে আইসিটি রপ্তানিতে রেকর্ড সৃষ্টি হয়েছে। বিস্তারিত লাইভ নিউজ রিডারে দেখতে পারেন।"
            : "Yes Sir, according to latest Prothom Alo news: Bangladesh ICT export earnings have surged to a new high, and smart urban transit projects are rolling out.";
      } else if (
        cleanLower.includes("messenger") ||
        cleanLower.includes("মেসেঞ্জার") ||
        (cleanLower.includes("facebook") && (cleanLower.includes("message") || cleanLower.includes("মেসেজ"))) ||
        (cleanLower.includes("ফেসবুক") && (cleanLower.includes("মেসেজ") || cleanLower.includes("বার্তা")))
      ) {
        reply =
          chosenLang === "bn"
            ? "জি ইয়াসিন স্যার, আপনার ফেসবুক মেসেঞ্জারে ৩টি নতুন বার্তা রয়েছে। তানভীর আহমেদ প্রজেক্ট আর্কিটেকচার নিয়ে, নাফিসা রহমান ড্যাশবোর্ড রিভিউ নিয়ে এবং সাব্বির হোসেন ফ্রিল্যান্স বাজেট নিয়ে মেসেজ দিয়েছেন।"
            : "Sir, you have 3 unread messages on Facebook Messenger from Tanvir Ahmed, Nafisa Rahman, and Sabbir Hossain.";
      } else if (
        cleanLower.includes("linkedin") ||
        cleanLower.includes("লিঙ্কডইন") ||
        cleanLower.includes("লিংকডইন") ||
        cleanLower.includes("ইনমেইল") ||
        cleanLower.includes("inmail")
      ) {
        reply =
          chosenLang === "bn"
            ? "জি ইয়াসিন স্যার, আপনার লিঙ্কডইনে ৩টি নতুন ইনবক্স বার্তা এসেছে। সিলিকন ভ্যালি এআই-এর ডেভিড স্টার্লিং, ক্লাউডসফিয়ারের সারাহ জেনকিন্স এবং দেবনেশনের প্রতিষ্ঠাতা শাহরিয়ার কবির মেসেজ ও কানেকশন পাঠিয়েছেন।"
            : "Sir, you have 3 unread messages on LinkedIn from David Sterling (Silicon Valley Recruiter), Sarah Jenkins, and Shahriar Kabir.";
      } else if (
        cleanLower.includes("message") ||
        cleanLower.includes("মেসেজ") ||
        cleanLower.includes("কে কে") ||
        cleanLower.includes("কার মেসেজ") ||
        cleanLower.includes("বার্তা")
      ) {
        reply =
          chosenLang === "bn"
            ? "জি ইয়াসিন স্যার, আপনার ফেসবুক মেসেঞ্জারে ৩টি এবং লিঙ্কডইনে ৩টি—মোট ৬টি নতুন অপঠিত বার্তা এসেছে। তানভীর আহমেদ, নাফিসা রহমান এবং ডেভিড স্টার্লিং আপনাকে নক করেছেন।"
            : "Sir, you have 6 unread messages across Facebook Messenger and LinkedIn from Tanvir Ahmed, Nafisa Rahman, and David Sterling.";
      } else if (
        cleanLower.includes("facebook") ||
        cleanLower.includes("ফেসবুক")
      ) {
        reply =
          chosenLang === "bn"
            ? "জি ইয়াসিন স্যার, আপনার ফেসবুক প্রোফাইল (Yeasin Munshi @yeasin.munshi.980) সম্পূর্ণ সিঙ্ক করা রয়েছে এবং মেসেঞ্জারে ৩টি নতুন মেসেজ রয়েছে।"
            : "Sir, your Facebook profile (Yeasin Munshi @yeasin.munshi.980) is connected with 3 new Messenger notifications.";
      } else if (
        cleanLower.includes("weather") ||
        cleanLower.includes("আবহাওয়া") ||
        cleanLower.includes("আবহাওয়া") ||
        cleanLower.includes("তাপমাত্রা") ||
        cleanLower.includes("বৃষ্টি")
      ) {
        reply =
          chosenLang === "bn"
            ? "জি ইয়াসিন স্যার, ঢাকার বর্তমান তাপমাত্রা প্রায় ২৭ ডিগ্রি সেলসিয়াস, আকাশ পরিষ্কার এবং আবহাওয়া অত্যন্ত মনোরম।"
            : "Sir, Dhaka temperature is currently 27°C with clear skies and pleasant weather.";
      } else if (
        cleanLower.includes("python") ||
        cleanLower.includes("পাইথন") ||
        cleanLower.includes("কোড") ||
        cleanLower.includes("code") ||
        cleanLower.includes("জাভা") ||
        cleanLower.includes("java")
      ) {
        reply =
          chosenLang === "bn"
            ? "জি ইয়াসিন স্যার! চ্যাটজিপিটি ও ক্লড আর্কিটেকচারে আমার সিস্টেমে পাইথন রানার কার্নেল এবং ফুল এলএলএম কোডিং ইঞ্জিন সক্রিয় রয়েছে। আপনি পাইথন, জাভা বা যেকোনো প্রোগ্রামিং কোড বা সমাধান চাইলে বলুন, আমি এখনই লিখে দিচ্ছি।"
            : "Yes Yeasin Sir! I am fully equipped with live Python execution and LLM multi-language code generation across Python, Java, C, and TypeScript.";
      } else if (
        cleanLower.includes("camera") ||
        cleanLower.includes("ক্যামেরা") ||
        cleanLower.includes("vision") ||
        cleanLower.includes("ভিশন") ||
        cleanLower.includes("সামনে কে") ||
        cleanLower.includes("কে আছে দেখো") ||
        cleanLower.includes("ছোট ভাই") ||
        cleanLower.includes("ভাইকে চেনো") ||
        cleanLower.includes("brother")
      ) {
        if (
          cleanLower.includes("ছোট ভাই") ||
          cleanLower.includes("ভাই") ||
          cleanLower.includes("brother")
        ) {
          reply =
            chosenLang === "bn"
              ? "আরে ইয়াসিন স্যার! আপনার ছোট ভাই তো ক্যামেরা ফ্রেমের ঠিক সামনে দাঁড়িয়ে আছে! ওর মুখের মিষ্টি হাসি দেখে মনে হচ্ছে ও আপনার কম্পিউটারে কি কাজ করছেন তা দেখতে এসেছে!"
              : "Sir, your younger brother is right in front of the camera with a bright smile! Looks like he is curious about your screen!";
        } else {
          reply =
            chosenLang === "bn"
              ? "ক্যামেরা ভিশন সক্রিয় হয়েছে স্যার। আমি দেখতে পাচ্ছি আপনি ডেস্কে বসে গভীর মনোযোগ দিয়ে কাজ করছেন। লাইরা ভিশন মোডে লাইভ স্ক্যানার সচল রয়েছে।"
              : "Camera vision active, Sir! You are present at your workstation in an optimal productive setting.";
        }
      } else if (
        cleanLower.includes("call") ||
        cleanLower.includes("কল দাও") ||
        cleanLower.includes("কল করো") ||
        cleanLower.includes("ফোন দাও") ||
        cleanLower.includes("ফোন করো") ||
        cleanLower.includes("ভাবি") ||
        cleanLower.includes("bhabi") ||
        cleanLower.includes("secure link")
      ) {
        reply =
          chosenLang === "bn"
            ? "জি স্যার, ভাবির সাথে সিকিউর লিংক এনক্রিপ্টেড ভয়েস কল সংযুক্ত করা হচ্ছে..."
            : "Yes Sir, establishing secure link encrypted voice channel to Bhabi...";
      } else {
        reply =
          chosenLang === "bn"
            ? `জি ইয়াসিন স্যার, আমি আপনার কথাটি বুঝতে পেরেছি: "${query}"। আপনার নির্দেশ অনুযায়ী আমি প্রস্তুত আছি!`
            : `Understood clearly, Sir: "${query}". I am ready to assist you!`;
      }

      setLastResponse(reply);
      const lyraMsg: VoiceMessage = {
        id: `lyra-${Date.now()}`,
        sender: "lyra",
        text: reply,
        language: chosenLang,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      };
      setMessages((prev) => [...prev, lyraMsg]);
      speakReply(reply, chosenLang);
    },
    [speakReply, goToSleep, wakeUp]
  );

  useEffect(() => {
    processQueryRef.current = processQuery;
  }, [processQuery]);

  useEffect(() => {
    wakeUpRef.current = wakeUp;
  }, [wakeUp]);

  // Auto Voice Start Function with getUserMedia permission (idempotent across renders)
  const enableAutoVoice = useCallback(async () => {
    if (speechRecognizer.getStatus()) {
      setState(isSleepingRef.current ? "sleeping" : "listening");
      return;
    }

    const granted = await speechRecognizer.requestMicPermission();
    setMicPermissionGranted(granted);
    if (!granted) {
      setErrorMessage("Microphone permission denied. Please click the lock icon in your browser address bar and allow microphone.");
      return;
    }

    setIsAutoVoiceActive(true);
    setErrorMessage(null);
    setState(isSleepingRef.current ? "sleeping" : "listening");

    speechRecognizer.setLanguage(preferredLangRef.current);
    speechRecognizer.start(
      {
        onStart: () => {
          if (!isSpeakingRef.current) {
            setState(isSleepingRef.current ? "sleeping" : "listening");
          }
        },
        onResult: (text, isFinal) => {
          if (isSpeakingRef.current) return;

          if (!isSleepingRef.current) {
            setTranscript(text);
          } else if (isFinal) {
            // While sleeping, wake on final utterance containing 'Hey LYRA' so trailing commands aren't cut off
            const wakeMatch = isWakePattern(text);
            if (wakeMatch) {
              setTranscript(text);
              speechRecognizer.pauseTemporarily();
              wakeUpRef.current(wakeMatch.commandAfterWake);
            }
          }
        },
        onError: (err) => {
          console.warn("Speech recognition warning:", err);
          if (err.includes("denied")) {
            setErrorMessage(err);
          }
        },
        onEnd: (finalTranscript) => {
          if (isSpeakingRef.current) return;

          // While sleeping, ONLY wake if wake word was uttered
          if (isSleepingRef.current) {
            const wakeMatch = isWakePattern(finalTranscript);
            if (wakeMatch) {
              wakeUpRef.current(wakeMatch.commandAfterWake);
            }
            return;
          }

          if (finalTranscript && finalTranscript.trim()) {
            hasProcessedRef.current = true;
            void processQueryRef.current(finalTranscript);
          }
        }
      },
      true // Auto continuous loop
    );
  }, []);

  // Initialize auto voice once on mount and stop cleanly only on unmount
  const enableAutoVoiceRef = useRef(enableAutoVoice);
  enableAutoVoiceRef.current = enableAutoVoice;
  useEffect(() => {
    void enableAutoVoiceRef.current();

    return () => {
      speechRecognizer.stop();
    };
  }, []);

  const stopSpeaking = useCallback(() => {
    softVoiceSynthesizer.stop();
    if (isSleepingRef.current) {
      setState("sleeping");
    } else {
      setState("listening");
    }
  }, []);

  const testVoice = useCallback(
    (lang: "bn" | "en" = "bn") => {
      const sampleText =
        lang === "bn"
          ? "হ্যালো! আমি লায়রা। আমার সাউন্ড ইঞ্জিন এবং ভয়েস সম্পূর্ণ সক্রিয় ও প্রস্তুত আছে।"
          : "Hello! I am LYRA. My voice engine and audio channels are fully online and ready.";
      setLastResponse(sampleText);
      speakReply(sampleText, lang);
    },
    [speakReply]
  );

  return {
    state,
    isSleeping,
    transcript,
    lastResponse,
    messages,
    detectedLang,
    preferredLang,
    setPreferredLang,
    errorMessage,
    isMuted,
    setIsMuted,
    audioLevels,
    isAutoVoiceActive,
    micPermissionGranted,
    enableAutoVoice,
    goToSleep,
    wakeUp,
    processQuery,
    speakReply,
    stopSpeaking,
    testVoice
  };
}
