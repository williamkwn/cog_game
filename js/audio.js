/**
 * Gentle, tablet-safe, hospital-ward-friendly Web Audio synthesizer.
 *
 * Key safeguards against tablet speaker "blast" / clipping / pop artifacts:
 * - Uses latencyHint: 'playback' to prevent buffer underruns under high-DPI WebGL load.
 * - Routes all voices through Lowpass -> Master Gain -> DynamicsCompressorNode (soft limiter)
 *   so overlapping notes can never clip (> 0 dBFS) or overdrive resonant tablet speakers.
 * - Schedules notes with a 12ms lookahead and true 0 -> peak -> 0 gain envelopes to eliminate
 *   DC onset/offset clicks and avoids piling up notes while AudioContext is still resuming.
 * - Uses pure sine waves above tablet enclosure resonance frequencies + miss cooldown.
 */
export class AudioEngine {
    constructor() {
        this.ctx = null;
        this.masterInput = null;
        this.masterGain = null;
        this.limiter = null;
        this.muted = false;
        this.noteIndex = 0;
        this.lastMissAt = 0;
        this.lastSuccessAt = 0;
        // C major pentatonic scale (warm, consonant, always pleasant)
        this.pentatonic = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25];
    }

    unlock() {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;

            try {
                this.ctx = new AudioCtx({ latencyHint: 'playback' });
            } catch {
                this.ctx = new AudioCtx();
            }

            this._buildMasterBus();
        }

        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().then(() => this._playSilentWarmup()).catch(() => {});
        }
    }

    _buildMasterBus() {
        // Gentle warm low-pass filter removes harsh high-frequency tablet speaker buzz
        const lowpass = this.ctx.createBiquadFilter();
        lowpass.type = 'lowpass';
        lowpass.frequency.value = 2400;
        lowpass.Q.value = 0.7;

        // Safe master headroom so tablet hardware loudness/Dolby boosters never saturate
        const masterGain = this.ctx.createGain();
        masterGain.gain.value = 0.55;

        // Soft brickwall-style limiter guarantees zero digital clipping even on overlaps
        const limiter = this.ctx.createDynamicsCompressor();
        limiter.threshold.value = -16;
        limiter.knee.value = 18;
        limiter.ratio.value = 8;
        limiter.attack.value = 0.003;
        limiter.release.value = 0.15;

        lowpass.connect(masterGain);
        masterGain.connect(limiter);
        limiter.connect(this.ctx.destination);

        this.masterInput = lowpass;
        this.masterGain = masterGain;
        this.limiter = limiter;
    }

    /**
     * Plays a 1-sample silent buffer once on unlock to prime iPadOS/Android audio hardware
     * without an initial speaker wake-up pop.
     */
    _playSilentWarmup() {
        if (!this.ctx) return;
        try {
            const buf = this.ctx.createBuffer(1, 1, this.ctx.sampleRate);
            const src = this.ctx.createBufferSource();
            src.buffer = buf;
            src.connect(this.ctx.destination);
            src.start(0);
        } catch {
            // Ignore if already started or unsupported
        }
    }

    isMuted() {
        return this.muted;
    }

    toggleMute() {
        this.muted = !this.muted;
        if (this.masterGain && this.ctx) {
            const now = this.ctx.currentTime;
            this.masterGain.gain.cancelScheduledValues(now);
            this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.55, now, 0.015);
        }
        return this.muted;
    }

    /**
     * Only schedule audio when context is actively running so notes never pile up
     * while suspended and blast all at once upon resume.
     */
    _runWhenReady(fn) {
        if (this.muted) return;
        if (!this.ctx) this.unlock();
        if (!this.ctx || !this.masterInput) return;

        if (this.ctx.state === 'running') {
            fn(this.ctx.currentTime + 0.012);
        } else if (this.ctx.state === 'suspended') {
            this.ctx.resume().then(() => {
                if (!this.muted && this.ctx && this.ctx.state === 'running') {
                    fn(this.ctx.currentTime + 0.015);
                }
            }).catch(() => {});
        }
    }

    /**
     * Warm marimba / wind-chime note on target hit or ignored decoy.
     */
    playSuccess(streak = 1) {
        const nowMs = performance.now();
        if (nowMs - this.lastSuccessAt < 80) return;
        this.lastSuccessAt = nowMs;

        const freq = this.pentatonic[this.noteIndex];
        this.noteIndex = (this.noteIndex + 1) % this.pentatonic.length;

        this._runWhenReady((startTime) => {
            this._playMarimbaNote(freq, startTime, 0.24, 0.68);

            // Soft fifth harmony shimmer on streak >= 5
            if (streak >= 5) {
                this._playMarimbaNote(freq * 1.5, startTime + 0.06, 0.10, 0.58);
            }
        });
    }

    /**
     * Gentle ascending 3-note chime on 5 / 10 streak milestones.
     */
    playMilestone() {
        const nowMs = performance.now();
        if (nowMs - this.lastSuccessAt < 80) return;
        this.lastSuccessAt = nowMs;

        const chord = [523.25, 659.25, 783.99]; // C5 - E5 - G5
        this._runWhenReady((startTime) => {
            chord.forEach((f, idx) => {
                this._playMarimbaNote(f, startTime + idx * 0.095, 0.16, 0.72);
            });
        });
    }

    /**
     * Soft, non-startling wooden tap on wrong tap or decoy tap.
     * Uses a pure sine sweep above tablet speaker resonance with 140ms debounce.
     */
    playGentleMiss() {
        const nowMs = performance.now();
        if (nowMs - this.lastMissAt < 140) return;
        this.lastMissAt = nowMs;

        this._runWhenReady((startTime) => {
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(280, startTime);
            osc.frequency.exponentialRampToValueAtTime(210, startTime + 0.14);

            // Click-free 0 -> peak -> 0 envelope
            gain.gain.setValueAtTime(0, startTime);
            gain.gain.linearRampToValueAtTime(0.14, startTime + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0008, startTime + 0.18);
            gain.gain.linearRampToValueAtTime(0, startTime + 0.21);

            osc.connect(gain);
            gain.connect(this.masterInput);
            osc.onended = () => {
                osc.disconnect();
                gain.disconnect();
            };

            osc.start(startTime);
            osc.stop(startTime + 0.23);
        });
    }

    _playMarimbaNote(freq, startTime, volume, duration) {
        // Warm fundamental sine with true 0 -> peak -> 0 envelope
        const osc1 = this.ctx.createOscillator();
        const gain1 = this.ctx.createGain();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(freq, startTime);

        gain1.gain.setValueAtTime(0, startTime);
        gain1.gain.linearRampToValueAtTime(volume, startTime + 0.024);
        gain1.gain.exponentialRampToValueAtTime(0.0008, startTime + duration);
        gain1.gain.linearRampToValueAtTime(0, startTime + duration + 0.025);

        osc1.connect(gain1);
        gain1.connect(this.masterInput);
        osc1.onended = () => {
            osc1.disconnect();
            gain1.disconnect();
        };
        osc1.start(startTime);
        osc1.stop(startTime + duration + 0.04);

        // Subtle second harmonic for marimba warmth
        const osc2 = this.ctx.createOscillator();
        const gain2 = this.ctx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(freq * 2, startTime);

        const harmDur = duration * 0.35;
        gain2.gain.setValueAtTime(0, startTime);
        gain2.gain.linearRampToValueAtTime(volume * 0.2, startTime + 0.018);
        gain2.gain.exponentialRampToValueAtTime(0.0008, startTime + harmDur);
        gain2.gain.linearRampToValueAtTime(0, startTime + harmDur + 0.02);

        osc2.connect(gain2);
        gain2.connect(this.masterInput);
        osc2.onended = () => {
            osc2.disconnect();
            gain2.disconnect();
        };
        osc2.start(startTime);
        osc2.stop(startTime + harmDur + 0.035);
    }
}
