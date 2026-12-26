import { EXPLAIN_SLIDES } from "./explainData.js";

// Guided 3D camera walkthrough with side-by-side 2D lab cards, live rig choreography,
// and captions bar. Auto-advances smoothly on each slide's timer.

export class ExplainMode {
  constructor(callbacks) {
    this.callbacks = callbacks; // { applyRigState, setCameraGoal }
    this.active = false;
    this.playing = false;
    this.index = 0;
    this.timerId = null;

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

    this._bindEvents();
  }

  _bindEvents() {
    if (this.btnOpen) this.btnOpen.addEventListener("click", () => this.open());
    if (this.btnClose) this.btnClose.addEventListener("click", () => this.close());
    if (this.btnPrev) this.btnPrev.addEventListener("click", () => this.goTo(this.index - 1));
    if (this.btnNext) this.btnNext.addEventListener("click", () => this.goTo(this.index + 1));
    if (this.btnPlay) this.btnPlay.addEventListener("click", () => this.togglePlay());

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
    this._updatePlayBtn();
    this.goTo(startIndex);
  }

  close() {
    this.active = false;
    this.playing = false;
    this._clearTimer();
    this.overlay.classList.add("hidden");
    document.body.classList.remove("explain-active");
    this.callbacks.applyRigState({ energized: false });
  }

  togglePlay() {
    this.playing = !this.playing;
    this._updatePlayBtn();
    if (this.playing) {
      this._scheduleNext(EXPLAIN_SLIDES[this.index]);
    } else {
      this._clearTimer();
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
      this._scheduleNext(slide);
    }
  }

  _clearTimer() {
    if (this.timerId !== null) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  _scheduleNext(slide) {
    this.timerId = setTimeout(() => {
      if (!this.active || !this.playing) return;
      if (this.index < EXPLAIN_SLIDES.length - 1) {
        this.goTo(this.index + 1);
      } else {
        this.playing = false;
        this._updatePlayBtn();
      }
    }, slide.durationMs);
  }
}
