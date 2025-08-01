// Grund-Entities (Skeletons) für Ball und Paddle, einfache Vektorfunktionen

export type Vec2 = { x: number; y: number };

export function vadd(a: Vec2, b: Vec2): Vec2 { return { x: a.x + b.x, y: a.y + b.y }; }
export function vsub(a: Vec2, b: Vec2): Vec2 { return { x: a.x - b.x, y: a.y - b.y }; }
export function vscale(a: Vec2, s: number): Vec2 { return { x: a.x * s, y: a.y * s }; }
export function vlen(a: Vec2): number { return Math.hypot(a.x, a.y); }
export function vnorm(a: Vec2): Vec2 { const L = vlen(a) || 1; return { x: a.x / L, y: a.y / L }; }

export class Paddle {
  pos: Vec2; // center position
  w: number;
  h: number;
  speed: number; // vertical speed cap
  growUntil?: number; // timestamp until growth effect lasts
  stickyUntil?: number; // timestamp until sticky effect lasts
  constructor(x: number, y: number, w: number, h: number, speed: number) {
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
  pos: Vec2;
  vel: Vec2;
  r: number;
  speedMin: number;
  speedMax: number;
  isClone?: boolean; // for multi-ball clones
  expiresAt?: number; // timestamp when clone expires
  constructor(x: number, y: number, r: number, speedMin: number, speedMax: number) {
    this.pos = { x, y };
    this.vel = { x: 0, y: 0 };
    this.r = r;
    this.speedMin = speedMin;
    this.speedMax = speedMax;
  }
  launch(random: () => number) {
    // zufälliger Startwinkel um die Horizontale ±30°
    const sign = random() < 0.5 ? -1 : 1;
    const deg = (random() * 60 - 30) * Math.PI / 180;
    const speed = this.speedMin;
    this.vel.x = Math.cos(deg) * speed * sign;
    this.vel.y = Math.sin(deg) * speed;
  }
}