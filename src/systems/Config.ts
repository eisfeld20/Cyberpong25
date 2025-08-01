export type Mode = "classic" | "arcade";
export type Difficulty = "easy" | "medium" | "hard";

export type AudioConfig = {
  musicOn: boolean;
  sfxOn: boolean;
  masterVolume: number; // 0..1
  musicVolume: number;  // 0..1
  sfxVolume: number;    // 0..1
};

export type PhysicsConfig = {
  fieldWidth: number;
  fieldHeight: number;
  ballRadius: number;
  ballSpeedMin: number;     // px/s
  ballSpeedMax: number;     // px/s
  paddleWidth: number;
  paddleHeight: number;
  paddleSpeed: number;      // px/s
  winPoints: number;
};

export type DifficultyProfile = {
  reactionMs: number;    // input delay of AI
  offsetPx: number;      // aim inaccuracy
  maxTrackSpeed: number; // AI vertical speed cap
};

export type GameConfig = {
  audio: AudioConfig;
  physics: PhysicsConfig;
  difficulty: Record<Difficulty, DifficultyProfile>;
  arcade: {
    powerupSpawnEveryMin: number; // seconds
    powerupSpawnEveryMax: number; // seconds
    laserCooldownMin: number;     // seconds
    laserCooldownMax: number;     // seconds
    laserDuration: number;        // seconds
    laserTelegraph: number;       // seconds
  };
};

export function createConfig(): GameConfig {
  return {
    audio: {
      musicOn: true,
      sfxOn: true,
      masterVolume: 0.9,
      musicVolume: 0.4,
      sfxVolume: 0.9
    },
    physics: {
      fieldWidth: 960,
      fieldHeight: 540,
      ballRadius: 7,
      ballSpeedMin: 360,
      ballSpeedMax: 900,
      paddleWidth: 14,
      paddleHeight: 84,
      paddleSpeed: 520,
      winPoints: 11
    },
    difficulty: {
      easy:   { reactionMs: 120, offsetPx: 30, maxTrackSpeed: 300 },
      medium: { reactionMs:  80, offsetPx: 20, maxTrackSpeed: 420 },
      hard:   { reactionMs:  40, offsetPx: 10, maxTrackSpeed: 540 }
    },
    arcade: {
      powerupSpawnEveryMin: 7,
      powerupSpawnEveryMax: 12,
      laserCooldownMin: 12,
      laserCooldownMax: 18,
      laserDuration: 3,
      laserTelegraph: 1
    }
  };
}