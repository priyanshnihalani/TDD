/**
 * Mulberry32 deterministic seeded PRNG.
 * Returns a function yielding numbers in [0, 1).
 */
export function createSeededRng(seed) {
    let state = seed >>> 0;
    return () => {
        state = (state + 0x6d2b79f5) >>> 0;
        let t = Math.imul(state ^ (state >>> 15), 1 | state);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
/**
 * Generates deterministic per-second incoming RPS values for the simulation duration.
 */
export function generateTrafficSeries(profile, failures = []) {
    const duration = Math.max(1, Math.min(3600, Math.round(profile.durationSeconds)));
    const baseRps = Math.max(0, profile.requestsPerSecond);
    const spikeMult = Math.max(1, profile.spikeMultiplier);
    const rng = createSeededRng(profile.seed || 42);
    // Check if a traffic_spike failure is active
    const activeSpikeFailure = failures.find((f) => f.enabled && f.type === 'traffic_spike');
    const failureSpikeMult = activeSpikeFailure?.spikeMultiplier ?? 1;
    const series = [];
    for (let t = 0; t < duration; t++) {
        const progress = duration > 1 ? t / (duration - 1) : 0;
        let rps = baseRps;
        switch (profile.pattern) {
            case 'constant':
                rps = baseRps;
                break;
            case 'gradual_ramp': {
                // Ramps from 25% of baseRps up to baseRps * spikeMult
                const factor = 0.25 + (spikeMult - 0.25) * progress;
                rps = baseRps * factor;
                break;
            }
            case 'sudden_spike': {
                // Spike window between 30% and 65% of duration
                if (progress >= 0.3 && progress <= 0.65) {
                    rps = baseRps * spikeMult;
                }
                else {
                    rps = baseRps;
                }
                break;
            }
            case 'daily_cycle': {
                // Smooth sinusoidal curve from 0.35x to spikeMult
                const wave = (Math.sin(progress * Math.PI * 2 - Math.PI / 2) + 1) / 2; // 0 to 1
                const factor = 0.35 + (spikeMult - 0.35) * wave;
                rps = baseRps * factor;
                break;
            }
            case 'random': {
                // Deterministic seeded variation between 0.6x and 1.4x * spikeMult
                const jitter = 0.6 + rng() * 0.8;
                rps = baseRps * jitter * (spikeMult > 1 ? 1 + (spikeMult - 1) * 0.5 : 1);
                break;
            }
        }
        series.push(Math.round(rps * failureSpikeMult * 100) / 100);
    }
    return series;
}
