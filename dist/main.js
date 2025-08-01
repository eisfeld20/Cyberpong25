import { Game } from "./systems/Game.js";
import { Renderer } from "./render/Renderer.js";
import { Input } from "./systems/Input.js";
import { createConfig } from "./systems/Config";
const canvas = document.getElementById("game");
if (!canvas) {
    throw new Error("Canvas #game nicht gefunden");
}
// Ensure canvas CSS size matches design 16:9 while DPR sizing is handled by Renderer
function ensureCanvasCssSize() {
    const maxW = Math.min(window.innerWidth * 0.92, 1200);
    const w = Math.floor(maxW);
    const h = Math.floor((w * 9) / 16);
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
}
ensureCanvasCssSize();
window.addEventListener("resize", ensureCanvasCssSize);
const cfg = createConfig();
let mode = "classic";
let difficulty = "medium";
const renderer = new Renderer(canvas);
const input = new Input(window);
const game = new Game(cfg, renderer, input);
function wireUI() {
    const qs = (sel) => document.querySelector(sel);
    const menu = qs("#menu");
    const pause = qs("#pause");
    const hud = qs("#hud");
    const gameover = qs("#gameover");
    const goalPanel = qs("#goal");
    const serveLabel = qs("#serve-label");
    const countdownEl = qs("#countdown");
    const startBtn = qs("#start");
    const resumeBtn = qs("#resume");
    const restartBtn = qs("#restart");
    const backToMenuBtn = qs("#back-to-menu");
    const goRestartBtn = qs("#go-restart");
    const goMenuBtn = qs("#go-menu");
    const scoreL = qs("#score-left");
    const scoreR = qs("#score-right");
    const modeLabel = qs("#mode-label");
    const diffLabel = qs("#diff-label");
    const toggleMusic = qs("#toggle-music");
    const toggleSfx = qs("#toggle-sfx");
    document.querySelectorAll("[data-mode]").forEach(el => {
        el.addEventListener("click", () => {
            mode = el.getAttribute("data-mode") ?? "classic";
            if (modeLabel)
                modeLabel.textContent = mode === "classic" ? "Classic" : "Arcade";
            document.querySelectorAll("[data-mode]").forEach(b => b.classList.remove("primary"));
            el.classList.add("primary");
        });
    });
    document.querySelectorAll("[data-diff]").forEach(el => {
        el.addEventListener("click", () => {
            difficulty = el.getAttribute("data-diff") ?? "medium";
            if (diffLabel)
                diffLabel.textContent = difficulty === "easy" ? "Leicht" : difficulty === "hard" ? "Schwer" : "Mittel";
            document.querySelectorAll("[data-diff]").forEach(b => b.classList.remove("primary"));
            el.classList.add("primary");
        });
    });
    startBtn?.addEventListener("click", () => {
        game.start(mode, difficulty);
    });
    resumeBtn?.addEventListener("click", () => {
        game.resume();
    });
    restartBtn?.addEventListener("click", () => {
        game.restart();
    });
    backToMenuBtn?.addEventListener("click", () => {
        game.stop();
    });
    goRestartBtn?.addEventListener("click", () => {
        game.restart();
    });
    goMenuBtn?.addEventListener("click", () => {
        game.stop();
    });
    toggleMusic?.addEventListener("click", () => {
        const on = game.toggleMusic();
        toggleMusic.textContent = `Musik: ${on ? "An" : "Aus"}`;
    });
    toggleSfx?.addEventListener("click", () => {
        const on = game.toggleSfx();
        toggleSfx.textContent = `SFX: ${on ? "An" : "Aus"}`;
    });
    // HUD binding
    game.onScore((l, r) => {
        if (scoreL)
            scoreL.textContent = String(l);
        if (scoreR)
            scoreR.textContent = String(r);
    });
    // Goal/Countdown Visual: Poll einfache Round-Delay aus Logik (sofern vorhanden)
    // Hinweis: Dies ist ein nicht-invasiver UI-Poll, bis eine saubere Event-API existiert.
    let lastCountdownVis = false;
    function goalUiTick() {
        const logic = game.logic;
        const delay = logic?._roundDelay ?? 0;
        if (delay > 0) {
            // Anzeige aktivieren
            if (goalPanel && goalPanel.classList.contains("hidden")) {
                goalPanel.classList.remove("hidden");
            }
            const toRight = !!logic?._roundToRight;
            if (serveLabel) {
                serveLabel.textContent = `Serve: ${toRight ? "Rechts" : "Links"}`;
            }
            if (countdownEl) {
                // Zeige 3..2..1.. basierend auf delay (1.2s total)
                const left = Math.max(0, Math.ceil(delay * 2.5)); // grobe Stufung
                countdownEl.textContent = String(Math.max(1, Math.min(3, left)));
            }
            lastCountdownVis = true;
        }
        else if (lastCountdownVis) {
            // Countdown ausblenden sobald Delay vorbei
            goalPanel?.classList.add("hidden");
            lastCountdownVis = false;
        }
        requestAnimationFrame(goalUiTick);
    }
    requestAnimationFrame(goalUiTick);
    // Pause key handling via Input: Game steuert Overlays seit StateMachine selbst.
    input.onPause(() => {
        game.togglePause();
    });
    input.onMenu(() => {
        game.stop();
    });
}
function startLoop() {
    let last = performance.now();
    let acc = 0;
    const dt = 1000 / 120; // 120 Hz fixed physics
    function frame(now) {
        const elapsed = Math.min(100, now - last);
        last = now;
        acc += elapsed;
        while (acc >= dt) {
            game.update(dt / 1000);
            acc -= dt;
        }
        const alpha = acc / dt;
        game.render(alpha);
        requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
}
wireUI();
startLoop();
