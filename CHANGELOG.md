# Changelog

All notable changes to this project will be documented in this file.

## 2025-08-01
- Renderer: deduplicated `drawLaser`, added telegraph/active neon visuals with minimal draw calls.
- Arcade hazard: Laser barrier lifecycle (Cooldown 12–18s → Telegraph 1s → Active 3s), reflection and effect reset (Speed & Sticky).
- Logic: Power-ups (Speed, Grow, Sticky, Multi-Ball) with HUD badges and in-place effect management.
- Audio: WebAudio system with master/music/SFX gains; SFX hooks for hit/score/powerup/lazer_on/lazer_off; music loop after first interaction; graceful fallbacks.
- Renderer performance: Path2D caching for parallax grid; OffscreenCanvas rationale documented.
- Physics: improved paddle corner collision handling.
- Build: ensured `index.html` loads `./dist/main.js`.
- Docs: README and this CHANGELOG.