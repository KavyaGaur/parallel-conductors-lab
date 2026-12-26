// Binds the compact lab-instrument HUD to physics state, audio engine, and camera presets.

export class LabUI {
  constructor(physics, audio, callbacks) {
    this.physics = physics;
    this.audio = audio;
    this.callbacks = callbacks;

    this.panel = document.getElementById("control-panel");
    this.btnCollapse = document.getElementById("btn-collapse");
    this.sliderI1 = document.getElementById("slider-i1");
    this.sliderI2 = document.getElementById("slider-i2");
    this.sliderR = document.getElementById("slider-r");
    this.valI1 = document.getElementById("val-i1");
    this.valI2 = document.getElementById("val-i2");
    this.valR = document.getElementById("val-r");
    this.btnParallel = document.getElementById("btn-parallel");
    this.btnAntiparallel = document.getElementById("btn-antiparallel");
    this.btnEnergize = document.getElementById("btn-energize");
    this.chkVectors = document.getElementById("chk-vectors");
    this.btnTheme = document.getElementById("btn-theme-toggle");
    this.chkMute = document.getElementById("chk-mute");
    this.legend = document.getElementById("vector-legend");

    this.readoutForce = document.getElementById("readout-force");
    this.readoutState = document.getElementById("readout-state");
    this.readoutTotal = document.getElementById("readout-total");
    this.camButtons = Array.from(document.querySelectorAll(".cam-btn"));

    this._bindEvents();
    this.sync();
  }

  _bindEvents() {
    this.btnCollapse.addEventListener("click", () => {
      const collapsed = this.panel.classList.toggle("collapsed");
      this.btnCollapse.setAttribute("aria-expanded", String(!collapsed));
      this.btnCollapse.textContent = collapsed ? "Controls" : "Close";
    });

    this.sliderI1.addEventListener("input", () => {
      this.physics.i1 = Number(this.sliderI1.value);
      this.sync();
    });

    this.sliderI2.addEventListener("input", () => {
      this.physics.i2 = Number(this.sliderI2.value);
      this.sync();
    });

    this.sliderR.addEventListener("input", () => {
      this.physics.separation = Number(this.sliderR.value) / 100; // cm -> m
      this.sync();
    });

    this.btnParallel.addEventListener("click", () => {
      this.callbacks.setMode("parallel");
    });

    this.btnAntiparallel.addEventListener("click", () => {
      this.callbacks.setMode("antiparallel");
    });

    const startHold = (e) => {
      e.preventDefault();
      this.callbacks.setEnergized(true);
    };
    const endHold = () => {
      this.callbacks.setEnergized(false);
    };

    this.btnEnergize.addEventListener("pointerdown", startHold);
    window.addEventListener("pointerup", endHold);
    this.btnEnergize.addEventListener("pointercancel", endHold);
    this.btnEnergize.addEventListener("keydown", (e) => {
      if (e.code === "Enter") this.callbacks.setEnergized(true);
    });
    this.btnEnergize.addEventListener("keyup", (e) => {
      if (e.code === "Enter") this.callbacks.setEnergized(false);
    });

    this.chkVectors.addEventListener("change", () => {
      this.physics.showVectors = this.chkVectors.checked;
      if (this.legend) this.legend.style.opacity = this.physics.showVectors ? "1" : "0.4";
    });

    if (this.btnTheme) {
      this.btnTheme.addEventListener("click", () => {
        const nextDark = !this.btnTheme.classList.contains("is-dark");
        this.callbacks.setDarkMode(nextDark);
      });
    }

    this.chkMute.addEventListener("change", () => {
      this.audio.setMuted(this.chkMute.checked);
    });

    this.camButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        const preset = btn.dataset.preset;
        this.camButtons.forEach((b) => b.classList.toggle("active", b === btn));
        this.callbacks.setCameraPreset(preset);
      });
    });
  }

  sync() {
    this.valI1.textContent = `${this.physics.i1.toFixed(1)} A`;
    this.valI2.textContent = `${this.physics.i2.toFixed(1)} A`;
    this.valR.textContent = `${(this.physics.separation * 100).toFixed(1)} cm`;

    const isPar = this.physics.mode === "parallel";
    this.btnParallel.classList.toggle("active", isPar);
    this.btnParallel.setAttribute("aria-pressed", String(isPar));
    this.btnAntiparallel.classList.toggle("active", !isPar);
    this.btnAntiparallel.setAttribute("aria-pressed", String(!isPar));

    this.btnEnergize.classList.toggle("energized", this.physics.energized);
    this.btnEnergize.textContent = this.physics.energized ? "Energized" : "Energize (Space)";

    this.updateReadout();
  }

  setDarkCheckbox(isDark) {
    if (this.btnTheme) {
      const dark = Boolean(isDark);
      this.btnTheme.classList.toggle("is-dark", dark);
      this.btnTheme.setAttribute("aria-checked", String(dark));
    }
  }

  updateReadout() {
    const fPerLen_mN = this.physics.forcePerLength * 1000;
    const total_mN = this.physics.totalForce * 1000;
    this.readoutForce.textContent = `${fPerLen_mN.toFixed(3)} mN/m`;
    this.readoutTotal.textContent = `${total_mN.toFixed(3)} mN`;
    this.readoutState.textContent = this.physics.mode === "parallel" ? "Attract" : "Repel";
  }
}
