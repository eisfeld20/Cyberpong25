export type SfxName = "hit" | "score" | "powerup" | "lazer_on" | "lazer_off";

type LoadedBufferMap = Partial<Record<SfxName, AudioBuffer>>;

export class AudioSystem {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;

  private musicSource: AudioBufferSourceNode | null = null;
  private musicBuffer: AudioBuffer | null = null;

  private buffers: LoadedBufferMap = {};
  private ready = false;
  private initializing = false;

  private musicOn = true;
  private sfxOn = true;

  constructor() {}

  public setToggles(musicOn: boolean, sfxOn: boolean) {
    this.musicOn = musicOn;
    if (this.musicGain) this.musicGain.gain.value = musicOn ? 0.6 : 0.0;
    this.sfxOn = sfxOn;
    if (this.sfxGain) this.sfxGain.gain.value = sfxOn ? 0.8 : 0.0;
  }

  public isReady() { return this.ready; }

  // Must be called after a user interaction due to autoplay policies
  public async init(): Promise<void> {
    if (this.ready || this.initializing) return;
    this.initializing = true;
    try {
      const Ctx: any = (window as any).AudioContext || (window as any).webkitAudioContext;
      if (!Ctx) {
        console.warn("[audio] WebAudio not supported");
        return;
      }
      const ctx: AudioContext = new Ctx();
      this.ctx = ctx;

      const master = ctx.createGain();
      const music = ctx.createGain();
      const sfx = ctx.createGain();

      // initial gains
      master.gain.value = 1.0;
      music.gain.value = this.musicOn ? 0.6 : 0.0;
      sfx.gain.value = this.sfxOn ? 0.8 : 0.0;

      music.connect(master);
      sfx.connect(master);
      master.connect(ctx.destination);

      this.masterGain = master;
      this.musicGain = music;
      this.sfxGain = sfx;

      await this.loadAssets();
      await this.startMusicLoop();

      this.ready = true;
    } catch (err) {
      console.warn("[audio] init failed:", err);
    } finally {
      this.initializing = false;
    }
  }

  private async loadAssets(): Promise<void> {
    const files: { name: SfxName; url: string }[] = [
      { name: "hit", url: "assets/sfx/hit.wav" },
      { name: "score", url: "assets/sfx/score.wav" },
      { name: "powerup", url: "assets/sfx/powerup.wav" },
      { name: "lazer_on", url: "assets/sfx/lazer_on.wav" },
      { name: "lazer_off", url: "assets/sfx/lazer_off.wav" },
    ];

    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      try {
        this.buffers[f.name] = await this.fetchDecode(f.url);
      } catch (e) {
        console.warn("[audio] missing or failed SFX:", f.url);
      }
    }

    try {
      this.musicBuffer = await this.fetchDecode("assets/music/loop.ogg");
    } catch (e) {
      console.warn("[audio] missing or failed music:", "assets/music/loop.ogg");
    }
  }

  private async fetchDecode(url: string): Promise<AudioBuffer> {
    const ctx = this.ctx!;
    const res = await fetch(url);
    if (!res.ok) throw new Error("HTTP " + res.status);
    const arr = await res.arrayBuffer();
    // slice to detach the buffer; decodeAudioData may mutate
    return await ctx.decodeAudioData(arr.slice(0));
  }

  private async startMusicLoop() {
    if (!this.ctx || !this.musicGain || !this.musicBuffer) return;
    if (!this.musicOn) return;

    // Stop previous if any
    if (this.musicSource) {
      try { this.musicSource.stop(); } catch {}
      try { this.musicSource.disconnect(); } catch {}
    }
    const src = this.ctx.createBufferSource();
    src.buffer = this.musicBuffer;
    src.loop = true;
    src.connect(this.musicGain);
    try { src.start(0); } catch {}
    this.musicSource = src;
  }

  public toggleMusic(): boolean {
    this.musicOn = !this.musicOn;
    if (this.musicGain) this.musicGain.gain.value = this.musicOn ? 0.6 : 0.0;
    if (this.musicOn) this.startMusicLoop();
    return this.musicOn;
  }

  public toggleSfx(): boolean {
    this.sfxOn = !this.sfxOn;
    if (this.sfxGain) this.sfxGain.gain.value = this.sfxOn ? 0.8 : 0.0;
    return this.sfxOn;
  }

  public playSfx(name: SfxName, rate = 1.0) {
    if (!this.ctx || !this.sfxGain) return;
    if (!this.sfxOn) return;
    const buf = this.buffers[name];
    if (!buf) return; // graceful if missing
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = rate;
    src.connect(this.sfxGain);
    try { src.start(0); } catch {}
  }
}