export class Input {
    constructor(target) {
        this.target = target;
        this.keyDown = new Set();
        this.pauseCb = null;
        this.restartCb = null;
        this.menuCb = null;
        this.bind();
    }
    bind() {
        this.target.addEventListener("keydown", (e) => {
            this.keyDown.add(e.key.toLowerCase());
            // Pause (P)
            if (e.key.toLowerCase() === "p") {
                this.pauseCb?.();
            }
            // Restart (R)
            if (e.key.toLowerCase() === "r") {
                this.restartCb?.();
            }
            // Menu (Esc)
            if (e.key === "Escape") {
                this.menuCb?.();
            }
        });
        this.target.addEventListener("keyup", (e) => {
            this.keyDown.delete(e.key.toLowerCase());
        });
        // Prevent arrow keys scrolling
        this.target.addEventListener("keydown", (e) => {
            if (["ArrowUp", "ArrowDown", " "].includes(e.key)) {
                e.preventDefault();
            }
        }, { passive: false });
    }
    // Player input queries
    leftUp() {
        return this.keyDown.has("w");
    }
    leftDown() {
        return this.keyDown.has("s");
    }
    rightUp() {
        return this.keyDown.has("arrowup");
    }
    rightDown() {
        return this.keyDown.has("arrowdown");
    }
    // Callbacks
    onPause(cb) { this.pauseCb = cb; }
    onRestart(cb) { this.restartCb = cb; }
    onMenu(cb) { this.menuCb = cb; }
}
