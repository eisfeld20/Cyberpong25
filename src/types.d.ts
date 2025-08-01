// Minimal ambient module declarations so TS resolves .js imports in our TS source.
// We compile TS to JS in ./dist and load ES modules in the browser via index.html.

declare module "./systems/Game.js" {
  export { Game } from "./systems/Game";
}
declare module "./render/Renderer.js" {
  export { Renderer } from "./render/Renderer";
}
declare module "./systems/Input.js" {
  export { Input } from "./systems/Input";
}
declare module "./systems/Config.js" {
  export type { Mode, Difficulty, GameConfig } from "./systems/Config";
  export { createConfig } from "./systems/Config";
}