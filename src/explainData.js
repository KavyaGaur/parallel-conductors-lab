// Complete structured CBSE Class 12 Physics Practical guided tour data.
// Every slide drives:
//   - the side-by-side translucent 2D lab-notebook panel (with crisp inline SVG diagrams)
//   - smooth 3D camera hovering target/position
//   - optional live 3D rig state (mode, current, separation, energized, vectors)
//   - synchronized narration text (plays public/tts/<id>.mp3 if generated via Gemini TTS,
//     otherwise uses built-in Web Speech API cleanly) + live caption bar.

function svgCircuitDiagrams() {
  return `
  <div class="circuit-grid">
    <div class="circuit-box">
      <div class="circuit-title">Case 1: Parallel (Attraction)</div>
      <svg viewBox="0 0 220 205" class="circuit-svg" role="img" aria-label="Parallel currents circuit diagram showing attraction">
        <!-- Battery Eliminator -->
        <rect x="14" y="138" width="76" height="44" rx="4" class="svg-body"/>
        <text x="52" y="158" text-anchor="middle" class="svg-label-sm">Battery</text>
        <text x="52" y="170" text-anchor="middle" class="svg-label-sm">Eliminator</text>
        <text x="24" y="134" class="svg-plus">+</text>
        <text x="76" y="134" class="svg-minus">−</text>
        <!-- Momentary push-button in series -->
        <line x1="90" y1="160" x2="118" y2="160" class="svg-wire"/>
        <circle cx="122" cy="160" r="3" class="svg-node"/>
        <circle cx="152" cy="160" r="3" class="svg-node"/>
        <line x1="122" y1="152" x2="152" y2="152" class="svg-switch"/>
        <line x1="137" y1="152" x2="137" y2="144" class="svg-switch"/>
        <line x1="130" y1="144" x2="144" y2="144" class="svg-switch"/>
        <text x="137" y="176" text-anchor="middle" class="svg-label-xs">Push Switch</text>
        <!-- Outer feed wires -->
        <polyline points="26,138 26,112 76,112" class="svg-wire-red"/>
        <polyline points="155,160 192,160 192,112 144,112" class="svg-wire"/>
        <!-- Top common bus (both currents go UP) -->
        <line x1="76" y1="26" x2="144" y2="26" class="svg-wire-red"/>
        <line x1="144" y1="26" x2="192" y2="26" class="svg-wire"/>
        <line x1="192" y1="26" x2="192" y2="112" class="svg-wire"/>
        <!-- Foil strips bowing INWARD -->
        <path d="M76,112 Q92,69 76,26" class="svg-foil"/>
        <path d="M144,112 Q128,69 144,26" class="svg-foil"/>
        <!-- Current arrows (both UP) -->
        <polygon points="74,64 78,64 76,55" class="svg-arrow-i"/>
        <polygon points="142,64 146,64 144,55" class="svg-arrow-i"/>
        <text x="64" y="68" class="svg-i">I₁</text>
        <text x="150" y="68" class="svg-i">I₂</text>
        <!-- Inward force arrows -->
        <line x1="88" y1="86" x2="104" y2="86" class="svg-force"/>
        <polygon points="103,82 103,90 109,86" class="svg-arrow-f"/>
        <line x1="132" y1="86" x2="116" y2="86" class="svg-force"/>
        <polygon points="117,82 117,90 111,86" class="svg-arrow-f"/>
        <text x="110" y="102" text-anchor="middle" class="svg-f">F (attract)</text>
      </svg>
    </div>

    <div class="circuit-box">
      <div class="circuit-title">Case 2: Antiparallel (Repulsion)</div>
      <svg viewBox="0 0 220 205" class="circuit-svg" role="img" aria-label="Antiparallel currents circuit diagram showing repulsion">
        <!-- Battery Eliminator -->
        <rect x="14" y="138" width="76" height="44" rx="4" class="svg-body"/>
        <text x="52" y="158" text-anchor="middle" class="svg-label-sm">Battery</text>
        <text x="52" y="170" text-anchor="middle" class="svg-label-sm">Eliminator</text>
        <text x="24" y="134" class="svg-plus">+</text>
        <text x="76" y="134" class="svg-minus">−</text>
        <!-- Momentary push-button in series -->
        <line x1="90" y1="160" x2="118" y2="160" class="svg-wire"/>
        <circle cx="122" cy="160" r="3" class="svg-node"/>
        <circle cx="152" cy="160" r="3" class="svg-node"/>
        <line x1="122" y1="152" x2="152" y2="152" class="svg-switch"/>
        <line x1="137" y1="152" x2="137" y2="144" class="svg-switch"/>
        <line x1="130" y1="144" x2="144" y2="144" class="svg-switch"/>
        <text x="137" y="176" text-anchor="middle" class="svg-label-xs">Push Switch</text>
        <!-- Series loop across top jumper (left UP, right DOWN) -->
        <polyline points="26,138 26,112 76,112" class="svg-wire-red"/>
        <line x1="76" y1="26" x2="144" y2="26" class="svg-wire-red"/>
        <polyline points="144,112 192,112 192,160 155,160" class="svg-wire"/>
        <!-- Foil strips bowing OUTWARD -->
        <path d="M76,112 Q58,69 76,26" class="svg-foil"/>
        <path d="M144,112 Q162,69 144,26" class="svg-foil"/>
        <!-- Current arrows (left UP, right DOWN) -->
        <polygon points="74,64 78,64 76,55" class="svg-arrow-i"/>
        <polygon points="142,60 146,60 144,69" class="svg-arrow-i"/>
        <text x="48" y="68" class="svg-i">I₁</text>
        <text x="164" y="68" class="svg-i">I₂</text>
        <!-- Outward force arrows -->
        <line x1="65" y1="86" x2="49" y2="86" class="svg-force"/>
        <polygon points="50,82 50,90 44,86" class="svg-arrow-f"/>
        <line x1="155" y1="86" x2="171" y2="86" class="svg-force"/>
        <polygon points="170,82 170,90 176,86" class="svg-arrow-f"/>
        <text x="110" y="102" text-anchor="middle" class="svg-f">F (repel)</text>
      </svg>
    </div>
  </div>`;
}

