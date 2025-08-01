export class Renderer {
    constructor(canvas) {
        // background animation phase
        this.t = 0;
        this.labels = { mode: "classic", difficulty: "medium" };
        // Performance note:
        // OffscreenCanvas could cache a static grid, but our grid translates each frame (parallax)
        // and uses simple strokes; the overhead is primarily stroke calls, not fill reblit.
        // Therefore we keep it on the main canvas and reduce per-frame path construction by reusing Path2D.
        this._gridPaths = {};
        this.canvas = canvas;
        const ctx = canvas.getContext("2d");
        if (!ctx)
            throw new Error("2D Context nicht verfügbar");
        this.ctx = ctx;
        this.w = canvas.width;
        this.h = canvas.height;
        // Initial DPR Setup + Resize Handling
        this.applyDpr();
        window.addEventListener("resize", () => this.applyDpr());
    }
    // Device Pixel Ratio aware sizing
    applyDpr() {
        const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
        // keep logical CSS size, but scale backing store
        const cssW = this.canvas.clientWidth || this.canvas.width;
        const cssH = this.canvas.clientHeight || this.canvas.height;
        const width = Math.floor(cssW * dpr);
        const height = Math.floor(cssH * dpr);
        if (this.canvas.width !== width || this.canvas.height !== height) {
            this.canvas.width = width;
            this.canvas.height = height;
            this.w = width;
            this.h = height;
            this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }
    }
    setLabels(labels) {
        this.labels = labels;
    }
    tick(dt) {
        this.t += dt;
    }
    render(alpha, state) {
        this.clear();
        this.drawParallaxGrid(this.t);
        this.drawCenterLine();
        this.drawHud(state);
    }
    // Object drawing (to replace DebugLayer later)
    drawPaddle(x, y, w, h, color) {
        const ctx = this.ctx;
        ctx.save();
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 8;
        ctx.fillRect(x, y, w, h);
        ctx.shadowBlur = 0;
        ctx.restore();
    }
    // Optional: simple screen glitch flash overlay (used by DebugLayer when hit)
    flashGlitch(intensity = 0.08) {
        const ctx = this.ctx;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = intensity;
        const g = ctx.createLinearGradient(0, 0, this.w, this.h);
        g.addColorStop(0, "#00e5ff22");
        g.addColorStop(1, "#ff2bd622");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, this.w, this.h);
        ctx.restore();
    }
    drawBall(x, y, r, color = "#e5ebff") {
        const ctx = this.ctx;
        ctx.save();
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.shadowColor = "#00e5ff";
        ctx.shadowBlur = 10;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.restore();
    }
    clear() {
        this.ctx.clearRect(0, 0, this.w, this.h);
        // vignette
        const g = this.ctx.createLinearGradient(0, 0, 0, this.h);
        g.addColorStop(0, "#050915");
        g.addColorStop(1, "#03060e");
        this.ctx.fillStyle = g;
        this.ctx.fillRect(0, 0, this.w, this.h);
    }
    drawParallaxGrid(time) {
        const ctx = this.ctx;
        const layers = [
            { speed: 12, color: "#00e5ff22", glow: "#00e5ff77", step: 40 },
            { speed: 24, color: "#ff2bd622", glow: "#ff2bd666", step: 32 },
            { speed: 48, color: "#00ffa622", glow: "#00ffa655", step: 24 }
        ];
        for (let i = 0; i < layers.length; i++) {
            const L = layers[i];
            let cached = this._gridPaths[L.step];
            if (!cached) {
                // Prebuild unshifted grid paths for one step
                const pv = new Path2D();
                for (let x = 0; x < this.w + L.step; x += L.step) {
                    pv.moveTo(x, 0);
                    pv.lineTo(x, this.h);
                }
                const ph = new Path2D();
                for (let y = 0; y < this.h + L.step; y += L.step) {
                    ph.moveTo(0, y);
                    ph.lineTo(this.w, y);
                }
                cached = { vertical: pv, horizontal: ph };
                this._gridPaths[L.step] = cached;
            }
            ctx.save();
            ctx.lineWidth = 1;
            // translate by offset to create parallax
            const offset = (time * L.speed) % L.step;
            // vertical lines
            ctx.save();
            ctx.translate(-offset, 0);
            ctx.strokeStyle = L.color;
            ctx.stroke(cached.vertical);
            ctx.restore();
            // horizontal lines
            ctx.save();
            ctx.translate(0, -offset);
            ctx.strokeStyle = L.color;
            ctx.stroke(cached.horizontal);
            ctx.restore();
            // subtle glow overlay
            ctx.strokeStyle = L.glow;
            ctx.globalAlpha = 0.2;
            ctx.beginPath();
            ctx.moveTo(0, this.h * 0.85 + Math.sin(time * 2 + i) * 6);
            ctx.lineTo(this.w, this.h * 0.85 + Math.sin(time * 2 + i) * 6);
            ctx.stroke();
            ctx.restore();
            ctx.globalAlpha = 1;
        }
    }
    drawCenterLine() {
        const ctx = this.ctx;
        ctx.save();
        // Use dashed once, avoid repeated setLineDash if already set
        ctx.strokeStyle = "#c8d2ff33";
        ctx.setLineDash([10, 10]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(this.w / 2, 0);
        ctx.lineTo(this.w / 2, this.h);
        ctx.stroke();
        // Field boundaries (top/bottom glow rails)
        ctx.setLineDash([]);
        const g = ctx.createLinearGradient(0, 0, 0, 40);
        g.addColorStop(0, "#00e5ff66");
        g.addColorStop(1, "#00e5ff00");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, this.w, 6);
        const g2 = ctx.createLinearGradient(0, this.h - 40, 0, this.h);
        g2.addColorStop(0, "#00e5ff00");
        g2.addColorStop(1, "#00e5ff66");
        ctx.fillStyle = g2;
        ctx.fillRect(0, this.h - 6, this.w, 6);
        ctx.restore();
    }
    // Laser-Barriere Rendering (neon telegraph + active beam)
    drawLaser(x, t, state) {
        const ctx = this.ctx;
        ctx.save();
        if (state === "telegraph") {
            // pulsierender Warnstreifen (minimale Draw Calls)
            // ein einziger Stroke mit Dash, Alpha pulsiert
            const pulse = 0.5 + 0.5 * Math.sin(t * 10);
            ctx.globalAlpha = 0.35 + 0.25 * pulse;
            ctx.strokeStyle = "#ff3366aa";
            ctx.setLineDash([10, 8]);
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, this.h);
            ctx.stroke();
        }
        else {
            // aktiver Strahl (Neon-Glow) – zwei Fill-Rects, ein Gradient
            ctx.setLineDash([]);
            const g = ctx.createLinearGradient(x - 4, 0, x + 4, 0);
            g.addColorStop(0, "#ff2bd633");
            g.addColorStop(0.5, "#ff2bd6aa");
            g.addColorStop(1, "#ff2bd633");
            ctx.fillStyle = g;
            ctx.fillRect(x - 2, 0, 4, this.h);
            // Glow pass
            ctx.shadowColor = "#ff2bd6";
            ctx.shadowBlur = 24;
            ctx.globalAlpha = 0.6;
            ctx.fillRect(x - 1, 0, 2, this.h);
        }
        ctx.restore();
    }
    drawHud(state) {
        const ctx = this.ctx;
        ctx.save();
        // Scores
        ctx.fillStyle = "#e5ebff";
        ctx.shadowColor = "#00e5ff";
        ctx.shadowBlur = 12;
        ctx.font = "bold 48px Orbitron, sans-serif";
        ctx.textAlign = "right";
        ctx.fillText(String(state.scoreL), this.w / 2 - 18, 56);
        ctx.textAlign = "left";
        ctx.fillText(String(state.scoreR), this.w / 2 + 18, 56);
        // Labels top-right
        ctx.font = "bold 14px Orbitron, sans-serif";
        ctx.shadowBlur = 8;
        ctx.textAlign = "right";
        ctx.fillStyle = "#a6b2ff";
        const modeText = this.labels.mode === "classic" ? "Classic" : "Arcade";
        const diffText = this.labels.difficulty === "easy" ? "Leicht" : this.labels.difficulty === "hard" ? "Schwer" : "Mittel";
        ctx.fillText(`${modeText} • ${diffText}`, this.w - 16, 24);
        // Pause indicator
        if (state.paused) {
            ctx.textAlign = "center";
            ctx.font = "700 28px Orbitron, sans-serif";
            ctx.fillStyle = "#ffcc00";
            ctx.shadowColor = "#ff2bd6";
            ctx.shadowBlur = 14;
            ctx.fillText("PAUSE", this.w / 2, this.h / 2);
        }
        ctx.restore();
    }
}
