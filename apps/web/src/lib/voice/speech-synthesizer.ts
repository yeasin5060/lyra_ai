export interface SynthesisOptions {
  pitch?: number;
  rate?: number;
  volume?: number;
  language?: "bn" | "en" | "auto";
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (err: unknown) => void;
}

export class SoftFemaleVoiceSynthesizer {
  private synth: SpeechSynthesis | null = null;
  private voices: SpeechSynthesisVoice[] = [];
  private audioCtx: AudioContext | null = null;
  private currentAudio: HTMLAudioElement | null = null;
  private isAudioPlaying = false;
  private activeSessionId = 0;

  constructor() {
    if (typeof window !== "undefined") {
      if ("speechSynthesis" in window) {
        this.synth = window.speechSynthesis;
        this.loadVoices();

        if (this.synth.onvoiceschanged !== undefined) {
          this.synth.onvoiceschanged = () => this.loadVoices();
        }
      }
    }
  }

  private loadVoices(): void {
    if (!this.synth) return;
    const list = this.synth.getVoices();
    if (list && list.length > 0) {
      this.voices = list;
    }
  }

  public getAvailableVoices(): SpeechSynthesisVoice[] {
    if ((!this.voices || this.voices.length === 0) && this.synth) {
      this.loadVoices();
    }
    return this.voices || [];
  }

  /**
   * Play a soft futuristic chime using Web Audio API to alert user and unblock audio context
   */
  public playChime(freq = 520, duration = 0.15): void {
    if (typeof window === "undefined") return;
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      if (!this.audioCtx) {
        this.audioCtx = new AudioCtx();
      }
      if (this.audioCtx.state === "suspended") {
        void this.audioCtx.resume();
      }

      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, this.audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.5, this.audioCtx.currentTime + duration);

      gain.gain.setValueAtTime(0.08, this.audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, this.audioCtx.currentTime + duration);

      osc.connect(gain);
      gain.connect(this.audioCtx.destination);

