/**
 * Vorläufige Verdrahtung der Spiellogik: verbindet Game mit Entities, Physics und Renderer.
 * Ziel der Tasks 2–6: stabiler Loop, Spielfeld-Setup, Kollisionen und Scoring bis 11 (Win-by-2).
 */
import { Ball, Paddle } from "./Entities.js";
import { Physics } from "./Physics.js";
export class StubbedLogic {
    // Exponiere readonly-Accessoren für Renderer/Game (lesen ohne zu mutieren)
    getLaserState() { return this.laserState; }
    getLaserX() { return this.laserX; }
    // Verhindere versehentliche Duplikate zukünftiger Edits
    // (keine weiteren _tmp*-Felder nötig)
    constructor(cfg, renderer, input) {
        this.extraBalls = []; // Multi-Ball zusätzliche Bälle
        this.scoreL = 0;
        this.scoreR = 0;
        // AI internals
        this._aiTimer = 0; // ms bis zur nächsten Zielaktualisierung
        this._aiTargetY = 0; // anvisierte Y-Position
        this._currentProfile = null;
        this.lastServeRight = false; // alternierender Serve
        // Arcade / PowerUps
        this.puSpawnTimer = 0; // Sekunden bis nächster Spawn
        this.activeEffects = [];
        this.spawnedPUs = [];
        this.nextPuId = 1;
        // Laser-Barriere
        this.laserState = "cooldown";
        this.laserTimer = 0; // Sekunden verbleibend im aktuellen Zustand
        this.laserX = 0; // x-Position der vertikalen Barriere
        // Performance: wiederverwendete temporäre Variablen (vermeidet Hot-Path-Allokationen)
        this._tmpNow = 0;
        this.cfg = cfg;
        this.physics = new Physics(cfg);
        this.renderer = renderer;
        this.input = input;
        this.spawnEntities();
        // AI-Eingabeverhalten nicht über Input.right*, daher keine Bindung nötig
        this._currentProfile = this.cfg.difficulty.medium;
        // Init temporäre Variable (Performance, vermeidet mehrfachen property add)
        this._tmpNow = 0;
    }
    centerX() { return this.cfg.physics.fieldWidth / 2; }
    centerY() { return this.cfg.physics.fieldHeight / 2; }
    spawnEntities() {
        const P = this.cfg.physics;
        this.left = new Paddle(32, this.centerY(), P.paddleWidth, P.paddleHeight, P.paddleSpeed);
        this.right = new Paddle(P.fieldWidth - 32, this.centerY(), P.paddleWidth, P.paddleHeight, P.paddleSpeed);
        this.ball = new Ball(this.centerX(), this.centerY(), P.ballRadius, P.ballSpeedMin, P.ballSpeedMax);
        this.serve(!this.lastServeRight); // erster Serve nach links
        // Init PowerUp Spawn Timer
        this.resetPowerupSpawnTimer();
        // Laser initialisieren
        this.resetLaser("cooldown");
    }
    // --- Arcade Framework (Spawner + Effekte Grundgerüst) ---
    // --- Laser-Barriere Lifecycle ---
    resetLaser(state) {
        this.laserState = state;
        if (state === "cooldown") {
            const { laserCooldownMin, laserCooldownMax } = this.cfg.arcade;
            const span = Math.max(0, laserCooldownMax - laserCooldownMin);
            this.laserTimer = laserCooldownMin + Math.random() * span;
            // Position leicht jittert um Mitte (± kleiner Versatz)
            const center = this.cfg.physics.fieldWidth / 2;
            this.laserX = center + (Math.random() - 0.5) * 40;
        }
        else if (state === "telegraph") {
            // Telegraphie fest 1s
            this.laserTimer = this.cfg.arcade.laserTelegraph;
        }
        else {
            // Aktiv 3s
            this.laserTimer = this.cfg.arcade.laserDuration;
        }
    }
    ensureLaserInitOnce() {
        // falls beim Start nicht gesetzt
        if (!this.laserTimer || this.laserTimer <= 0) {
            this.resetLaser("cooldown");
        }
    }
    updateLaser(dt) {
        this.ensureLaserInitOnce();
        this.laserTimer -= dt;
        if (this.laserTimer > 0)
            return;
        // Zustandswechsel
        if (this.laserState === "cooldown") {
            this.resetLaser("telegraph");
            return;
        }
        if (this.laserState === "telegraph") {
            this.resetLaser("active");
            return;
        }
        if (this.laserState === "active") {
            this.resetLaser("cooldown");
            return;
        }
    }
    reflectBallOnLaser(b) {
        // Laser ist vertikale Linie an laserX. Bei Übertritt: Reflektion an der Linie
        // und Effekte Speed & Sticky entfernen. Grow bleibt.
        const r = b.r;
        // konservative Kreuzungserkennung ohne Allokation
        const signPrev = (b.pos.x - b.vel.x * 0.016) - this.laserX; // ~1 Frame zurück (16ms)
        const signNow = b.pos.x - this.laserX;
        const crossed = (signPrev <= 0 && signNow >= 0) || (signPrev >= 0 && signNow <= 0) || Math.abs(signNow) <= r + 0.5;
        if (crossed) {
            // clamp und reflektieren
            if (b.pos.x < this.laserX)
                b.pos.x = this.laserX - r - 0.01;
            else
                b.pos.x = this.laserX + r + 0.01;
            b.vel.x *= -1;
            // Effekte deaktivieren: Speed sofort entfernen (in-place)
            let w = 0;
            const eff = this.activeEffects;
            for (let i = 0; i < eff.length; i++) {
                const e = eff[i];
                if (e.kind === "speed")
                    continue;
                eff[w++] = e;
            }
            eff.length = w;
            // Sticky sofort beenden (falls aktiv)
            this.left.stickyUntil = 0;
            if (this._stickyActive) {
                this._stickyActive = false;
            }
        }
    }
    resetPowerupSpawnTimer() {
        const { powerupSpawnEveryMin, powerupSpawnEveryMax } = this.cfg.arcade;
        const span = powerupSpawnEveryMax - powerupSpawnEveryMin;
        this.puSpawnTimer = powerupSpawnEveryMin + Math.random() * Math.max(0, span);
    }
    spawnRandomPowerup() {
        // einfache Zufallsposition im Spielfeld, nicht zu nahe an Rändern
        const margin = 40;
        const x = margin + Math.random() * (this.cfg.physics.fieldWidth - margin * 2);
        const y = margin + Math.random() * (this.cfg.physics.fieldHeight - margin * 2);
        const types = ["speed", "grow", "sticky", "multiball"];
        const type = types[Math.floor(Math.random() * types.length)];
        const pu = { x, y, r: 10, type, id: this.nextPuId++ };
        this.spawnedPUs.push(pu);
    }
    updatePowerups(dt) {
        // Spawner-Timer
        this.puSpawnTimer -= dt;
        if (this.puSpawnTimer <= 0) {
            this.spawnRandomPowerup();
            this.resetPowerupSpawnTimer();
        }
        // Effekte ablaufen lassen
        this._tmpNow = performance.now();
        // in-place filter ohne neue Arrays
        const eff = this.activeEffects;
        let w = 0;
        for (let i = 0; i < eff.length; i++) {
            const e = eff[i];
            if (e.until > this._tmpNow)
                eff[w++] = e;
        }
        eff.length = w;
        // Multi-Ball Klone verfallen lassen (in-place)
        const arr = this.extraBalls;
        w = 0;
        for (let i = 0; i < arr.length; i++) {
            const b = arr[i];
            if (!b.expiresAt || this._tmpNow < b.expiresAt)
                arr[w++] = b;
        }
        arr.length = w;
        // Kollision Ball mit PowerUps (nur Hauptball prüfend, optional auch Klone)
        this.checkBallPowerupCollision(this.ball);
        for (let i = 0; i < this.extraBalls.length; i++)
            this.checkBallPowerupCollision(this.extraBalls[i]);
    }
    checkBallPowerupCollision(ball) {
        for (let i = this.spawnedPUs.length - 1; i >= 0; i--) {
            const pu = this.spawnedPUs[i];
            const dx = ball.pos.x - pu.x;
            const dy = ball.pos.y - pu.y;
            if (dx * dx + dy * dy <= (ball.r + pu.r) * (ball.r + pu.r)) {
                // aufnehmen
                this.spawnedPUs.splice(i, 1);
                this.applyPowerup(pu.type);
            }
        }
    }
    applyPowerup(type) {
        // SFX powerup pickup (if audio bridge available via renderer)
        try {
            this.renderer?.audio?.playSfx?.("powerup");
        }
        catch { }
        const now = performance.now();
        switch (type) {
            case "speed": {
                const until = now + 6000;
                this.activeEffects.push({ kind: "speed", until });
                this.ball.vel.x *= 1.3;
                this.ball.vel.y *= 1.3;
                break;
            }
            case "grow": {
                const until = now + 8000;
                this.activeEffects.push({ kind: "grow", until });
                this.left.h *= 1.5;
                this.left.growUntil = until;
                break;
            }
            case "sticky": {
                const until = now + 1000;
                this.activeEffects.push({ kind: "sticky", until });
                this.left.stickyUntil = until;
                break;
            }
            case "multiball": {
                const until = now + 10000;
                this.activeEffects.push({ kind: "multiball", until });
                this.createClones(2, until);
                break;
            }
        }
    }
    createClones(count, expiresAt) {
        // Erzeuge 'count' Klone basierend auf Hauptball mit leichten Winkelabweichungen
        for (let i = 0; i < count; i++) {
            const b = new Ball(this.ball.pos.x, this.ball.pos.y, this.ball.r, this.ball.speedMin, this.ball.speedMax);
            const angle = Math.atan2(this.ball.vel.y, this.ball.vel.x);
            const delta = (Math.random() - 0.5) * (Math.PI / 6); // ±30°
            const sp = Math.hypot(this.ball.vel.x, this.ball.vel.y);
            b.vel.x = Math.cos(angle + delta) * sp;
            b.vel.y = Math.sin(angle + delta) * sp;
            b.isClone = true;
            b.expiresAt = expiresAt;
            this.extraBalls.push(b);
        }
    }
    serve(toRight) {
        const rnd = () => Math.random();
        this.ball.pos.x = this.centerX();
        this.ball.pos.y = this.centerY();
        this.ball.launch(rnd);
        if (toRight && this.ball.vel.x < 0)
            this.ball.vel.x *= -1;
        if (!toRight && this.ball.vel.x > 0)
            this.ball.vel.x *= -1;
        this.lastServeRight = toRight;
        // leichte Verzögerung nach Serve (Ball minimal langsamer starten)
        this.ball.vel.x *= 0.9;
        this.ball.vel.y *= 0.9;
        // Entferne abgelaufene Klone sofort beim neuen Serve
        this.extraBalls = this.extraBalls.filter(b => !b.expiresAt || performance.now() < b.expiresAt);
    }
    resetRound(scoredSide) {
        // Serve geht an Gegenseite des erzielenden Spielers
        const toRight = scoredSide === "left";
        // Countdown-Reset: Ball einfrieren und nach kurzer Zeit wieder starten
        this.ball.pos.x = this.centerX();
        this.ball.pos.y = this.centerY();
        this.ball.vel.x = 0;
        this.ball.vel.y = 0;
        // Kleiner Countdown (1..3..Go) über zeitgesteuertes Re-Serve
        // Da wir keinen Timer-Service haben, kapseln wir Übergang in ein "Delay" Feld
        this._roundDelay = 1.2; // Sekunden bis Re-Serve
        this._roundToRight = toRight;
    }
    clampPaddle(p) {
        const half = p.h / 2;
        const maxY = this.cfg.physics.fieldHeight - half;
        const minY = half;
        if (p.pos.y < minY)
            p.pos.y = minY;
        if (p.pos.y > maxY)
            p.pos.y = maxY;
    }
    // Expose difficulty to allow tuning by Game later (simple setter)
    setDifficultyProfile(name) {
        this._currentProfile = this.cfg.difficulty[name];
    }
    update(dt) {
        // Falls Round-Reset-Countdown aktiv ist: Zähler runterzählen und ggf. Serve ausführen
        if (this._roundDelay && this._roundDelay > 0) {
            this._roundDelay -= dt;
            if (this._roundDelay <= 0) {
                const toRight = !!this._roundToRight;
                this.serve(toRight);
                this._roundDelay = 0;
            }
            // Während Countdown keine normale Physik berechnen, aber PU-Spawn-Timer weiterlaufen lassen
            this.updatePowerups(dt);
            return;
        }
        // Arcade-Spawn/Effects
        this.updatePowerups(dt);
        // Laser-Barriere Update + Kollisionsprüfung
        this.updateLaser(dt);
        // Eingaben: nur vertikal bewegen
        const L = this.left, R = this.right;
        const speed = this.cfg.physics.paddleSpeed;
        if (this.input.leftUp())
            L.pos.y -= speed * dt;
        if (this.input.leftDown())
            L.pos.y += speed * dt;
        // Rechte Seite: CPU-Logik abhängig von Difficulty (mit Reaktionslatenz)
        const prof = this._currentProfile ?? this.cfg.difficulty.medium;
        // Simuliere Reaktionslatenz: Ziel nur alle 'reactionMs' aktualisieren
        this._aiTimer = (this._aiTimer ?? 0) - dt * 1000;
        if (this._aiTimer <= 0) {
            this._aiTimer = prof.reactionMs;
            this._aiTargetY = this.ball.pos.y + (Math.random() - 0.5) * prof.offsetPx * 2;
        }
        const targetY = this._aiTargetY ?? this.ball.pos.y;
        const dy = targetY - R.pos.y;
        const dir = Math.sign(dy);
        const maxMove = prof.maxTrackSpeed * dt;
        const move = Math.abs(dy) > maxMove ? dir * maxMove : dy;
        R.pos.y += move;
        this.clampPaddle(L);
        this.clampPaddle(R);
        // Ball-Update + Wände — Sticky kann Hauptball zeitweise an Paddle binden
        if (!(this._stickyActive)) {
            this.physics.updateBall(this.ball, dt);
        }
        else {
            this.followStickyBall(dt);
        }
        this.physics.wallBounce(this.ball);
        // Laser Kollisionen (nur im aktiven Zustand)
        if (this.laserState === "active") {
            this.reflectBallOnLaser(this.ball);
            for (let i = 0; i < this.extraBalls.length; i++) {
                this.reflectBallOnLaser(this.extraBalls[i]);
            }
        }
        // Paddle-Kollisionen inkl. Sticky-Handling am linken Paddle
        const preVX = this.ball.vel.x, preVY = this.ball.vel.y;
        this.handlePaddleInteraction(this.ball, L);
        this.physics.paddleBounce(this.ball, R);
        if ((this.ball.vel.x !== preVX || this.ball.vel.y !== preVY)) {
            try {
                this.renderer?.audio?.playSfx?.("hit");
            }
            catch { }
            if (this.renderer.flashGlitch) {
                this.renderer.flashGlitch(0.06);
            }
        }
        // Hinweis: Keine neuen Objekt-Allokationen im Hot-Path
        // Update Klonbälle (kein Sticky auf Klonen)
        for (const b of this.extraBalls) {
            this.physics.updateBall(b, dt);
            this.physics.wallBounce(b);
            this.physics.paddleBounce(b, L);
            this.physics.paddleBounce(b, R);
        }
        // Torprüfung – erster Punkt beendet die Rally, Klone werden entfernt
        let goal = this.physics.checkGoal(this.ball);
        if (goal === "none") {
            for (let i = 0; i < this.extraBalls.length; i++) {
                const g = this.physics.checkGoal(this.extraBalls[i]);
                if (g !== "none") {
                    goal = g;
                    break;
                }
            }
        }
        if (goal !== "none") {
            try {
                this.renderer?.audio?.playSfx?.("score");
            }
            catch { }
            if (goal === "left")
                this.scoreR++;
            else
                this.scoreL++;
            this.extraBalls.length = 0;
            this._speedBoostActive = false;
            this.resetRound(goal === "left" ? "right" : "left");
        }
        // Effekt-Enden (Grow/Sticky/Speed) nachführen
        this.cleanupExpiredEffects();
    }
    getScores() {
        return { left: this.scoreL, right: this.scoreR };
    }
    // Debug-Visualisierung entfernt – Renderer zeichnet Objekte via DebugLayer.
    getLeftPaddle() { return this.left; }
    getRightPaddle() { return this.right; }
    getBall() { return this.ball; }
    // Sticky/PowerUp Helfer
    handlePaddleInteraction(ball, leftPaddle) {
        const now = performance.now();
        const stickyPossible = (leftPaddle.stickyUntil ?? 0) > now && !this._stickyActive;
        const beforeVX = ball.vel.x, beforeVY = ball.vel.y;
        this.physics.paddleBounce(ball, leftPaddle);
        const hitOccurred = (ball.vel.x !== beforeVX || ball.vel.y !== beforeVY);
        if (hitOccurred && stickyPossible) {
            this._stickyActive = true;
            this._stickyStart = now;
            // Anheften rechts neben Paddle
            const a = leftPaddle.aabb();
            ball.pos.x = a.x + a.w + ball.r + 0.01;
            ball.pos.y = Math.max(a.y + ball.r, Math.min(a.y + a.h - ball.r, ball.pos.y));
            ball.vel.x = 0;
            ball.vel.y = 0;
        }
    }
    followStickyBall(dt) {
        const L = this.left;
        const a = L.aabb();
        const ball = this.ball;
        ball.pos.x = a.x + a.w + ball.r + 0.01;
        // direkt innerhalb der Paddle-Grenzen halten
        const clampedY = Math.max(a.y + ball.r, Math.min(a.y + a.h - ball.r, ball.pos.y));
        ball.pos.y = clampedY;
        const now = performance.now();
        const start = this._stickyStart ?? 0;
        const maxHold = 1000;
        const release = (now - start) >= maxHold || this.input.leftUp() || this.input.leftDown();
        if (release)
            this.releaseStickyWithAim();
    }
    releaseStickyWithAim() {
        const L = this.left;
        const a = L.aabb();
        const ball = this.ball;
        const rel = (ball.pos.y - (a.y + a.h / 2)) / (a.h / 2);
        const clampedRel = Math.max(-1, Math.min(1, rel));
        const angle = clampedRel * (Math.PI / 3) * 0.9;
        const sp = Math.max(ball.speedMin * 1.1, Math.hypot(ball.vel.x, ball.vel.y) || ball.speedMin);
        ball.vel.x = Math.cos(angle) * sp;
        ball.vel.y = Math.sin(angle) * sp;
        ball.pos.x = a.x + a.w + ball.r + 0.5; // anti-stick nudge
        this._stickyActive = false;
        this.left.stickyUntil = 0;
    }
    cleanupExpiredEffects() {
        const now = performance.now();
        // Grow zurücksetzen
        if ((this.left.growUntil ?? 0) > 0 && this.left.growUntil <= now) {
            this.left.h = this.cfg.physics.paddleHeight;
            this.left.growUntil = 0;
        }
        // Sticky Zwangs-Release
        if (this._stickyActive) {
            const start = this._stickyStart ?? 0;
            if (now - start >= 1000)
                this.releaseStickyWithAim();
        }
        // Speed-Boost Flag aktualisieren (nur Boost-Komponente verfolgen)
        const activeSpeed = this.activeEffects.some(e => e.kind === "speed" && e.until > now);
        this._speedBoostActive = activeSpeed;
    }
}
