// Grund-Entities (Skeletons) für Ball und Paddle, einfache Vektorfunktionen
export function vadd(a, b) { return { x: a.x + b.x, y: a.y + b.y }; }
export function vsub(a, b) { return { x: a.x - b.x, y: a.y - b.y }; }
export function vscale(a, s) { return { x: a.x * s, y: a.y * s }; }
export function vlen(a) { return Math.hypot(a.x, a.y); }
export function vnorm(a) { const L = vlen(a) || 1; return { x: a.x / L, y: a.y / L }; }
export class Paddle {
    constructor(x, y, w, h, speed) {
        this.pos = { x, y };
        this.w = w;
        this.h = h;
        this.speed = speed;
    }
    aabb() {
        return { x: this.pos.x - this.w / 2, y: this.pos.y - this.h / 2, w: this.w, h: this.h };
    }
}
export class Ball {
    constructor(x, y, r, speedMin, speedMax) {
        this.pos = { x, y };
        this.vel = { x: 0, y: 0 };
        this.r = r;
        this.speedMin = speedMin;
        this.speedMax = speedMax;
    }
    launch(random) {
        // zufälliger Startwinkel um die Horizontale ±30°
        const sign = random() < 0.5 ? -1 : 1;
        const deg = (random() * 60 - 30) * Math.PI / 180;
        const speed = this.speedMin;
        this.vel.x = Math.cos(deg) * speed * sign;
        this.vel.y = Math.sin(deg) * speed;
    }
}
