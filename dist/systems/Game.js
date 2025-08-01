import { StubbedLogic } from "./StubbedLogic.js";
import { DebugLayer } from "../render/Layers.js";
import { AudioSystem } from "./Audio.js";
export class Game {
    constructor(cfg, renderer, input) {
        this.audio = new AudioSystem();
        this.state = "menu";
        // GameOver / Deuce Logic
        this.winPoints = 11;
        this.deuce = false;
        this.winner = null;
        this.mode = "classic";
        this.difficulty = "medium";
        this.scoreL = 0;
        this.scoreR = 0;
        this.scoreCb = null;
        // minimal logic + debug layer to visualize paddles/ball
        this.logic = null;
        this.debugLayer = null;
        // DOM overlay refs (cached)
        this.dom = {
            menu: document.getElementById("menu"),
            pause: document.getElementById("pause"),
            hud: document.getElementById("hud"),
            gameover: document.getElementById("gameover"),
            goal: document.getElementById("goal"),
            serveLabel: document.getElementById("serve-label"),
            countdownEl: document.getElementById("countdown"),
            winnerLabel: document.getElementById("winner-label"),
            deuceLabel: document.getElementById("deuce-label"),
            matchLabel: document.getElementById("matchpoint-label"),
            effects: document.getElementById("effects"),
            toggleMusic: document.getElementById("toggle-music"),
            toggleSfx: document.getElementById("toggle-sfx"),
        };
        this.cfg = cfg;
        this.renderer = renderer;
        this.input = input;
        this.bindInput();
        this.bindAudioToggles();
        this.applyState("menu");
        // leichte HUD-Refresh-Schleife für Effekt-Badges (DOM)
        // getrennt vom Game-Loop, um DOM-Work zu drosseln
        let lastUpdate = 0;
        const tickHud = (now) => {
            if (now - lastUpdate > 120) { // ~8 Hz
                this.updateEffectsHud();
                lastUpdate = now;
            }
            requestAnimationFrame(tickHud);
        };
        requestAnimationFrame(tickHud);
    }
    bindInput() {
        this.input.onRestart(() => {
            if (this.state === "playing" || this.state === "paused") {
                this.restart();
            }
        });
        this.input.onPause(() => {
            if (this.state === "playing") {
                this.applyState("paused");
            }
            else if (this.state === "paused") {
                this.applyState("playing");
            }
        });
        this.input.onMenu(() => {
            if (this.state !== "menu") {
                this.stopToMenu();
            }
        });
    }
    bindAudioToggles() {
        const m = this.dom.toggleMusic;
        const s = this.dom.toggleSfx;
        if (m) {
            m.addEventListener("click", () => {
                const on = this.toggleMusic();
                m.classList.toggle("off", !on);
            });
        }
        if (s) {
            s.addEventListener("click", () => {
                const on = this.toggleSfx();
                s.classList.toggle("off", !on);
            });
        }
    }
    setOverlayVisibility() {
        const { menu, pause, hud, gameover, goal } = this.dom;
        // hide all by default
        menu?.classList.add("hidden");
        pause?.classList.add("hidden");
        hud?.classList.add("hidden");
        gameover?.classList.add("hidden");
        goal?.classList.add("hidden");
        switch (this.state) {
            case "menu":
                menu?.classList.remove("hidden");
                break;
            case "playing":
                hud?.classList.remove("hidden");
                break;
            case "paused":
                hud?.classList.remove("hidden");
                pause?.classList.remove("hidden");
                break;
            case "goal":
                // keep HUD visible during goal state and show goal panel
                hud?.classList.remove("hidden");
                goal?.classList.remove("hidden");
                break;
            case "gameover":
                this.updateWinnerLabel();
                gameover?.classList.remove("hidden");
                break;
        }
    }
    applyState(next) {
        this.state = next;
        this.setOverlayVisibility();
    }
    start(mode, difficulty) {
        this.mode = mode;
        this.difficulty = difficulty;
        this.scoreL = 0;
        this.scoreR = 0;
        this.deuce = false;
        this.winner = null;
        this.renderer.setLabels({ mode, difficulty });
        // attach audio bridge for subsystems (renderer is widely referenced)
        this.renderer.audio = { playSfx: (n) => this.audio.playSfx(n) };
        // set initial toggle state
        this.audio.setToggles(this.cfg.audio.musicOn, this.cfg.audio.sfxOn);
        // wire stubbed logic
        this.logic = new StubbedLogic(this.cfg, this.renderer, this.input);
        // Difficulty an Logik reichen (für CPU)
        this.logic.setDifficultyProfile?.(this.difficulty);
        this.debugLayer = new DebugLayer(this.renderer, this.logic);
        this.emitScore();
        this.applyState("playing");
    }
    stopToMenu() {
        this.logic = null;
        this.debugLayer = null;
        this.applyState("menu");
    }
    stop() {
        this.logic = null;
        this.debugLayer = null;
        this.applyState("menu");
    }
    restart() {
        this.start(this.mode, this.difficulty);
    }
    togglePause() {
        if (this.state !== "playing" && this.state !== "paused")
            return false;
        if (this.state === "playing") {
            this.applyState("paused");
            return true;
        }
        else {
            this.applyState("playing");
            return false;
        }
    }
    resume() {
        if (this.state === "paused")
            this.applyState("playing");
    }
    onScore(cb) {
        this.scoreCb = cb;
    }
    emitScore() {
        if (this.scoreCb)
            this.scoreCb(this.scoreL, this.scoreR);
        this.updateDeuceAndMatchpointLabels();
    }
    toggleMusic() {
        if (!this.audio.isReady()) {
            this.audio.setToggles(this.cfg.audio.musicOn, this.cfg.audio.sfxOn);
            this.audio.init();
        }
        const on = this.audio.toggleMusic();
        this.cfg.audio.musicOn = on;
        return on;
    }
    toggleSfx() {
        if (!this.audio.isReady()) {
            this.audio.setToggles(this.cfg.audio.musicOn, this.cfg.audio.sfxOn);
            this.audio.init();
        }
        const on = this.audio.toggleSfx();
        this.cfg.audio.sfxOn = on;
        return on;
    }
    update(dt) {
        // Goal-state Anzeige basierend auf Logik-Delay
        if (this.state === "goal" || this.state === "playing") {
            const anyLogic = this.logic;
            const delay = anyLogic?._roundDelay ?? 0;
            if (delay > 0) {
                // ensure goal state visible
                if (this.state !== "goal")
                    this.applyState("goal");
                const toRight = !!anyLogic?._roundToRight;
                if (this.dom.serveLabel)
                    this.dom.serveLabel.textContent = `Serve: ${toRight ? "Rechts" : "Links"}`;
                if (this.dom.countdownEl) {
                    const left = Math.max(0, Math.ceil(delay * 2.5));
                    this.dom.countdownEl.textContent = String(Math.max(1, Math.min(3, left)));
                }
            }
            else if (this.state === "goal") {
                // zurück ins Playing wenn Countdown fertig
                this.applyState("playing");
            }
        }
        if (this.state !== "playing") {
            // Hintergrund weiter animieren
            this.renderer.tick(dt);
            return;
        }
        // update stubbed logic (gameplay)
        this.logic?.update(dt);
        // propagate score to HUD and check win condition
        if (this.logic) {
            const s = this.logic.getScores();
            if (s.left !== this.scoreL || s.right !== this.scoreR) {
                this.scoreL = s.left;
                this.scoreR = s.right;
                this.emitScore();
                this.checkWinCondition();
            }
            // HUD: aktive Effekte anzeigen
            this.updateEffectsHud();
        }
        // background/visual tick
        this.renderer.tick(dt);
    }
    checkWinCondition() {
        const l = this.scoreL, r = this.scoreR;
        const target = this.winPoints;
        if (l >= target && l - r >= 2) {
            this.finishGame("left");
            return;
        }
        if (r >= target && r - l >= 2) {
            this.finishGame("right");
            return;
        }
        this.deuce = l >= target - 1 && r >= target - 1 && Math.abs(l - r) < 2;
        this.updateDeuceAndMatchpointLabels();
        // GameOver Overlay wird im State-Change angezeigt
    }
    render(alpha) {
        this.renderer.render(alpha, {
            running: this.state === "playing" || this.state === "paused",
            paused: this.state === "paused",
            scoreL: this.scoreL,
            scoreR: this.scoreR,
            mode: this.mode,
            difficulty: this.difficulty
        });
        // Laser-Barriere zeichnen (Renderer), Zustand aus Logic ablesen
        const logicAny = this.logic;
        if (logicAny) {
            const lState = (logicAny.getLaserState?.() ?? logicAny.laserState);
            if (lState === "telegraph" || lState === "active") {
                const x = (logicAny.getLaserX?.() ?? logicAny.laserX ?? (this.renderer.canvas.width / 2));
                // Zeitbasis aus Renderer (puls)
                this.renderer.drawLaser?.(x, this.renderer.t ?? 0, lState);
            }
        }
        // debug layer draws entities on top for now; pass a small dt proxy for glitch decay
        this.debugLayer?.render(0.016);
    }
    updateDeuceAndMatchpointLabels() {
        const { deuceLabel, matchLabel } = this.dom;
        // Deuce visible when in deuce
        if (this.deuce)
            deuceLabel?.classList.remove("hidden");
        else
            deuceLabel?.classList.add("hidden");
        // Matchball: einer hat Vorteil und könnte mit nächstem Punkt gewinnen
        const l = this.scoreL, r = this.scoreR, target = this.winPoints;
        let match = false;
        if (!this.deuce) {
            // vor Deuce: Matchball wenn einer schon target-1 und führt
            match = (l === target - 1 && l > r) || (r === target - 1 && r > l);
        }
        else {
            // in Deuce: Vorteil um 1
            match = Math.abs(l - r) === 1;
        }
        if (match)
            matchLabel?.classList.remove("hidden");
        else
            matchLabel?.classList.add("hidden");
    }
    updateWinnerLabel() {
        const { winnerLabel } = this.dom;
        if (winnerLabel) {
            const w = this.winner === "left" ? "Links" : "Rechts";
            winnerLabel.textContent = `Gewinner: ${w}`;
        }
    }
    // Effekt-Badges (Arcade HUD)
    updateEffectsHud() {
        const el = this.dom.effects;
        if (!el || !this.logic)
            return;
        const anyLogic = this.logic;
        const list = [];
        const now = performance.now();
        const a = (anyLogic.activeEffects ?? []);
        for (const e of a) {
            const leftMs = Math.max(0, (e.until ?? now) - now);
            switch (e.kind) {
                case "speed":
                    list.push({ label: "Speed +30%", ms: leftMs });
                    break;
                case "grow":
                    list.push({ label: "Grow ×1.5", ms: leftMs });
                    break;
                case "sticky":
                    list.push({ label: "Sticky", ms: leftMs });
                    break;
                case "multiball":
                    list.push({ label: "Multi-Ball", ms: leftMs });
                    break;
            }
        }
        // Render kompaktes HTML ohne Allokationen pro Badge-Element (string concat)
        if (list.length === 0) {
            el.innerHTML = "";
            el.classList.add("hidden");
            return;
        }
        el.classList.remove("hidden");
        let html = "";
        for (let i = 0; i < list.length; i++) {
            const item = list[i];
            const s = Math.ceil(item.ms / 1000);
            html += `<span class="badge">${item.label}<em>${s}s</em></span>`;
        }
        el.innerHTML = html;
    }
    finishGame(winner) {
        this.winner = winner;
        this.applyState("gameover");
    }
}
