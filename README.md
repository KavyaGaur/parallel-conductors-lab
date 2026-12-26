# Force Between Two Parallel Current-Carrying Conductors

Interactive 3D CBSE Class 12 Physics working model built with Three.js (r188), Bob (`.pipe` to `.glb` solid modeling), and procedural Foley SFX.

## Features

- **Physically proportioned 3D apparatus**: Walnut wooden stand with brass binding posts, bakelite sliding rail, engraved cm scale, momentary push-button switch, DPDT toggle switch, and a slate-blue step-down DC Battery Eliminator box with braided copper leads.
- **Exact Ampère force law**: `F/l = (μ₀ · I₁ · I₂) / (2π · r)` with fixed-timestep spring-damped vertex bowing on crinkled aluminium foil strips.
- **Parallel & antiparallel modes**: Click the 3D DPDT toggle lever or use the control panel to switch between attraction and repulsion.
- **Hold-to-energize circuit**: Hold the 3D red push-button, press `Space`, or use the **Energize** button to close the circuit and see the LED glow, strips bow, and vectors animate.
- **3D vector overlay**: Animated red current arrows (`I`), emerald magnetic field rings (`B`, right-hand thumb rule), and cobalt force arrows (`F/l`).
- **Light & dark modes**: Procedural fBm noise/normal/roughness PBR maps, contact AO decals, `1024×1024` PCF soft shadows, Fresnel rim light, atmospheric dust motes, HDR bloom, vignette, and ACES Filmic tone mapping.
- **Procedural audio**: Layered mechanical switch clicks, DPDT toggle snap, foil crinkle, and a seamless 50/100 Hz transformer hum loop exported to `public/sfx/`.

## Run locally

Serve the folder over HTTP (required for ES modules, GLB models, and audio):

```bash
python -m http.server 8765
```

Then open `http://localhost:8765`.
