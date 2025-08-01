export class AudioSystem {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.musicGain = null;
        this.sfxGain = null;
        this.musicSource = null;
        this.musicBuffer = null;
        this.buffers = {};
        this.ready = false;
        this.initializing = false;
        this.musicOn = true;
        this.sfxOn = true;
    }
    setToggles(musicOn, sfxOn) {
        this.musicOn = musicOn;
        if (this.musicGain)
            this.musicGain.gain.value = musicOn ? 0.6 : 0.0;
        this.sfxOn = sfxOn;
        if (this.sfxGain)
            this.sfxGain.gain.value = sfxOn ? 0.8 : 0.0;
    }
    isReady() { return this.ready; }
    // Must be called after a user interaction due to autoplay policies
    async init() {
        if (this.ready || this.initializing)
            return;
        this.initializing = true;
        try {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) {
                console.warn("[audio] WebAudio not supported");
                return;
            }
            const ctx = new Ctx();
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
        }
        catch (err) {
            console.warn("[audio] init failed:", err);
        }
        finally {
            this.initializing = false;
        }
    }
    async loadAssets() {
        const files = [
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
            }
            catch (e) {
                console.warn("[audio] missing or failed SFX:", f.url);
            }
        }
        try {
            this.musicBuffer = await this.fetchDecode("assets/music/loop.ogg");
        }
        catch (e) {
            console.warn("[audio] missing or failed music:", "assets/music/loop.ogg");
        }
    }
    async fetchDecode(url) {
        const ctx = this.ctx;
        const res = await fetch(url);
        if (!res.ok)
            throw new Error("HTTP " + res.status);
        const arr = await res.arrayBuffer();
        // slice to detach the buffer; decodeAudioData may mutate
        return await ctx.decodeAudioData(arr.slice(0));
    }
    async startMusicLoop() {
        if (!this.ctx || !this.musicGain || !this.musicBuffer)
            return;
        if (!this.musicOn)
            return;
        // Stop previous if any
        if (this.musicSource) {
            try {
                this.musicSource.stop();
            }
            catch { }
            try {
                this.musicSource.disconnect();
            }
            catch { }
        }
        const src = this.ctx.createBufferSource();
        src.buffer = this.musicBuffer;
        src.loop = true;
        src.connect(this.musicGain);
        try {
            src.start(0);
        }
        catch { }
        this.musicSource = src;
    }
    toggleMusic() {
        this.musicOn = !this.musicOn;
        if (this.musicGain)
            this.musicGain.gain.value = this.musicOn ? 0.6 : 0.0;
        if (this.musicOn)
            this.startMusicLoop();
        return this.musicOn;
    }
    toggleSfx() {
        this.sfxOn = !this.sfxOn;
        if (this.sfxGain)
            this.sfxGain.gain.value = this.sfxOn ? 0.8 : 0.0;
        return this.sfxOn;
    }
    playSfx(name, rate = 1.0) {
        if (!this.ctx || !this.sfxGain)
            return;
        if (!this.sfxOn)
            return;
        const buf = this.buffers[name];
        if (!buf)
            return; // graceful if missing
        const src = this.ctx.createBufferSource();
        src.buffer = buf;
        src.playbackRate.value = rate;
        src.connect(this.sfxGain);
        try {
            src.start(0);
        }
        catch { }
    }
}
