# Cyberpong25

Neon cyberpunk Pong with Classic and Arcade modes, power-ups, and arena hazards.

Tech stack
- TypeScript (no bundler), compiled with `tsc` to `./dist`
- Canvas 2D rendering
- Simple game loop with StubbedLogic, Physics, and Renderer
- WebAudio-based music/SFX with graceful fallbacks

Project structure
- `src/` TypeScript sources (compiled to `dist/`)
- `css/` Styles
- `assets/` Game assets (sfx, music, images)
- `index.html` Entrypoint (loads `./dist/main.js`)
- `404.html` SPA fallback for GitHub Pages (copy of `index.html`)
- `dist/` Build output (generated)
- `README.md`, `CHANGELOG.md`

Build
1) Compile TypeScript:
   - `npx tsc -p ./src/tsconfig.json`
   - Output goes to `./dist`
2) Open `index.html` in a browser. It loads `./dist/main.js`.

Runtime controls
- Left paddle: W/S
- Right paddle: Up/Down arrows (or AI when in single-player)
- P: Pause
- R: Restart (in play/pause)
- Esc: Menu

Modes and features
- Classic mode: Traditional Pong scoring with win-by-2.
- Arcade mode:
  - Power-ups: Speed (+30%), Grow (×1.5 paddle), Sticky (1s), Multi-Ball (temporary clones).
  - Arena hazard: Laser barrier (Cooldown 12–18s → Telegraph 1s → Active 3s). Reflects ball and deactivates Speed & Sticky on pass (Grow persists).
  - HUD badges for active effects.
- AI difficulty: reaction, offset, and track speed caps applied.
- Renderer: neon parallax grid, minimal draw calls, Path2D caching for grid.

Audio
- WebAudio graph with master/music/SFX gains.
- Autoplay policy: music starts after first user interaction.
- UI toggles: `#toggle-music`, `#toggle-sfx`.
- SFX: `assets/sfx/hit.wav`, `score.wav`, `powerup.wav`, `lazer_on.wav`, `lazer_off.wav`.
- Music: `assets/music/loop.ogg`.
- Fallback: missing assets log WARN and do not crash.

Performance notes
- Hot-path allocations avoided (in-place filters, reused temporaries).
- Grid rendering uses Path2D caching; OffscreenCanvas deemed unnecessary due to per-frame translation and simple strokes.

Assets/Licenses
- Place files in:
  - `assets/sfx/hit.wav`
  - `assets/sfx/score.wav`
  - `assets/sfx/powerup.wav`
  - `assets/sfx/lazer_on.wav`
  - `assets/sfx/lazer_off.wav`
  - `assets/music/loop.ogg`
- Recommended sources: CC0 or CC-BY licensed audio (e.g., freesound.org with proper attribution when required).

Development tips
- Ensure `index.html` references `./dist/main.js`.
- When adjusting physics, keep corner resolution stable to prevent tunneling.
- Avoid adding allocations inside per-frame loops.

Deployment to GitHub Pages
1) Initialize a repo and commit:
   - `git init`
   - `git add .`
   - `git commit -m "feat: initial cyberpong25 with arcade features and audio"`
2) Create a remote:
   - `git branch -M main`
   - `git remote add origin https://github.com/USERNAME/cyberpong25.git`
3) Build:
   - `npx tsc -p ./src/tsconfig.json`
4) Ensure `404.html` exists as a copy of `index.html` for SPA routing.
5) Push:
   - `git push -u origin main`
6) GitHub Pages settings:
   - Repository → Settings → Pages → Source: Deploy from branch
   - Branch: `main` / folder: `/ (root)`
7) Result URL:
   - `https://USERNAME.github.io/cyberpong25/`
8) Optional: add `CNAME` file in the root for a custom domain if desired.

Validation
- Open the URL and verify no console errors.
- Controls responsive, pause/menu overlays correct.
- Audio toggles reflect state; music starts after interaction; SFX play (if assets present).