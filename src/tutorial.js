// Lightweight skippable showcase tutorial ("What does what").
// Shows on first visit (persisted via localStorage) and can be replayed from Settings.

const STORAGE_KEY = "lab_tutorial_done";

const STEPS = [
  {
    title: "Aluminium Foil Conductors",
    text: "Drag either foil strip (or its brass binding post) left or right along the X axis to change separation r.",
    focus: "foil_left",
    camera: { pos: [-0.11, 0.28, 0.42], target: [-0.11, 0.25, 0.0] },
  },
  {
    title: "Momentary Push-Button",
    text: "Click and hold the red switch (or hold Space) to energize the circuit briefly.",
    focus: "push_button",
    camera: { pos: [-0.26, 0.16, 0.26], target: [-0.215, 0.048, 0.064] },
  },
  {
    title: "DPDT Direction Toggle",
    text: "Click the toggle lever to flip between Parallel (attract) and Antiparallel (repel).",
    focus: "dpdt_toggle",
    camera: { pos: [0.06, 0.16, 0.26], target: [-0.005, 0.048, 0.064] },
  },
  {
    title: "Battery Eliminator Dial",
    text: "Drag the rotary dial left/right or up/down to change voltage and current (1–12 A).",
    focus: "voltage_dial",
    camera: { pos: [0.24, 0.13, 0.26], target: [0.26, 0.07, 0.06] },
  },
  {
    title: "Free Camera & Explain Mode",
    text: "Drag to orbit, right-drag to pan, scroll to zoom, or press Explain for the guided CBSE walkthrough.",
    focus: null,
    camera: { pos: [0.06, 0.40, 1.04], target: [0.04, 0.23, 0.0] },
  },
];

export class ShowcaseTutorial {
  constructor(callbacks) {
    this.callbacks = callbacks; // { setCameraGoal, setHoveredControl }
    this.active = false;
    this.index = 0;

    this.el = document.getElementById("tutorial-toast");
    this.stepEl = document.getElementById("tutorial-step");
    this.titleEl = document.getElementById("tutorial-title");
    this.textEl = document.getElementById("tutorial-text");
    this.btnSkip = document.getElementById("tutorial-skip");
    this.btnNext = document.getElementById("tutorial-next");
    this.btnReplay = document.getElementById("btn-replay-tutorial");

    this._bindEvents();
  }

  _bindEvents() {
    if (this.btnSkip) this.btnSkip.addEventListener("click", () => this.finish());
    if (this.btnNext) {
      this.btnNext.addEventListener("click", () => {
        if (this.index < STEPS.length - 1) this.goTo(this.index + 1);
        else this.finish();
      });
    }
    if (this.btnReplay) {
      this.btnReplay.addEventListener("click", () => {
        this.start();
      });
    }
  }

  maybeStartFirstVisit() {
    try {
      if (localStorage.getItem(STORAGE_KEY) === "1") return;
    } catch {
      // ignore storage errors
    }
    this.start();
  }

  start() {
    if (!this.el) return;
    this.active = true;
    this.el.classList.remove("hidden");
    this.goTo(0);
  }

  goTo(idx) {
    this.index = idx;
    const step = STEPS[idx];
    this.stepEl.textContent = `${idx + 1} / ${STEPS.length}`;
    this.titleEl.textContent = step.title;
    this.textEl.textContent = step.text;
    this.btnNext.textContent = idx === STEPS.length - 1 ? "Done" : "Next";

    this.callbacks.setCameraGoal(step.camera.pos, step.camera.target);
    this.callbacks.setHoveredControl(step.focus);
  }

  finish() {
    this.active = false;
    if (this.el) this.el.classList.add("hidden");
    this.callbacks.setHoveredControl(null);
    this.callbacks.setCameraGoal(STEPS[STEPS.length - 1].camera.pos, STEPS[STEPS.length - 1].camera.target);
    try {
      localStorage.setItem(STORAGE_KEY, "1");
    } catch {
      // ignore storage errors
    }
  }
}
