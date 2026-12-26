import { EXPLAIN_SLIDES } from "./explainData.js";

const STORAGE_KEY = "gemini_tts_api_key";
const STORAGE_VOICE = "gemini_tts_voice";

// Wraps 16-bit mono PCM bytes from Gemini TTS into a playable WAV Blob URL
function pcmBase64ToWavUrl(base64Pcm, sampleRate = 24000) {
  const binary = atob(base64Pcm);
  const pcmLen = binary.length;
  const buffer = new ArrayBuffer(44 + pcmLen);
  const view = new DataView(buffer);

  const writeStr = (off, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(off + i, str.charCodeAt(i));
  };

  writeStr(0, "RIFF");
  view.setUint32(4, 36 + pcmLen, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);           // PCM chunk size
  view.setUint16(20, 1, true);            // PCM format
  view.setUint16(22, 1, true);            // mono
  view.setUint32(24, sampleRate, true);   // sample rate
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);            // block align
  view.setUint16(34, 16, true);           // bits per sample
  writeStr(36, "data");
  view.setUint32(40, pcmLen, true);

  for (let i = 0; i < pcmLen; i++) view.setUint8(44 + i, binary.charCodeAt(i));
  return URL.createObjectURL(new Blob([buffer], { type: "audio/wav" }));
}

export class ExplainMode {
  constructor(callbacks) {
    this.callbacks = callbacks; // { applyRigState, setCameraGoal, unlockAudio }
    this.active = false;
    this.playing = false;
    this.voiceEnabled = true;
    this.index = 0;
    this.timerId = null;
    this.ttsAudio = null;
    this.ttsCache = new Map(); // key: `${voice}:${slide.id}` -> blob URL

    this.apiKey = "";
    this.voiceName = "Kore";
    try {
      this.apiKey = localStorage.getItem(STORAGE_KEY) || "";
      this.voiceName = localStorage.getItem(STORAGE_VOICE) || "Kore";
    } catch {
      // ignore storage restriction
    }

    this.overlay = document.getElementById("explain-overlay");
    this.sectionEl = document.getElementById("explain-section");
    this.titleEl = document.getElementById("explain-title");
    this.bodyEl = document.getElementById("explain-body");
    this.captionEl = document.getElementById("explain-caption");
    this.progressEl = document.getElementById("explain-progress");
    this.counterEl = document.getElementById("explain-counter");
    this.btnOpen = document.getElementById("btn-explain");
    this.btnClose = document.getElementById("explain-close");
    this.btnPrev = document.getElementById("explain-prev");
    this.btnNext = document.getElementById("explain-next");
    this.btnPlay = document.getElementById("explain-play");
    this.btnVoice = document.getElementById("explain-voice");

    this.btnTts = document.getElementById("explain-tts-btn");
    this.ttsPopover = document.getElementById("explain-tts-popover");
    this.ttsKeyInput = document.getElementById("tts-api-key");
    this.ttsVoiceSelect = document.getElementById("tts-voice-select");
    this.ttsSaveBtn = document.getElementById("tts-save-btn");

    if (this.ttsKeyInput && this.apiKey) this.ttsKeyInput.value = this.apiKey;
    if (this.ttsVoiceSelect) this.ttsVoiceSelect.value = this.voiceName;

    this._bindEvents();
  }

