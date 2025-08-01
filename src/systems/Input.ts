export type PauseHandler = () => void;
export type RestartHandler = () => void;
export type MenuHandler = () => void;

export class Input {
  private keyDown = new Set<string>();
  private pauseCb: PauseHandler | null = null;
  private restartCb: RestartHandler | null = null;
  private menuCb: MenuHandler | null = null;

  constructor(private target: Window) {
    this.bind();
  }

  private bind() {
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
  public leftUp(): boolean {
    return this.keyDown.has("w");
  }
  public leftDown(): boolean {
    return this.keyDown.has("s");
  }
  public rightUp(): boolean {
    return this.keyDown.has("arrowup");
  }
  public rightDown(): boolean {
    return this.keyDown.has("arrowdown");
  }

  // Callbacks
  public onPause(cb: PauseHandler) { this.pauseCb = cb; }
  public onRestart(cb: RestartHandler) { this.restartCb = cb; }
  public onMenu(cb: MenuHandler) { this.menuCb = cb; }
}