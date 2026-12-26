/**
 * Gentle, hospital-ward-friendly Web Audio synthesizer.
 * Uses warm marimba/chime pentatonic tones for encouragement and
 * a soft muffled wooden tap for gentle redirection (never harsh buzzers).
 */
export class AudioEngine {
    constructor() {
        this.ctx = null;
        this.muted = false;
        this.noteIndex = 0;
        // C major pentatonic scale (warm, consonant, always pleasant)
        this.pentatonic = [261.63, 293.66, 329.63, 392.00, 440.00, 523.25];
    }

    unlock() {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (AudioCtx) this.ctx = new AudioCtx();
        }
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
    }

    isMuted() {
        return this.muted;
    }

    toggleMute() {
        this.muted = !this.muted;
        return this.muted;
    }

    /**
     * Warm marimba / wind-chime note on target hit or ignored decoy.
     */
    playSuccess(streak = 1) {
        if (this.muted || !this.ctx) return;
        const now = this.ctx.currentTime;
        const freq = this.pentatonic[this.noteIndex];
        this.noteIndex = (this.noteIndex + 1) % this.pentatonic.length;

        this._playMarimbaNote(freq, now, 0.34, 0.72);

        // Add a soft fifth harmony shimmer when on a nice streak
        if (streak >= 5) {
            this._playMarimbaNote(freq * 1.5, now + 0.055, 0.14, 0.65);
        }
    }

    /**
     * Gentle ascending 3-note chime on 5 / 10 streak milestones.
     */
    playMilestone() {
        if (this.muted || !this.ctx) return;
        const now = this.ctx.currentTime;
        const chord = [523.25, 659.25, 783.99]; // C5 - E5 - G5
        chord.forEach((f, idx) => {
            this._playMarimbaNote(f, now + idx * 0.09, 0.22, 0.85);
        });
    }

    /**
     * Soft, non-startling wooden tap on wrong tap or decoy tap.
     */
    playGentleMiss() {
        if (this.muted || !this.ctx) return;
        const now = this.ctx.currentTime;

        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(195, now);
        osc.frequency.exponentialRampToValueAtTime(132, now + 0.16);

        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.18, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.24);
    }

    _playMarimbaNote(freq, startTime, volume, duration) {
        // Warm fundamental sine
        const osc1 = this.ctx.createOscillator();
        const gain1 = this.ctx.createGain();
        osc1.type = 'sine';
        osc1.frequency.setValueAtTime(freq, startTime);

        gain1.gain.setValueAtTime(0.001, startTime);
        gain1.gain.linearRampToValueAtTime(volume, startTime + 0.018);
        gain1.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

        osc1.connect(gain1);
        gain1.connect(this.ctx.destination);
        osc1.start(startTime);
        osc1.stop(startTime + duration + 0.03);

        // Soft upper harmonic for natural marimba warmth
        const osc2 = this.ctx.createOscillator();
        const gain2 = this.ctx.createGain();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(freq * 2, startTime);

        gain2.gain.setValueAtTime(0.001, startTime);
        gain2.gain.linearRampToValueAtTime(volume * 0.24, startTime + 0.01);
        gain2.gain.exponentialRampToValueAtTime(0.001, startTime + duration * 0.35);

        osc2.connect(gain2);
        gain2.connect(this.ctx.destination);
        osc2.start(startTime);
        osc2.stop(startTime + duration * 0.4);
    }
}