  _bindEvents() {
    if (this.btnOpen) this.btnOpen.addEventListener("click", () => this.open());
    if (this.btnClose) this.btnClose.addEventListener("click", () => this.close());
    if (this.btnPrev) this.btnPrev.addEventListener("click", () => this.goTo(this.index - 1));
    if (this.btnNext) this.btnNext.addEventListener("click", () => this.goTo(this.index + 1));
    if (this.btnPlay) this.btnPlay.addEventListener("click", () => this.togglePlay());
    if (this.btnVoice) {
      this.btnVoice.addEventListener("click", () => {
        this.voiceEnabled = !this.voiceEnabled;
        this.btnVoice.textContent = this.voiceEnabled ? "Voice On" : "Voice Off";
        this.btnVoice.setAttribute("aria-pressed", String(this.voiceEnabled));
        if (!this.voiceEnabled) this._stopSpeech();
        else if (this.active && this.playing) this._speakSlide(EXPLAIN_SLIDES[this.index]);
      });
    }

    if (this.btnTts && this.ttsPopover) {
      this.btnTts.addEventListener("click", () => {
        const hidden = this.ttsPopover.classList.toggle("hidden");
        this.btnTts.setAttribute("aria-expanded", String(!hidden));
      });
    }

    if (this.ttsSaveBtn) {
      this.ttsSaveBtn.addEventListener("click", () => {
        this.apiKey = (this.ttsKeyInput?.value || "").trim();
        this.voiceName = this.ttsVoiceSelect?.value || "Kore";
        try {
          if (this.apiKey) localStorage.setItem(STORAGE_KEY, this.apiKey);
          else localStorage.removeItem(STORAGE_KEY);
          localStorage.setItem(STORAGE_VOICE, this.voiceName);
        } catch {
          // ignore
        }
        this.ttsPopover?.classList.add("hidden");
        this.btnTts?.setAttribute("aria-expanded", "false");
        if (this.active && this.playing && this.voiceEnabled) {
          this._stopSpeech();
          this._speakSlide(EXPLAIN_SLIDES[this.index]);
        }
      });
    }

    window.addEventListener("keydown", (e) => {
      if (!this.active) return;
      if (document.activeElement?.tagName === "INPUT" || document.activeElement?.tagName === "SELECT") return;
      if (e.key === "Escape") this.close();
      else if (e.key === "ArrowRight") this.goTo(this.index + 1);
      else if (e.key === "ArrowLeft") this.goTo(this.index - 1);
    });
  }

  open(startIndex = 0) {
    this.active = true;
    this.playing = true;
    this.overlay.classList.remove("hidden");
    document.body.classList.add("explain-active");
    if (this.callbacks.unlockAudio) this.callbacks.unlockAudio();
    this._updatePlayBtn();
    this.goTo(startIndex);
  }

  close() {
    this.active = false;
    this.playing = false;
    this._clearTimer();
    this._stopSpeech();
    this.overlay.classList.add("hidden");
    document.body.classList.remove("explain-active");
    this.callbacks.applyRigState({ energized: false });
  }

  togglePlay() {
    this.playing = !this.playing;
    this._updatePlayBtn();
    if (this.playing) {
      this._scheduleNextOrSpeak(EXPLAIN_SLIDES[this.index]);
    } else {
      this._clearTimer();
      this._stopSpeech();
    }
  }

  _updatePlayBtn() {
    if (this.btnPlay) {
      this.btnPlay.textContent = this.playing ? "Pause" : "Play";
      this.btnPlay.setAttribute("aria-pressed", String(this.playing));
    }
  }

  goTo(nextIdx) {
    const total = EXPLAIN_SLIDES.length;
    const clamped = ((nextIdx % total) + total) % total;
    this.index = clamped;
    this._clearTimer();
    this._stopSpeech();

    const slide = EXPLAIN_SLIDES[clamped];
    this.sectionEl.textContent = slide.section;
    this.titleEl.textContent = slide.title;
    this.bodyEl.innerHTML = slide.html;
    this.captionEl.textContent = slide.caption;
    this.counterEl.textContent = `${clamped + 1} / ${total}`;
    this.progressEl.style.width = `${((clamped + 1) / total) * 100}%`;

    this.callbacks.setCameraGoal(slide.camera.pos, slide.camera.target);
    if (slide.rig) this.callbacks.applyRigState(slide.rig);

    if (this.playing) {
      this._scheduleNextOrSpeak(slide);
    }
  }

  _clearTimer() {
    if (this.timerId !== null) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  _stopSpeech() {
    if (this.ttsAudio) {
      this.ttsAudio.pause();
      this.ttsAudio.currentTime = 0;
      this.ttsAudio = null;
    }
    if ("speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore
      }
    }
  }