export const EXPLAIN_SLIDES = [
  {
    id: "01_title",
    section: "Front Matter · 1/4",
    title: "Force Between Two Parallel Current-Carrying Conductors",
    durationMs: 7500,
    camera: { pos: [0.06, 0.40, 1.06], target: [0.02, 0.23, 0.0] },
    rig: { energized: false, mode: "parallel", showVectors: true, separation: 0.045, i1: 6, i2: 6 },
    caption:
      "Welcome to our CBSE Class 12 Physics investigatory working model: Force Between Two Parallel Current-Carrying Conductors.",
    html: `
      <p class="ex-sub">CBSE Class 12 Physics Practical &amp; Investigatory Project</p>
      <div class="ex-cover-meta">
        <div><strong>Topic:</strong> Magnetic force between parallel currents</div>
        <div><strong>Chapter:</strong> Chapter 4 — Moving Charges and Magnetism</div>
        <div><strong>Submitted by:</strong> __________________</div>
        <div><strong>Class / Section:</strong> XII — ______</div>
      </div>
    `,
  },
  {
    id: "02_certificate",
    section: "Front Matter · 2/4",
    title: "Certificate",
    durationMs: 6500,
    camera: { pos: [-0.28, 0.34, 0.92], target: [-0.04, 0.22, 0.0] },
    rig: { energized: false, mode: "parallel", showVectors: false },
    caption:
      "This certificate verifies that the working model and practical report have been completed as original student work for the CBSE Class 12 Physics examination.",
    html: `
      <p class="ex-prose">
        This is to certify that <strong>__________________</strong> of Class XII has
        satisfactorily completed the Physics investigatory working model titled
        <em>“Force Between Two Parallel Current-Carrying Conductors”</em> under the
        guidance of the Physics Department during the academic session.
      </p>
      <div class="ex-sig-row">
        <span>Internal Examiner</span>
        <span>External Examiner</span>
      </div>
    `,
  },
  {
    id: "03_acknowledgement",
    section: "Front Matter · 3/4",
    title: "Acknowledgement",
    durationMs: 6000,
    camera: { pos: [0.36, 0.34, 0.88], target: [0.06, 0.20, 0.0] },
    rig: { energized: false, mode: "parallel", showVectors: false },
    caption:
      "We thank our Physics teacher, lab assistant, school administration, and parents for their guidance and support in assembling this apparatus.",
    html: `
      <p class="ex-prose">
        I express sincere gratitude to my Physics teacher and laboratory assistant for
        providing the school DC Battery Eliminator, guidance on safe low-voltage wiring,
        and continuous encouragement throughout the construction of this working model.
      </p>
    `,
  },
  {
    id: "04_index",
    section: "Front Matter · 4/4",
    title: "Index",
    durationMs: 6500,
    camera: { pos: [0.06, 0.44, 1.04], target: [0.02, 0.23, 0.0] },
    rig: { energized: false, mode: "parallel", showVectors: true },
    caption:
      "Our walkthrough covers the aim, apparatus required, Chapter 4 theory derivation, dual circuit diagrams, procedure, observations, and precautions.",
    html: `
      <ol class="ex-index">
        <li>Aim</li>
        <li>Apparatus Required</li>
        <li>Principle &amp; Theory (Ch 4 Derivation)</li>
        <li>Circuit Diagrams (Parallel &amp; Antiparallel)</li>
        <li>Procedure &amp; Observation Table</li>
        <li>Precautions &amp; Sources of Error</li>
      </ol>
    `,
  },
  {
    id: "05_aim",
    section: "Experiment Overview",
    title: "Aim",
    durationMs: 7000,
    camera: { pos: [-0.08, 0.31, 0.72], target: [-0.11, 0.25, 0.0] },
    rig: { energized: false, mode: "parallel", showVectors: true, separation: 0.045 },
    caption:
      "The aim of this project is to construct a working model demonstrating the magnetic force of attraction and repulsion between two parallel current-carrying conductors.",
    html: `
      <p class="ex-lead">
        To construct a working model demonstrating the magnetic force of
        <strong>attraction</strong> and <strong>repulsion</strong> between two parallel
        current-carrying conductors.
      </p>
    `,
  },
  {
    id: "06_apparatus_stand",
    section: "Apparatus Required",
    title: "Stand & Foil Conductors",
    durationMs: 8500,
    camera: { pos: [-0.24, 0.28, 0.56], target: [-0.11, 0.24, 0.0] },
    rig: { energized: false, mode: "parallel", showVectors: false, separation: 0.032 },
    caption:
      "First, an insulated wooden stand holds two thin aluminium foil strips, 25 to 30 centimetres long and 1 to 1.5 centimetres wide, suspended vertically with slight slack.",
    html: `
      <ul class="ex-list">
        <li><strong>Insulated wooden stand</strong> with brass binding posts &amp; cm scale</li>
        <li><strong>Two aluminium foil strips</strong> (25–30 cm long, 1–1.5 cm wide)</li>
        <li><strong>School DC Battery Eliminator</strong> (2–12 V)</li>
        <li><strong>Momentary push-button switch</strong></li>
        <li><strong>Insulated copper wires</strong> &amp; alligator clips (or DPDT toggle switch)</li>
      </ul>
    `,
  },
  {
    id: "07_apparatus_psu",
    section: "Apparatus Required",
    title: "DC Supply & Safety Switches",
    durationMs: 8000,
    camera: { pos: [0.34, 0.20, 0.44], target: [0.22, 0.08, 0.0] },
    rig: { energized: false, mode: "parallel", showVectors: false },
    caption:
      "Next, the school DC Battery Eliminator supplies 2 to 12 volts through braided insulated copper wires, controlled by a momentary push-button and a DPDT direction switch.",
    html: `
      <ul class="ex-list">
        <li><strong>Step-down Battery Eliminator:</strong> 2 V–12 V rotary knob with red (+) and black (−) 4 mm terminals</li>
        <li><strong>Momentary push-button:</strong> closes the circuit only while held down to prevent overheating</li>
        <li><strong>DPDT toggle switch:</strong> reverses current in the second strip for repulsion</li>
      </ul>
    `,
  },
  {
    id: "08_theory",
    section: "Principle & Theory · Ch 4",
    title: "Derivation & Definition of 1 Ampere",
    durationMs: 11500,
    camera: { pos: [-0.11, 0.25, 0.34], target: [-0.11, 0.25, 0.0] },
    rig: { energized: true, mode: "parallel", showVectors: true, separation: 0.042, i1: 7.5, i2: 7.5 },
    caption:
      "Wire 1 produces a magnetic field B1 equals mu-naught I1 over 2 pi r at Wire 2. That gives a force per unit length F over l equals mu-naught I1 I2 over 2 pi r.",
    html: `
      <div class="ex-eq-block">
        <div class="ex-eq-step">
          <span>Field due to Wire 1 at distance <em>r</em>:</span>
          <code>B₁ = μ₀I₁ / (2πr)</code>
        </div>
        <div class="ex-eq-step">
          <span>Force on length <em>l</em> of Wire 2:</span>
          <code>F = I₂ l B₁ sin 90°</code>
        </div>
        <div class="ex-eq-step ex-eq-highlight">
          <span>Force per unit length:</span>
          <code>F/l = μ₀I₁I₂ / (2πr)</code>
        </div>
      </div>
      <div class="ex-callout">
        <strong>CBSE Definition of 1 Ampere:</strong> One ampere is that steady current which,
        when maintained in each of two infinitely long, straight parallel conductors of
        negligible cross-section placed <strong>1 m apart</strong> in vacuum, produces a force of
        <strong>2 × 10⁻⁷ N/m</strong> on each conductor.
      </div>
    `,
  },
  {
    id: "09_circuit",
    section: "Circuit Diagram",
    title: "Parallel vs Antiparallel Wiring",
    durationMs: 9000,
    camera: { pos: [0.06, 0.44, 0.92], target: [0.04, 0.14, 0.02] },
    rig: { energized: false, mode: "parallel", showVectors: true, separation: 0.045 },
    caption:
      "In Case 1, both strips carry current in the same direction and attract. In Case 2, the top jumper reverses current in the second strip so they repel.",
    html: svgCircuitDiagrams(),
  },
  {
    id: "10_procedure_attract",
    section: "Procedure & Observation · Case 1",
    title: "Live Test: Parallel Currents",
    durationMs: 9000,
    camera: { pos: [-0.11, 0.25, 0.36], target: [-0.11, 0.25, 0.0] },
    rig: { energized: true, mode: "parallel", showVectors: true, separation: 0.036, i1: 9.0, i2: 9.0 },
    caption:
      "When we hold the momentary push switch in parallel mode, both foil strips carry current upward and visibly bow inward due to magnetic attraction.",
    html: `
      <ol class="ex-steps">
        <li>Mount both foil strips vertically 1–1.5 cm apart with slight slack.</li>
        <li>Connect the Battery Eliminator and momentary push-button in series.</li>
        <li>Wire both strips in parallel (same direction) and tap the switch briefly.</li>
        <li>Flip the DPDT toggle (or series loop) to reverse current in strip 2.</li>
        <li>Hold briefly again and record the inward or outward deflection.</li>
      </ol>
      <table class="ex-table">
        <thead><tr><th>Current Direction</th><th>Observation</th></tr></thead>
        <tbody>
          <tr class="ex-row-active"><td>Same Direction (Parallel)</td><td>Strips deflect inward (attract)</td></tr>
          <tr><td>Opposite Direction (Antiparallel)</td><td>Strips deflect outward (repel)</td></tr>
        </tbody>
      </table>
    `,
  },
  {
    id: "11_procedure_repel",
    section: "Procedure & Observation · Case 2",
    title: "Live Test: Antiparallel Currents",
    durationMs: 9000,
    camera: { pos: [-0.11, 0.25, 0.36], target: [-0.11, 0.25, 0.0] },
    rig: { energized: true, mode: "antiparallel", showVectors: true, separation: 0.036, i1: 9.0, i2: 9.0 },
    caption:
      "Flipping the DPDT toggle reverses current in the right strip. The magnetic field reverses sense, and both foil strips visibly bow outward in repulsion.",
    html: `
      <ol class="ex-steps">
        <li>Mount both foil strips vertically 1–1.5 cm apart with slight slack.</li>
        <li>Connect the Battery Eliminator and momentary push-button in series.</li>
        <li>Wire both strips in parallel (same direction) and tap the switch briefly.</li>
        <li>Flip the DPDT toggle (or series loop) to reverse current in strip 2.</li>
        <li>Hold briefly again and record the inward or outward deflection.</li>
      </ol>
      <table class="ex-table">
        <thead><tr><th>Current Direction</th><th>Observation</th></tr></thead>
        <tbody>
          <tr><td>Same Direction (Parallel)</td><td>Strips deflect inward (attract)</td></tr>
          <tr class="ex-row-active"><td>Opposite Direction (Antiparallel)</td><td>Strips deflect outward (repel)</td></tr>
        </tbody>
      </table>
    `,
  },
  {
    id: "12_precautions",
    section: "Precautions & Sources of Error",
    title: "Safe Operation & Real-World Limits",
    durationMs: 9500,
    camera: { pos: [-0.22, 0.22, 0.42], target: [-0.14, 0.08, 0.05] },
    rig: { energized: false, mode: "parallel", showVectors: false, separation: 0.032 },
    caption:
      "Always press the momentary switch only briefly so the Battery Eliminator does not overheat or trip. Keep strips slightly slack, close together, and switch off ceiling fans.",
    html: `
      <div class="ex-subhead">Precautions</div>
      <ul class="ex-list">
        <li>Press the momentary switch only briefly to prevent heating or tripping the eliminator.</li>
        <li>Keep foil strips slightly slack and 1–1.5 cm apart for clear deflection.</li>
        <li>Switch off ceiling fans and avoid drafts during the demonstration.</li>
      </ul>
      <div class="ex-subhead">Sources of Error</div>
      <ul class="ex-list">
        <li>Stray air currents deflecting the lightweight foil strips.</li>
        <li>Creases or stiffness in aluminium foil resisting smooth bowing.</li>
        <li>Loose contact resistance at alligator clips or binding posts.</li>
      </ul>
    `,
  },
];
