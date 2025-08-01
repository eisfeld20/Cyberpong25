import { Renderer } from "../render/Renderer.js";
import { Input } from "./Input.js";
import type { Difficulty, Mode, GameConfig } from "./Config";
import { StubbedLogic } from "./StubbedLogic.js";
import { DebugLayer } from "../render/Layers.js";
import { AudioSystem } from "./Audio.js";

type ScoreListener = (left: number, right: number) => void;

type GameState = "menu" | "playing" | "paused" | "goal" | "gameover";

export class Game {
  private cfg: GameConfig;
  private renderer: Renderer;
  private input: Input;
  private audio: AudioSystem = new AudioSystem();

  private state: GameState = "menu";

  // GameOver / Deuce Logic
  private winPoints = 11;
  private deuce = false;
  private winner: "left" | "right" | null = null;

  private mode: Mode = "classic";
  private difficulty: Difficulty = "medium";

  private scoreL = 0;
  private scoreR = 0;

  private scoreCb: ScoreListener | null = null;

  // minimal logic + debug layer to visualize paddles/ball
  private logic: StubbedLogic | null = null;
  private debugLayer: DebugLayer | null = null;

  // DOM overlay refs (cached)
  private dom = {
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

  constructor(cfg: GameConfig, renderer: Renderer, input: Input) {
    this.cfg = cfg;
    this.renderer = renderer;
    this.input = input;
  
    this.bindInput();
    this.bindAudioToggles();
    this.applyState("menu");

    // leichte HUD-Refresh-Schleife für Effekt-Badges (DOM)
    // getrennt vom Game-Loop, um DOM-Work zu drosseln
    let lastUpdate = 0;
    const tickHud = (now: number) => {
      if (now - lastUpdate > 120) { // ~8 Hz
        this.updateEffectsHud();
        lastUpdate = now;
      }
      requestAnimationFrame(tickHud);
    };
    requestAnimationFrame(tickHud);
  }

  private bindInput() {
    this.input.onRestart(() => {
      if (this.state === "playing" || this.state === "paused") {
        this.restart();
      }
    });
    this.input.onPause(() => {
      if (this.state === "playing") {
        this.applyState("paused");
      } else if (this.state === "paused") {
        this.applyState("playing");
      }
    });
    this.input.onMenu(() => {
      if (this.state !== "menu") {
        this.stopToMenu();
      }
    });
  }

  private bindAudioToggles() {
    const m = this.dom.toggleMusic as HTMLElement | null;
    const s = this.dom.toggleSfx as HTMLElement | null;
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

  private setOverlayVisibility() {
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

  private applyState(next: GameState) {
    this.state = next;
    this.setOverlayVisibility();
  }

  public start(mode: Mode, difficulty: Difficulty) {
    this.mode = mode;
    this.difficulty = difficulty;
    this.scoreL = 0;
    this.scoreR = 0;
    this.deuce = false;
    this.winner = null;

    this.renderer.setLabels({ mode, difficulty });
    // attach audio bridge for subsystems (renderer is widely referenced)
    (this.renderer as any).audio = { playSfx: (n: any) => this.audio.playSfx(n) };
    // set initial toggle state
    this.audio.setToggles(this.cfg.audio.musicOn, this.cfg.audio.sfxOn);

    // wire stubbed logic
    this.logic = new StubbedLogic(this.cfg, this.renderer, this.input);
    // Difficulty an Logik reichen (für CPU)
    (this.logic as any).setDifficultyProfile?.(this.difficulty);
    this.debugLayer = new DebugLayer(this.renderer, this.logic);

    this.emitScore();
    this.applyState("playing");
  }

  private stopToMenu() {
    this.logic = null;
    this.debugLayer = null;
    this.applyState("menu");
  }

  public stop() {
    this.logic = null;
    this.debugLayer = null;
    this.applyState("menu");
  }

  public restart() {
    this.start(this.mode, this.difficulty);
  }

  public togglePause(): boolean {
    if (this.state !== "playing" && this.state !== "paused") return false;
    if (this.state === "playing") {
      this.applyState("paused");
      return true;
    } else {
      this.applyState("playing");
      return false;
    }
  }

  public resume() {
    if (this.state === "paused") this.applyState("playing");
  }

  public onScore(cb: ScoreListener) {
    this.scoreCb = cb;
  }

  private emitScore() {
    if (this.scoreCb) this.scoreCb(this.scoreL, this.scoreR);
    this.updateDeuceAndMatchpointLabels();
  }

  public toggleMusic(): boolean {
    if (!this.audio.isReady()) {
      this.audio.setToggles(this.cfg.audio.musicOn, this.cfg.audio.sfxOn);
      this.audio.init();
    }
    const on = this.audio.toggleMusic();
    this.cfg.audio.musicOn = on;
    return on;
  }

  public toggleSfx(): boolean {
    if (!this.audio.isReady()) {
      this.audio.setToggles(this.cfg.audio.musicOn, this.cfg.audio.sfxOn);
      this.audio.init();
    }
    const on = this.audio.toggleSfx();
    this.cfg.audio.sfxOn = on;
    return on;
  }

  public update(dt: number) {
    // Goal-state Anzeige basierend auf Logik-Delay
    if (this.state === "goal" || this.state === "playing") {
      const anyLogic: any = this.logic;
      const delay = anyLogic?._roundDelay ?? 0;
      if (delay > 0) {
        // ensure goal state visible
        if (this.state !== "goal") this.applyState("goal");
        const toRight = !!anyLogic?._roundToRight;
        if (this.dom.serveLabel) this.dom.serveLabel.textContent = `Serve: ${toRight ? "Rechts" : "Links"}`;
        if (this.dom.countdownEl) {
          const left = Math.max(0, Math.ceil(delay * 2.5));
          (this.dom.countdownEl as HTMLElement).textContent = String(Math.max(1, Math.min(3, left)));
        }
      } else if (this.state === "goal") {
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

  private checkWinCondition() {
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

  public render(alpha: number) {
    this.renderer.render(alpha, {
      running: this.state === "playing" || this.state === "paused",
      paused: this.state === "paused",
      scoreL: this.scoreL,
      scoreR: this.scoreR,
      mode: this.mode,
      difficulty: this.difficulty
    });

    // Laser-Barriere zeichnen (Renderer), Zustand aus Logic ablesen
    const logicAny: any = this.logic;
    if (logicAny) {
      const lState = (logicAny.getLaserState?.() ?? logicAny.laserState) as "cooldown" | "telegraph" | "active" | undefined;
      if (lState === "telegraph" || lState === "active") {
        const x = (logicAny.getLaserX?.() ?? logicAny.laserX ?? (this.renderer.canvas.width / 2));
        // Zeitbasis aus Renderer (puls)
        (this.renderer as any).drawLaser?.(x, (this.renderer as any).t ?? 0, lState);
      }
    }
  
    // debug layer draws entities on top for now; pass a small dt proxy for glitch decay
    this.debugLayer?.render(0.016);
  }

  private updateDeuceAndMatchpointLabels() {
    const { deuceLabel, matchLabel } = this.dom;
    // Deuce visible when in deuce
    if (this.deuce) deuceLabel?.classList.remove("hidden");
    else deuceLabel?.classList.add("hidden");

    // Matchball: einer hat Vorteil und könnte mit nächstem Punkt gewinnen
    const l = this.scoreL, r = this.scoreR, target = this.winPoints;
    let match = false;
    if (!this.deuce) {
      // vor Deuce: Matchball wenn einer schon target-1 und führt
      match = (l === target - 1 && l > r) || (r === target - 1 && r > l);
    } else {
      // in Deuce: Vorteil um 1
      match = Math.abs(l - r) === 1;
    }
    if (match) matchLabel?.classList.remove("hidden");
    else matchLabel?.classList.add("hidden");
  }

  private updateWinnerLabel() {
    const { winnerLabel } = this.dom;
    if (winnerLabel) {
      const w = this.winner === "left" ? "Links" : "Rechts";
      winnerLabel.textContent = `Gewinner: ${w}`;
    }
  }

  // Effekt-Badges (Arcade HUD)
  private updateEffectsHud() {
    const el = this.dom.effects as HTMLElement | null;
    if (!el || !this.logic) return;
    const anyLogic: any = this.logic;
    const list: { label: string; ms: number }[] = [];

    const now = performance.now();
    const a: any[] = (anyLogic.activeEffects ?? []);
    for (const e of a) {
      const leftMs = Math.max(0, (e.until ?? now) - now);
      switch (e.kind) {
        case "speed": list.push({ label: "Speed +30%", ms: leftMs }); break;
        case "grow": list.push({ label: "Grow ×1.5", ms: leftMs }); break;
        case "sticky": list.push({ label: "Sticky", ms: leftMs }); break;
        case "multiball": list.push({ label: "Multi-Ball", ms: leftMs }); break;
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

  private finishGame(winner: "left" | "right") {
    this.winner = winner;
    this.applyState("gameover");
  }
}