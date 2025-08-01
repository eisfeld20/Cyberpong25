// Renderer-Objektlayer: Zeichnet Paddle/Ball, fügt Hit-Glitch/Glow-Speed hinzu.
export class DebugLayer {
    constructor(renderer, logic) {
        this.renderer = renderer;
        this.logic = logic;
        this.hitTimer = 0; // Sekunden Restzeit für Glitch-Effekt
    }
    // Extern aufrufbar, wenn eine Kollision passiert (später aus Physics hooken)
    triggerHitGlitch() {
        this.hitTimer = 0.12; // 120 ms kurzer Glitch
    }
    render(dt) {
        // Countdown Glitch
        if (typeof dt === "number" && this.hitTimer > 0) {
            this.hitTimer = Math.max(0, this.hitTimer - dt);
        }
        const state = this.logic;
        const left = state.left ?? state.getLeftPaddle?.();
        const right = state.right ?? state.getRightPaddle?.();
        const ball = state.ball ?? state.getBall?.();
        if (!left || !right || !ball)
            return;
        const la = left.aabb();
        const ra = right.aabb();
        // Glow-Intensität abhängig von Ballgeschwindigkeit (0..1)
        const vx = ball.vel?.x ?? 0;
        const vy = ball.vel?.y ?? 0;
        const v = Math.hypot(vx, vy);
        const min = ball.speedMin ?? 0;
        const max = Math.max(min + 1, ball.speedMax ?? min + 1);
        const glowK = Math.min(1, Math.max(0, (v - min) / (max - min)));
        // Farben
        const lcol = "#00e5ff";
        const rcol = "#ff2bd6";
        // Zeichnen
        this.renderer.drawPaddle(la.x, la.y, la.w, la.h, lcol);
        this.renderer.drawPaddle(ra.x, ra.y, ra.w, ra.h, rcol);
        // Ball mit farbiger Aura je Speed
        const ballColor = glowK > 0.8 ? "#ffffff" : glowK > 0.4 ? "#eaf0ff" : "#e5ebff";
        if (this.hitTimer > 0) {
            // kurzer jitter-Glitch beim Treffer
            const ctx = this.renderer.ctx;
            ctx.save();
            const jitter = (Math.random() - 0.5) * 2; // -1..1
            ctx.translate(jitter * 2, jitter * 2);
            this.renderer.drawBall(ball.pos.x, ball.pos.y, ball.r, ballColor);
            ctx.restore();
        }
        else {
            this.renderer.drawBall(ball.pos.x, ball.pos.y, ball.r, ballColor);
        }
    }
}
