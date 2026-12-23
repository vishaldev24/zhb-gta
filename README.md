# ZHB GTA — Zaheerabad 3D Open-World Explorer

Interactive **3D Digital Twin & GTA-style open-world explorer** for **Zaheerabad, Telangana, India** (`17.681°N, 77.6155°E`), built from real **OpenStreetMap** data, modeled in **Blender 4.5**, and powered by **React + Vite + TypeScript + Three.js**.

## Features
- **Real Zaheerabad Layout (`2.36 km × 2.16 km`):** Exact stitched OSM road & railway polylines for **NH-65 (Mumbai–Hyderabad Highway)** and the **Vikarabad–Bidar Railway (`ZB`) corridor**, seamlessly set inside a 16 km × 16 km **Deccan Plateau horizon** with rolling hills and agricultural fields.
- **Playable GTA Mode (`Car` & `Bike`):**
  - Switch live between a sporty **Car** and a leaning **Street Motorcycle** (`V` or dock toggle).
  - **`W`/`A`/`S`/`D`** (or Arrow keys) Drive · **`Shift`** Turbo Boost · **`Space`** Handbrake Drift · **`H`** Horn · **Drag** Camera Look · **`Esc`** Exit to Orbit.
  - Circular **radar minimap**, live **`KM/H` speedometer**, and dynamic FOV speed boost.
- **Living City & Landmarks:**
  - **28 animated vehicles** (cars, green-yellow Telangana auto-rickshaws, TGSRTC buses, trucks) locked onto the real NH-65 dual carriageways.
  - **8-car Express Passenger Train** gliding dead-center on the real railway track past **Zahirabad Railway Station (`ZB`)**.
  - **78 articulated walking pedestrians** strolling along sidewalks and residential streets.
  - **56 real named Zaheerabad places** with priority-sorted screen-space decluttering and a live **Search & Fly-To** bar.
  - Authentic landmarks: **Bagareddy Stadium**, **TGSRTC Bus Station & Depot**, **Subhash Gunj Market**, **North Tank (Cheruvu)** with animated Fresnel ripples, and blinking telecom towers.
- **High-Res Procedural PBR Realism:**
  - `1024×1024` weathered Deccan ground, weathered Indian asphalt (aggregate grain, tire wear, cracks), granite rail ballast with continuous steel rails & concrete sleepers, monsoon-weathered stucco building facades (chajjas, balconies, AC units, awnings, solar arrays, Sintex water tanks), and alpha-cutout organic neem/tamarind trees.
  - **Dynamic Sun Elevation (`12°–78°`)** with GLSL sky dome, drifting clouds, and automatic warm dusk/night lighting.
- **Built-in Blender Flythrough:** Watch the rendered `1280×720` EEVEE Next flythrough video right inside the Layers panel.

- **Responsive Across Devices & Browsers:**
  - Safe-area aware (`viewport-fit=cover`, `100dvh`, `-webkit-backdrop-filter`) for Safari, Chrome, Firefox, Edge, tablets, and notched phones.
  - Automatic collapsible search & layers sheet on mobile (`≤ 680 px`).
  - **On-screen multi-touch GTA driving controls** (Left/Right steering, Gas, Brake/Reverse, and NOS Turbo boost) appear automatically on mobile/touch devices!
  - Responsive portrait FOV adjustment and horizontal swipe dock.

## Run Locally
```bash
npm install
npm run dev
```
Open `http://127.0.0.1:5174`.
