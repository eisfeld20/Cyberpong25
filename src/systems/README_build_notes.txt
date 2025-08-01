Hinweis zum lokalen Build ohne npm:
- Öffne dieses Projekt in VS Code.
- Stelle sicher, dass die VS Code TypeScript/TS Server die tsconfig.json liest (automatisch).
- Nutze VS Code: Terminal > Run Build Task > "tsc: watch" (falls verfügbar) oder aktiviere "TypeScript: Watch Tsconfig".
- Der Compiler-Output wird in ./dist erzeugt.
- index.html lädt ./dist/main.js als ES-Modul.

Derzeit implementierte Grundstruktur:
- index.html (Canvas, Overlays, UI)
- css/styles.css (Cyberpunk-Theme)
- src/main.ts (Bootstrapping, Game Loop 120Hz fixed physics + Render-Interpolation)
- src/render/Renderer.ts (Parallax Neon Grid, Mittellinie, HUD)
- src/render/Layers.ts (DebugLayer zeichnet Ball/Paddles)
- src/systems/Input.ts (W/S, Pfeile, P Pause, R Restart, Esc Menü)
- src/systems/Game.ts (Spielzustand, Labels, Pause, Score-Hooks, Verdrahtung)
- src/systems/Config.ts (Tuning-Parameter)
- src/systems/Entities.ts (Ball, Paddle, Vektor-Utils)
- src/systems/Physics.ts (Bewegung, Kollisionen, Tore)
- src/systems/StubbedLogic.ts (Minimalspiel: Ball/Paddles/Score)

Roadmap bis Vollversion (Taskliste, Umsetzung in dieser Reihenfolge):
1) Basis-Gameloop stabilisieren (Resize, DPR, Time-Cap), Spielfeld-Setup finalisieren
2) Entities/Physik final: Reflektionswinkel nach Trefferzone, Speed-Progression, Serves
3) Scoring: bis 11, Deuce/Win-by-2, Round-Reset, GameOver-Overlay
4) Spielzustände: Menu/Playing/Paused/Goal/GameOver als StateMachine
5) CPU-AI: Leicht/Mittel/Schwer (Latenz, Zielversatz, Cap)
6) Renderer: Objektdarstellung + FX-Layer, DebugLayer entfernen
7) Arcade: Power-Up-Framework, 4 Power-Ups (Boost, Grow, Sticky, Multi-Ball)
8) Arena-Gefahr: Laser-Barriere mit Telegraphie
9) Audio: WebAudio, SFX, Musik-Loop, Lautstärke-Toggles
10) Performance-Polish und Tests