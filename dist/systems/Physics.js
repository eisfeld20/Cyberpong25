export class Physics {
    constructor(cfg) {
        this.cfg = cfg;
    }
    updateBall(ball, dt) {
        ball.pos.x += ball.vel.x * dt;
        ball.pos.y += ball.vel.y * dt;
        // Clamp speed to avoid drift below minimum
        const sp = Math.hypot(ball.vel.x, ball.vel.y);
        if (sp > 0 && sp < ball.speedMin) {
            const k = ball.speedMin / sp;
            ball.vel.x *= k;
            ball.vel.y *= k;
        }
        else if (sp > ball.speedMax) {
            const k = ball.speedMax / sp;
            ball.vel.x *= k;
            ball.vel.y *= k;
        }
    }
    wallBounce(ball) {
        const { fieldHeight } = this.cfg.physics;
        if (ball.pos.y - ball.r <= 0 && ball.vel.y < 0) {
            ball.pos.y = ball.r;
            ball.vel.y *= -1;
        }
        if (ball.pos.y + ball.r >= fieldHeight && ball.vel.y > 0) {
            ball.pos.y = fieldHeight - ball.r;
            ball.vel.y *= -1;
        }
    }
    paddleBounce(ball, paddle) {
        const a = paddle.aabb();
        const nearestX = Math.max(a.x, Math.min(ball.pos.x, a.x + a.w));
        const nearestY = Math.max(a.y, Math.min(ball.pos.y, a.y + a.h));
        const dx = ball.pos.x - nearestX;
        const dy = ball.pos.y - nearestY;
        const dist2 = dx * dx + dy * dy;
        const r = ball.r;
        if (dist2 <= r * r) {
            // Determine side of collision: compare overlap on x vs y to choose normal
            const overlapXLeft = (a.x - (ball.pos.x + r));
            const overlapXRight = ((a.x + a.w) - (ball.pos.x - r));
            const overlapYTop = (a.y - (ball.pos.y + r));
            const overlapYBottom = ((a.y + a.h) - (ball.pos.y - r));
            // Resolve with minimal absolute penetration
            const penLeft = Math.abs(overlapXLeft);
            const penRight = Math.abs(overlapXRight);
            const penTop = Math.abs(overlapYTop);
            const penBottom = Math.abs(overlapYBottom);
            // Choose axis of least penetration to decide reflection normal
            if (Math.min(penLeft, penRight) < Math.min(penTop, penBottom)) {
                // Horizontal resolution
                if (penLeft < penRight) {
                    ball.pos.x = a.x - r - 0.01;
                    if (ball.vel.x > 0)
                        ball.vel.x *= -1;
                }
                else {
                    ball.pos.x = a.x + a.w + r + 0.01;
                    if (ball.vel.x < 0)
                        ball.vel.x *= -1;
                }
            }
            else {
                // Vertical resolution (corner graze)
                if (penTop < penBottom) {
                    ball.pos.y = a.y - r - 0.01;
                    if (ball.vel.y > 0)
                        ball.vel.y *= -1;
                }
                else {
                    ball.pos.y = a.y + a.h + r + 0.01;
                    if (ball.vel.y < 0)
                        ball.vel.y *= -1;
                }
            }
            // After resolution, compute outgoing angle based on hit Y on paddle if we are at horizontal contact
            const isHorizontalContact = ball.pos.x >= a.x + a.w + r * 0.5 || ball.pos.x <= a.x - r * 0.5;
            const speed = Math.min(Math.hypot(ball.vel.x, ball.vel.y) * 1.05, ball.speedMax);
            if (isHorizontalContact) {
                const rel = (ball.pos.y - (a.y + a.h / 2)) / (a.h / 2); // -1..1
                const clampedRel = Math.max(-1, Math.min(1, rel));
                const angle = clampedRel * (Math.PI / 3) * 0.8;
                const isLeftPaddle = ball.pos.x < a.x;
                const dir = isLeftPaddle ? 1 : -1;
                ball.vel.x = Math.cos(angle) * speed * dir;
                ball.vel.y = Math.sin(angle) * speed;
            }
            else {
                // Vertical contact: keep X, invert Y with slight damping to avoid vertical trapping
                const signX = Math.sign(ball.vel.x) || 1;
                ball.vel.x = Math.abs(ball.vel.x) * signX;
                ball.vel.y = -Math.abs(ball.vel.y) * Math.sign(ball.vel.y || 1);
                const sp = Math.hypot(ball.vel.x, ball.vel.y);
                if (sp > 0) {
                    const k = speed / sp;
                    ball.vel.x *= k;
                    ball.vel.y *= k;
                }
            }
        }
    }
    checkGoal(ball) {
        const { fieldWidth } = this.cfg.physics;
        if (ball.pos.x + ball.r < 0)
            return "left"; // right scores
        if (ball.pos.x - ball.r > fieldWidth)
            return "right"; // left scores
        return "none";
    }
}
