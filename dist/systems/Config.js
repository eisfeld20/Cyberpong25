export function createConfig() {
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
            easy: { reactionMs: 120, offsetPx: 30, maxTrackSpeed: 300 },
            medium: { reactionMs: 80, offsetPx: 20, maxTrackSpeed: 420 },
            hard: { reactionMs: 40, offsetPx: 10, maxTrackSpeed: 540 }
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