      osc.start();
      osc.stop(this.audioCtx.currentTime + duration);
    } catch (e) {
      // AudioContext fallback
    }
  }

  /**
   * Intelligently selects the best soft female voice.
   * If Bengali voice is not installed in the Windows OS, returns null so browser
   * can use online Bengali speech without getting silenced by an English voice engine.
   */
  public findBestVoice(lang: "bn" | "en"): { voice: SpeechSynthesisVoice | null; isNativeLang: boolean } {
    const all = this.getAvailableVoices();
    if (!all.length) return { voice: null, isNativeLang: false };

    if (lang === "bn") {
      // Look for natural high-quality Bengali voices
      const bnNaturalFemale = all.find(
        (v) =>
          v.lang.toLowerCase().startsWith("bn") &&
          (v.name.toLowerCase().includes("nabanita") ||
            v.name.toLowerCase().includes("swara") ||
            v.name.toLowerCase().includes("natural") ||
            v.name.toLowerCase().includes("sayantani") ||
            v.name.toLowerCase().includes("google") ||
            v.name.toLowerCase().includes("female"))
      );
      if (bnNaturalFemale) return { voice: bnNaturalFemale, isNativeLang: true };

      const anyBn = all.find((v) => v.lang.toLowerCase().startsWith("bn"));
      if (anyBn) return { voice: anyBn, isNativeLang: true };

      // No native Bengali voice found on this device; do NOT assign an English voice
      // to avoid breaking Bengali Unicode pronunciation in Windows speech engines.
      return { voice: null, isNativeLang: false };
    }

    // Default/English soft sweet female voice
    const preferredEnglishFemale = all.find(
      (v) =>
        v.lang.toLowerCase().startsWith("en") &&
        (v.name.includes("Zira") ||
          v.name.includes("Samantha") ||
          v.name.includes("Victoria") ||
          v.name.includes("Natural") ||
          v.name.includes("Google UK English Female") ||
          v.name.includes("Google US English") ||
          v.name.toLowerCase().includes("female"))
    );
    if (preferredEnglishFemale) return { voice: preferredEnglishFemale, isNativeLang: lang === "en" };

    const anyEn = all.find((v) => v.lang.toLowerCase().startsWith("en"));
    if (anyEn) return { voice: anyEn, isNativeLang: lang === "en" };

    return { voice: all[0] || null, isNativeLang: false };
  }

  public speak(text: string, options: SynthesisOptions = {}): void {
    if (!text || !text.trim()) {
      options.onEnd?.();
      return;
    }

    // Stop any currently playing audio or speech utterance
    this.stop();
    const sessionId = ++this.activeSessionId;

    // Play subtle soft chime to wake audio hardware
    this.playChime(640, 0.12);

    const isBengaliScript = /[\u0980-\u09FF]/.test(text);
    const lang = options.language === "bn" || isBengaliScript ? "bn" : "en";
    const { voice, isNativeLang } = this.findBestVoice(lang);

    // If text contains Bengali, prioritize high-fidelity server TTS stream for crystal-clear natural female voice
    // unless an authentic native Bengali TTS voice is already installed in the OS.
    if ((lang === "bn" || !isNativeLang) && typeof window !== "undefined") {
      try {
        // Use relative Next.js route /api/voice/tts which works seamlessly on localhost:3000
        const ttsUrl = `/api/voice/tts?text=${encodeURIComponent(text.trim())}&lang=${lang}`;

        const audio = new Audio(ttsUrl);
        audio.preload = "auto";
        this.currentAudio = audio;

        let ended = false;
        const markDone = () => {
          if (!ended) {
            ended = true;
            this.isAudioPlaying = false;
            if (this.currentAudio === audio) {
              this.currentAudio = null;
            }
            options.onEnd?.();
          }
        };

        audio.onplay = () => {
          if (this.activeSessionId !== sessionId) return;
          this.isAudioPlaying = true;
          options.onStart?.();
        };

        audio.onended = () => {
          markDone();
        };

        audio.onerror = () => {
          if (this.activeSessionId !== sessionId || ended) return;
          console.warn("Internal Next.js TTS route failed, attempting express server or Web Speech fallback");
          const backendUrl = `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"}/api/voice/tts?text=${encodeURIComponent(text.trim())}&lang=${lang}`;
          const fallbackAudio = new Audio(backendUrl);
          this.currentAudio = fallbackAudio;
          fallbackAudio.onplay = () => {
            if (this.activeSessionId !== sessionId) return;
            this.isAudioPlaying = true;
            options.onStart?.();
          };
          fallbackAudio.onended = () => {
            this.isAudioPlaying = false;
            if (this.currentAudio === fallbackAudio) this.currentAudio = null;
            if (!ended) {
              ended = true;
              options.onEnd?.();
            }
          };
          fallbackAudio.onerror = () => {
            if (this.activeSessionId !== sessionId || ended) return;
            this.speakWebSpeechFallback(text, lang, voice, options);
          };
          const fbPromise = fallbackAudio.play();
          if (fbPromise) {
            fbPromise.catch(() => {
              if (this.activeSessionId === sessionId && !ended) {
                this.speakWebSpeechFallback(text, lang, voice, options);
              }
            });
          }
        };

        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise.catch((err) => {
            if (this.activeSessionId !== sessionId || ended) return;
            console.warn("Audio autoplay blocked or error, falling back to speech synthesis:", err);
            this.speakWebSpeechFallback(text, lang, voice, options);
          });
        }
        return;
      } catch (err) {
        console.warn("Direct audio creation failed:", err);
      }
    }

    // Standard Web Speech API fallback
    this.speakWebSpeechFallback(text, lang, voice, options);
  }

  private speakWebSpeechFallback(
    text: string,
    lang: "bn" | "en",
    voice: SpeechSynthesisVoice | null,
    options: SynthesisOptions
  ): void {
    if (!this.synth && typeof window !== "undefined" && "speechSynthesis" in window) {
      this.synth = window.speechSynthesis;
    }

    if (!this.synth) {
      options.onEnd?.();
      return;
    }

    try {
      this.synth.cancel();
      if (this.synth.paused) {
        this.synth.resume();
      }
    } catch {}

    const utterance = new SpeechSynthesisUtterance(text);
    if (typeof window !== "undefined") {
      (window as any).__lyraUtterance = utterance;
    }

    const isNativeBnVoice = voice && voice.lang.toLowerCase().startsWith("bn");
    if (lang === "bn") {
      if (isNativeBnVoice) {
        utterance.voice = voice;
        utterance.lang = voice.lang;
      } else {
        // Never assign an English voice to Bengali script! Let browser handle bn-BD online
        utterance.voice = null;
        utterance.lang = "bn-BD";
      }
    } else {
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang;
      } else {
        utterance.lang = "en-US";
      }
    }

    utterance.pitch = options.pitch ?? (lang === "bn" ? 1.06 : 1.05);
    utterance.rate = options.rate ?? (lang === "bn" ? 0.92 : 0.95);
    utterance.volume = options.volume ?? 1.0;

    let hasEnded = false;
    const finish = () => {
      if (!hasEnded) {
        hasEnded = true;
        if (typeof window !== "undefined") {
          (window as any).__lyraUtterance = null;
        }
        options.onEnd?.();
      }
    };

    utterance.onstart = () => {
      options.onStart?.();
    };

    utterance.onend = () => {
      finish();
    };

    utterance.onerror = (e) => {
      console.warn("LYRA Speech utterance error:", e);
      finish();
    };

    const words = text.split(/\s+/).length;
    const maxDurationMs = Math.max(4000, words * 600);
    setTimeout(() => {
      if (!hasEnded && this.synth && !this.synth.speaking) {
        finish();
      }
    }, maxDurationMs);

    try {
      this.synth.speak(utterance);
      setTimeout(() => {
        if (this.synth && this.synth.paused) {
          this.synth.resume();
        }
      }, 50);
    } catch (err) {
      console.error("LYRA synth.speak failed:", err);
      finish();
    }
  }

  public stop(): void {
    this.activeSessionId++;
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
      } catch {}
      this.currentAudio = null;
    }
    this.isAudioPlaying = false;

    if (this.synth) {
      try {
        this.synth.cancel();
      } catch {}
    }
    if (typeof window !== "undefined") {
      (window as any).__lyraUtterance = null;
    }
  }

  public isSpeaking(): boolean {
    return this.isAudioPlaying || (this.synth ? this.synth.speaking : false);
  }
}

export const softVoiceSynthesizer = new SoftFemaleVoiceSynthesizer();