  _scheduleNextOrSpeak(slide) {
    if (!this.voiceEnabled) {
      this.timerId = setTimeout(() => {
        if (this.active && this.playing && this.index < EXPLAIN_SLIDES.length - 1) {
          this.goTo(this.index + 1);
        } else if (this.index === EXPLAIN_SLIDES.length - 1) {
          this.playing = false;
          this._updatePlayBtn();
        }
      }, slide.durationMs);
      return;
    }

    this._speakSlide(slide);
  }

  async _fetchGeminiTtsUrl(slide) {
    const cacheKey = `${this.voiceName}:${slide.id}`;
    if (this.ttsCache.has(cacheKey)) return this.ttsCache.get(cacheKey);

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent?key=${encodeURIComponent(this.apiKey)}`;
    const body = {
      contents: [{ parts: [{ text: slide.caption }] }],
      generationConfig: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: this.voiceName,
            },
          },
        },
      },
    };

    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Gemini TTS HTTP ${res.status}`);

    const data = await res.json();
    const inline = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    if (!inline?.data) throw new Error("No audio data returned by Gemini TTS");

    const mime = inline.mimeType || "";
    let url;
    if (mime.includes("wav") || mime.includes("mp3") || mime.includes("mpeg")) {
      const bin = atob(inline.data);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      url = URL.createObjectURL(new Blob([bytes], { type: mime }));
    } else {
      const rateMatch = mime.match(/rate=(\d+)/);
      const rate = rateMatch ? Number(rateMatch[1]) : 24000;
      url = pcmBase64ToWavUrl(inline.data, rate);
    }

    this.ttsCache.set(cacheKey, url);
    return url;
  }

  async _speakSlide(slide) {
    const advance = () => {
      if (!this.active || !this.playing) return;
      this.timerId = setTimeout(() => {
        if (!this.active || !this.playing) return;
        if (this.index < EXPLAIN_SLIDES.length - 1) {
          this.goTo(this.index + 1);
        } else {
          this.playing = false;
          this._updatePlayBtn();
        }
      }, 650);
    };

    // 1. Prefer pre-generated Gemini TTS clip if present in public/tts/
    const candidate = `public/tts/${slide.id}.mp3`;
    try {
      const head = await fetch(candidate, { method: "HEAD" });
      if (head.ok && this.active && this.playing) {
        const audio = new Audio(candidate);
        this.ttsAudio = audio;
        audio.onended = advance;
        audio.onerror = () => this._fallbackWebSpeech(slide.caption, advance);
        await audio.play();
        return;
      }
    } catch {
      // continue to live Gemini TTS or Web Speech fallback
    }

    // 2. Live Gemini TTS if the user configured an API key
    if (this.apiKey && this.active && this.playing) {
      try {
        const url = await this._fetchGeminiTtsUrl(slide);
        if (!this.active || !this.playing) return;
        const audio = new Audio(url);
        this.ttsAudio = audio;
        audio.onended = advance;
        audio.onerror = () => this._fallbackWebSpeech(slide.caption, advance);
        await audio.play();
        return;
      } catch (err) {
        console.warn("Gemini TTS fallback to Web Speech:", err);
      }
    }

    if (!this.active || !this.playing) return;
    this._fallbackWebSpeech(slide.caption, advance);
  }

  _fallbackWebSpeech(text, onDone) {
    if (!("speechSynthesis" in window)) {
      this.timerId = setTimeout(onDone, 6500);
      return;
    }
    try {
      const utter = new SpeechSynthesisUtterance(text);
      utter.rate = 0.96;
      utter.pitch = 1.0;
      const voices = window.speechSynthesis.getVoices();
      const preferred =
        voices.find((v) => /en-IN/i.test(v.lang)) ||
        voices.find((v) => /en-GB|en-US/i.test(v.lang));
      if (preferred) utter.voice = preferred;
      utter.onend = onDone;
      utter.onerror = () => {
        this.timerId = setTimeout(onDone, 6500);
      };
      window.speechSynthesis.speak(utter);
    } catch {
      this.timerId = setTimeout(onDone, 6500);
    }
  }
}
