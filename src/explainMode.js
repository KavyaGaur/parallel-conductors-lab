import { EXPLAIN_SLIDES } from "./explainData.js";

export class ExplainMode {
  constructor(callbacks) {
    this.callbacks = callbacks; // { applyRigState, setCameraGoal, unlockAudio }
    this.active = false;
    this.playing = false;
    this.voiceEnabled = true;
    this.index = 0;
    this.timerId = null;
    this.ttsAudio = null;
    this.usingCustomTTS = false;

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

    window.addEventListener("keydown", (e) => {
      if (!this.active) return;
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
    // Leave rig safe (de-energized) on exit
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
      // Fallback smoothly to browser Web Speech API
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
