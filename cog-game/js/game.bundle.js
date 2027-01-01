/* ==========================================================================
   反應力訓練活動 — 離線直開整合版（支援 file:// 與平板零伺服器直接執行）
   ========================================================================== */
(function () {
  const THREE = window.THREE;
  const ASSETS = window.COG_GAME_ASSETS;

  function loadDataUriTexture(dataUri) {
    const img = new Image();
    const tex = new THREE.Texture(img);
    tex.colorSpace = THREE.SRGBColorSpace;
    img.onload = function () {
      tex.needsUpdate = true;
    };
    img.src = dataUri;
    if (img.complete && img.naturalWidth > 0) {
      tex.needsUpdate = true;
    }
    return tex;
  }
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
class AudioEngine {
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



/**
 * Generates crisp soft-bokeh sprite textures for realistic atmospheric particles
 * (sunlit pollen bokeh, glistening translucent water bubbles, starlight glints, golden petals).
 */
function createBokehTexture() {
    const s = 128;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(s / 2, s / 2, 2, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    g.addColorStop(0.45, 'rgba(255, 248, 215, 0.65)');
    g.addColorStop(0.78, 'rgba(255, 235, 175, 0.18)');
    g.addColorStop(1, 'rgba(255, 235, 175, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function createBubbleTexture() {
    const s = 128;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d');
    const cx = s / 2;
    const r = s * 0.42;

    // Translucent aqua interior
    const fill = ctx.createRadialGradient(cx - r * 0.25, cx - r * 0.25, r * 0.1, cx, cx, r);
    fill.addColorStop(0, 'rgba(255, 255, 255, 0.35)');
    fill.addColorStop(0.7, 'rgba(180, 245, 255, 0.12)');
    fill.addColorStop(0.92, 'rgba(215, 252, 255, 0.55)');
    fill.addColorStop(1, 'rgba(215, 252, 255, 0)');
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(cx, cx, r, 0, Math.PI * 2);
    ctx.fill();

    // Crisp glass specular highlight crescent
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.35, cx - r * 0.35, r * 0.22, r * 0.11, -Math.PI / 4, 0, Math.PI * 2);
    ctx.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function createStarGlintTexture() {
    const s = 128;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d');
    const cx = s / 2;

    // Soft core glow
    const g = ctx.createRadialGradient(cx, cx, 1, cx, cx, cx);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.25, 'rgba(255, 244, 200, 0.72)');
    g.addColorStop(0.6, 'rgba(255, 220, 140, 0.16)');
    g.addColorStop(1, 'rgba(255, 220, 140, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);

    // Subtle 4-point diffraction cross
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx, 14);
    ctx.lineTo(cx, s - 14);
    ctx.moveTo(14, cx);
    ctx.lineTo(s - 14, cx);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function createPetalTexture() {
    const s = 128;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d');
    const cx = s / 2;
    const cy = s / 2;

    const grad = ctx.createLinearGradient(cx, 12, cx, s - 12);
    grad.addColorStop(0, '#fff275');
    grad.addColorStop(0.55, '#ffc300');
    grad.addColorStop(1, '#e68a00');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx, 12);
    ctx.bezierCurveTo(cx + 34, 34, cx + 30, 92, cx, s - 12);
    ctx.bezierCurveTo(cx - 30, 92, cx - 34, 34, cx, 12);
    ctx.closePath();
    ctx.fill();

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function createSoftRingTexture() {
    const s = 256;
    const c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    const ctx = c.getContext('2d');
    const cx = s / 2;

    const g = ctx.createRadialGradient(cx, cx, cx * 0.65, cx, cx, cx);
    g.addColorStop(0, 'rgba(255, 255, 255, 0)');
    g.addColorStop(0.45, 'rgba(255, 255, 255, 0.9)');
    g.addColorStop(0.75, 'rgba(255, 255, 255, 0.35)');
    g.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

/**
 * Photorealistic atmospheric particles: soft bokeh pollen, glistening bubbles,
 * sunlit petals, star glints, rocket spark trails, and luminous expanding rings.
 */
class EffectsManager {
    constructor(scene) {
        this.scene = scene;
        this.particles = [];
        this.rings = [];
        this.shootingStars = [];

        this.bokehTex = createBokehTexture();
        this.bubbleTex = createBubbleTexture();
        this.starTex = createStarGlintTexture();
        this.petalTex = createPetalTexture();
        this.ringTex = createSoftRingTexture();

        this.quadGeo = new THREE.PlaneGeometry(1, 1);
    }

    getSharedTextures() {
        return {
            bokeh: this.bokehTex,
            bubble: this.bubbleTex,
            star: this.starTex
        };
    }

    /**
     * Celebratory realistic 3D burst (golden petals / real bubbles / luminous sparks) + soft glow ring.
     */
    spawnHitEffect(position, level, scale = 1) {
        const count = level === 1 ? 16 : (level === 2 ? 14 : 18);

        for (let i = 0; i < count; i++) {
            let map = this.petalTex;
            let color = 0xffffff;
            let blending = THREE.NormalBlending;

            if (level === 1) {
                // Mix of realistic golden sunflower petals & warm sunlit bokeh sparkles
                const isPetal = i % 3 !== 0;
                map = isPetal ? this.petalTex : this.bokehTex;
                color = isPetal ? 0xffffff : 0xfff3b0;
                blending = isPetal ? THREE.NormalBlending : THREE.AdditiveBlending;
            } else if (level === 2) {
                map = this.bubbleTex;
                color = 0xdffbff;
                blending = THREE.NormalBlending;
            } else {
                map = this.starTex;
                const spaceCols = [0xffe599, 0xffbe6b, 0xfff8dc, 0x9de0ff];
                color = spaceCols[i % spaceCols.length];
                blending = THREE.AdditiveBlending;
            }

            const mat = new THREE.MeshBasicMaterial({
                map,
                color,
                transparent: true,
                opacity: 0.95,
                blending,
                side: THREE.DoubleSide,
                depthWrite: false
            });

            const mesh = new THREE.Mesh(this.quadGeo, mat);
            mesh.position.copy(position);
            mesh.position.z += 0.35;

            const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.42;
            const speed = (1.8 + Math.random() * 2.2) * scale;
            const baseScale = (0.28 + Math.random() * 0.34) * scale;
            mesh.scale.setScalar(baseScale);

            const vx = Math.cos(angle) * speed;
            const vy = Math.sin(angle) * speed + (level === 2 ? 1.2 * scale : 0.35 * scale);
            const vz = (Math.random() - 0.3) * 1.4;

            this.scene.add(mesh);
            this.particles.push({
                mesh,
                vx,
                vy,
                vz,
                gravity: level === 1 ? -1.8 : (level === 2 ? 1.35 : -0.25),
                spinX: level === 1 ? (Math.random() - 0.5) * 4.0 : 0,
                spinY: level === 1 ? (Math.random() - 0.5) * 4.0 : 0,
                spinZ: (Math.random() - 0.5) * 3.5,
                life: 0,
                maxLife: 0.8 + Math.random() * 0.38,
                baseScale
            });
        }

        const ringColors = { 1: 0xffe082, 2: 0xa0f0ff, 3: 0xffd580 };
        this.spawnRing(position, ringColors[level] || 0xffe082, scale * 1.6, 0.58);
    }

    spawnDecoySuccessRing(position, scale = 1) {
        this.spawnRing(position, 0x8ef0b4, scale * 1.45, 0.65);
    }

    spawnGentleWarningRing(position, scale = 1) {
        this.spawnRing(position, 0xffc46b, scale * 1.3, 0.48);
    }

    spawnRing(position, color, maxScale = 2.0, duration = 0.58) {
        const mat = new THREE.MeshBasicMaterial({
            map: this.ringTex,
            color,
            transparent: true,
            opacity: 0.85,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const ring = new THREE.Mesh(this.quadGeo, mat);
        ring.position.copy(position);
        ring.position.z += 0.25;
        ring.scale.setScalar(0.55 * maxScale);
        this.scene.add(ring);

        this.rings.push({
            mesh: ring,
            life: 0,
            maxLife: duration,
            startScale: 0.55 * maxScale,
            endScale: 2.35 * maxScale
        });
    }

    /**
     * Luminous golden-orange rocket thruster trail sparks.
     */
    spawnRocketTrail(position, scale = 1) {
        const colors = [0xffe082, 0xffab40, 0xfff5c0];
        const mat = new THREE.MeshBasicMaterial({
            map: this.bokehTex,
            color: colors[Math.floor(Math.random() * colors.length)],
            transparent: true,
            opacity: 0.78,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const mesh = new THREE.Mesh(this.quadGeo, mat);
        mesh.position.copy(position);
        mesh.position.z -= 0.08;
        const baseScale = (0.28 + Math.random() * 0.22) * scale;
        mesh.scale.setScalar(baseScale);

        this.scene.add(mesh);
        this.particles.push({
            mesh,
            vx: (Math.random() - 0.5) * 0.45,
            vy: (Math.random() - 0.5) * 0.45,
            vz: -0.15,
            gravity: 0,
            spinX: 0,
            spinY: 0,
            spinZ: 0,
            life: 0,
            maxLife: 0.45,
            baseScale
        });
    }

    /**
     * Gentle celebratory background flourish on 5 / 10 streak milestones.
     */
    triggerComboFlourish(level, worldWidth, worldHeight) {
        if (level === 3) {
            const mat = new THREE.MeshBasicMaterial({
                map: this.starTex,
                color: 0xfff4c2,
                transparent: true,
                opacity: 0.95,
                blending: THREE.AdditiveBlending,
                depthWrite: false
            });
            const star = new THREE.Mesh(this.quadGeo, mat);
            star.scale.set(1.1, 0.32, 1);
            star.rotation.z = -0.3;
            star.position.set(
                -worldWidth * 0.48,
                worldHeight * (0.22 + Math.random() * 0.16),
                -2.8
            );
            this.scene.add(star);
            this.shootingStars.push({
                mesh: star,
                vx: worldWidth * 0.75,
                vy: -worldHeight * 0.24,
                life: 0,
                maxLife: 1.35
            });
            return;
        }

        const count = 12;
        for (let i = 0; i < count; i++) {
            const isOcean = level === 2;
            const mat = new THREE.MeshBasicMaterial({
                map: isOcean ? this.bubbleTex : this.bokehTex,
                color: isOcean ? 0xdffbff : 0xffe896,
                transparent: true,
                opacity: 0.78,
                blending: isOcean ? THREE.NormalBlending : THREE.AdditiveBlending,
                depthWrite: false
            });
            const mesh = new THREE.Mesh(this.quadGeo, mat);
            mesh.position.set(
                (Math.random() - 0.5) * worldWidth * 0.85,
                -worldHeight * 0.48 - Math.random() * 1.2,
                -1.8 - Math.random() * 2.0
            );
            const baseScale = 0.26 + Math.random() * 0.36;
            mesh.scale.setScalar(baseScale);
            this.scene.add(mesh);

            this.particles.push({
                mesh,
                vx: (Math.random() - 0.5) * 0.55,
                vy: (isOcean ? 2.2 : 1.55) + Math.random() * 1.0,
                vz: 0,
                gravity: 0,
                spinX: 0,
                spinY: 0,
                spinZ: 0.6,
                life: 0,
                maxLife: 2.3 + Math.random() * 0.8,
                baseScale
            });
        }
    }

    update(dt) {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.life += dt;
            if (p.life >= p.maxLife) {
                this.scene.remove(p.mesh);
                p.mesh.material.dispose();
                this.particles.splice(i, 1);
                continue;
            }
            const t = p.life / p.maxLife;
            p.vy += p.gravity * dt;
            p.mesh.position.x += p.vx * dt;
            p.mesh.position.y += p.vy * dt;
            p.mesh.position.z += p.vz * dt;

            p.mesh.rotation.x += p.spinX * dt;
            p.mesh.rotation.y += p.spinY * dt;
            p.mesh.rotation.z += p.spinZ * dt;

            const fade = 1 - t * t;
            p.mesh.material.opacity = fade * 0.92;
            p.mesh.scale.setScalar(p.baseScale * (0.35 + 0.65 * fade));
        }

        for (let i = this.rings.length - 1; i >= 0; i--) {
            const r = this.rings[i];
            r.life += dt;
            if (r.life >= r.maxLife) {
                this.scene.remove(r.mesh);
                r.mesh.material.dispose();
                this.rings.splice(i, 1);
                continue;
            }
            const t = r.life / r.maxLife;
            const easeOut = 1 - Math.pow(1 - t, 3);
            const s = THREE.MathUtils.lerp(r.startScale, r.endScale, easeOut);
            r.mesh.scale.setScalar(s);
            r.mesh.material.opacity = (1 - t) * 0.85;
        }

        for (let i = this.shootingStars.length - 1; i >= 0; i--) {
            const s = this.shootingStars[i];
            s.life += dt;
            if (s.life >= s.maxLife) {
                this.scene.remove(s.mesh);
                s.mesh.material.dispose();
                this.shootingStars.splice(i, 1);
                continue;
            }
            const t = s.life / s.maxLife;
            s.mesh.position.x += s.vx * dt;
            s.mesh.position.y += s.vy * dt;
            s.mesh.material.opacity = Math.sin(t * Math.PI) * 0.95;
        }
    }

    clear() {
        for (const p of this.particles) {
            this.scene.remove(p.mesh);
            p.mesh.material.dispose();
        }
        this.particles.length = 0;

        for (const r of this.rings) {
            this.scene.remove(r.mesh);
            r.mesh.material.dispose();
        }
        this.rings.length = 0;

        for (const s of this.shootingStars) {
            this.scene.remove(s.mesh);
            s.mesh.material.dispose();
        }
        this.shootingStars.length = 0;
    }

    dispose() {
        this.clear();
        this.quadGeo.dispose();
        this.bokehTex.dispose();
        this.bubbleTex.dispose();
        this.starTex.dispose();
        this.petalTex.dispose();
        this.ringTex.dispose();
    }
}



/**
 * Asset paths for all 6 photorealistic transparent WebP subjects.
 */
const SUBJECT_ASSET_URLS = {
    1: { target: ASSETS.target_1, decoy: ASSETS.decoy_1 },
    2: { target: ASSETS.target_2, decoy: ASSETS.decoy_2 },
    3: { target: ASSETS.target_3, decoy: ASSETS.decoy_3 }
};

const VERTEX_SHADER = /* glsl */ `
    uniform float uTime;
    uniform float uBloom;
    uniform int uMode; // 0=sunflower, 1=grass, 2=fish, 3=jellyfish, 4=rocket, 5=satellite

    varying vec2 vUv;
    varying float vDepthGlow;

    void main() {
        vUv = uv;
        vec3 pos = position;
        vec2 centered = uv - 0.5;
        float dist = length(centered);
        vDepthGlow = 0.0;

        // Subtle 2.5D convex curvature so every subject catches light like a real 3D form
        float dome = max(0.0, 0.24 - dist * dist * 0.85);
        pos.z += dome * 0.55;

        if (uMode == 0) {
            // Sunflower: petals unfurl outward in 3D as uBloom goes 0 -> 1 + gentle breeze ripple
            float petalZone = smoothstep(0.16, 0.46, dist);
            float curl = (1.0 - uBloom) * petalZone;
            pos.z += curl * 0.52;
            pos.xy *= 1.0 - curl * 0.22;
            float angle = atan(centered.y, centered.x);
            pos.z += sin(uTime * 2.2 + angle * 5.0) * 0.045 * petalZone;
            vDepthGlow = petalZone * 0.15;
        } else if (uMode == 1) {
            // Grass clump: rooted at bottom (uv.y = 0), tips sway smoothly in a meadow breeze
            float swayWeight = pow(clamp(uv.y, 0.0, 1.0), 1.65);
            float breeze = sin(uTime * 2.1 + uv.x * 3.5) * 0.14 + sin(uTime * 3.6 + uv.x * 7.0) * 0.035;
            pos.x += breeze * swayWeight;
            pos.z += cos(uTime * 1.9 + uv.x * 4.0) * 0.08 * swayWeight;
        } else if (uMode == 2) {
            // Blue fish: head (right, uv.x -> 1) stays steady, rear body & tail (uv.x -> 0) swish in real S-curve!
            float tailWeight = pow(clamp(1.0 - uv.x, 0.0, 1.0), 1.45);
            float swimWave = sin(uTime * 6.2 - uv.x * 5.2);
            pos.z += swimWave * 0.22 * tailWeight;
            pos.y += swimWave * 0.045 * tailWeight;
            // Subtle glossy scale highlight wave
            vDepthGlow = (sin(uTime * 3.0 + uv.x * 8.0 + uv.y * 4.0) * 0.5 + 0.5) * 0.18;
        } else if (uMode == 3) {
            // Purple jellyfish: dome (uv.y > 0.54) pulses smoothly, tentacles below undulate organically
            float bellMask = smoothstep(0.46, 0.72, uv.y);
            float tentacleMask = smoothstep(0.62, 0.15, uv.y);
            float pulse = sin(uTime * 2.5);
            pos.x *= 1.0 + pulse * 0.075 * bellMask;
            pos.y += -pulse * 0.045 * bellMask;
            pos.z += pulse * 0.10 * bellMask;

            float wave = sin(uTime * 3.1 - uv.y * 7.5 + uv.x * 3.5);
            pos.x += wave * 0.11 * tentacleMask;
            pos.z += cos(uTime * 2.7 - uv.y * 6.0) * 0.09 * tentacleMask;
            vDepthGlow = (0.5 + 0.5 * pulse) * 0.24;
        } else if (uMode == 4) {
            // Rocket: crisp solid metallic body, flickering flame plume below uv.y < 0.24
            float flameMask = smoothstep(0.26, 0.06, uv.y);
            float flicker = sin(uTime * 26.0) * 0.07 + cos(uTime * 37.0) * 0.04;
            pos.y -= flameMask * (0.04 + flicker);
            pos.x += sin(uTime * 22.0 + uv.y * 18.0) * 0.03 * flameMask;
            // Sweeping metallic specular sheen across the painted hull
            vDepthGlow = smoothstep(0.24, 0.4, uv.y) * (sin(uTime * 2.2 + uv.x * 5.0 - uv.y * 3.0) * 0.5 + 0.5) * 0.14;
        } else if (uMode == 5) {
            // Satellite: solid metallic rig with subtle floating micro-sheen across solar panels
            vDepthGlow = (sin(uTime * 1.8 + uv.x * 4.0 + uv.y * 3.0) * 0.5 + 0.5) * 0.16;
        }

        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    }
`;

const FRAGMENT_SHADER = /* glsl */ `
    uniform sampler2D uMap;
    uniform float uTime;
    uniform float uOpacity;
    uniform float uHighlight;
    uniform vec3 uRimTint;
    uniform int uMode;

    varying vec2 vUv;
    varying float vDepthGlow;

    void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.02) discard;

        vec3 col = tex.rgb;

        // Subtle world-matched live lighting shimmer (sunlight / ocean caustics / starlight sheen)
        if (uMode == 2) {
            // Subtle warm sunlit underwater caustic ripple across the orange clownfish scales
            float caustic = sin(vUv.x * 14.0 + uTime * 2.6) * sin(vUv.y * 10.0 - uTime * 1.9);
            col += vec3(0.28, 0.22, 0.08) * max(0.0, caustic) * 0.22;
        } else if (uMode == 3) {
            // Gentle bioluminescent breathing on jellyfish
            col *= 1.04 + vDepthGlow * 0.45;
        } else if (uMode == 0) {
            // Warm sunlit glow on golden sunflower petals
            col += vec3(0.14, 0.10, 0.02) * vDepthGlow;
        } else if (uMode == 4 || uMode == 5) {
            // Crisp metallic light glint in outer space
            col += uRimTint * vDepthGlow * 0.65;
        }

        // Gentle boost on hit pop or soft amber cue on decoy tap
        col = mix(col, col + uRimTint * 0.32, clamp(uHighlight, 0.0, 1.0));

        gl_FragColor = vec4(col, tex.a * uOpacity);
    }
`;

/**
 * Generates a soft radial glow texture for subtle 3D depth separation behind subjects.
 */
function createSoftAuraTexture(innerRgba, midRgba) {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const g = ctx.createRadialGradient(size / 2, size / 2, 4, size / 2, size / 2, size / 2);
    g.addColorStop(0.0, innerRgba);
    g.addColorStop(0.45, midRgba);
    g.addColorStop(1.0, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

/**
 * Loads and caches all photorealistic subject WebP textures cleanly at startup.
 */
class SubjectLibrary {
    constructor(renderer) {
        this.loader = new THREE.TextureLoader();
        this.maxAnisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
        this.textures = {};
        this.auraTextures = {
            target1: createSoftAuraTexture('rgba(255, 240, 170, 0.42)', 'rgba(255, 224, 120, 0.16)'),
            decoy1: createSoftAuraTexture('rgba(20, 55, 25, 0.24)', 'rgba(20, 55, 25, 0.08)'),
            target2: createSoftAuraTexture('rgba(255, 224, 150, 0.36)', 'rgba(255, 175, 80, 0.12)'),
            decoy2: createSoftAuraTexture('rgba(255, 115, 168, 0.42)', 'rgba(235, 70, 140, 0.14)'),
            target3: createSoftAuraTexture('rgba(255, 200, 120, 0.32)', 'rgba(255, 145, 70, 0.10)'),
            decoy3: createSoftAuraTexture('rgba(160, 210, 255, 0.28)', 'rgba(90, 150, 230, 0.08)')
        };

        this.planeGeo = new THREE.PlaneGeometry(2.15, 2.15, 32, 32);
        this.auraGeo = new THREE.PlaneGeometry(2.75, 2.75);

        // Preload all 6 WebP textures in parallel
        for (const level of [1, 2, 3]) {
            for (const role of ['target', 'decoy']) {
                const key = `${role}${level}`;
                const url = SUBJECT_ASSET_URLS[level][role];
                const tex = loadDataUriTexture(url);
                tex.colorSpace = THREE.SRGBColorSpace;
                tex.anisotropy = this.maxAnisotropy;
                tex.minFilter = THREE.LinearMipmapLinearFilter;
                tex.magFilter = THREE.LinearFilter;
                this.textures[key] = tex;
            }
        }
    }

    /**
     * Creates a live animated 2.5D photorealistic mesh with organic GLSL shader motion
     * and a subtle depth-separation aura plane behind it.
     */
    createSubject(level, isDecoy) {
        const key = `${isDecoy ? 'decoy' : 'target'}${level}`;
        const modeMap = {
            target1: 0,
            decoy1: 1,
            target2: 2,
            decoy2: 3,
            target3: 4,
            decoy3: 5
        };
        const rimTints = {
            target1: new THREE.Color(0xffe082),
            decoy1: new THREE.Color(0xa5d6a7),
            target2: new THREE.Color(0xffd27d),
            decoy2: new THREE.Color(0xff8ec2),
            target3: new THREE.Color(0xffd08a),
            decoy3: new THREE.Color(0xc4e0ff)
        };

        const root = new THREE.Group();

        // Soft depth-separation glow / contact shadow slightly behind the subject
        const auraMat = new THREE.MeshBasicMaterial({
            map: this.auraTextures[key],
            transparent: true,
            opacity: 0.85,
            depthWrite: false
        });
        const auraMesh = new THREE.Mesh(this.auraGeo, auraMat);
        auraMesh.position.z = -0.18;
        root.add(auraMesh);

        // Photorealistic curved 2.5D subject mesh with organic GLSL motion
        const uniforms = {
            uMap: { value: this.textures[key] },
            uTime: { value: 0 },
            uBloom: { value: 1 },
            uOpacity: { value: 1 },
            uHighlight: { value: 0 },
            uRimTint: { value: rimTints[key] },
            uMode: { value: modeMap[key] }
        };

        const mat = new THREE.ShaderMaterial({
            vertexShader: VERTEX_SHADER,
            fragmentShader: FRAGMENT_SHADER,
            uniforms,
            transparent: true,
            side: THREE.DoubleSide,
            depthWrite: false
        });

        const mesh = new THREE.Mesh(this.planeGeo, mat);
        root.add(mesh);

        root.userData.hitRadius = 1.06;
        root.userData.uniforms = uniforms;
        root.userData.auraMat = auraMat;

        root.userData.setOpacity = (alpha) => {
            uniforms.uOpacity.value = alpha;
            auraMat.opacity = alpha * 0.85;
        };

        root.userData.setHighlight = (amount) => {
            uniforms.uHighlight.value = amount;
        };

        root.userData.update = (time, bloom = 1) => {
            uniforms.uTime.value = time;
            uniforms.uBloom.value = bloom;

            // Subtle natural 3D perspective breathing so the subject feels alive in space
            if (level === 1 && !isDecoy) {
                mesh.rotation.y = Math.sin(time * 0.9) * 0.14;
                mesh.rotation.x = Math.cos(time * 0.7) * 0.06;
            } else if (level === 1 && isDecoy) {
                mesh.rotation.y = Math.sin(time * 0.7) * 0.08;
            } else if (level === 3 && isDecoy) {
                // Satellite gently pitches and drifts in 3D space
                mesh.rotation.z = Math.sin(time * 0.55) * 0.16;
                mesh.rotation.y = Math.sin(time * 0.85) * 0.22;
                mesh.rotation.x = Math.cos(time * 0.65) * 0.12;
            }
        };

        return root;
    }

    dispose() {
        this.planeGeo.dispose();
        this.auraGeo.dispose();
        Object.values(this.textures).forEach(t => t.dispose());
        Object.values(this.auraTextures).forEach(t => t.dispose());
    }
}





const BG_ASSET_URLS = {
    1: ASSETS.bg_1,
    2: ASSETS.bg_2,
    3: ASSETS.bg_3
};

/**
 * Subtle living atmospheric backdrop shader:
 * renders the photorealistic bokeh scene with clean aspect-ratio cover fit
 * plus gentle non-nauseating ambient light shimmer (sun warmth / water caustics / cosmic glow).
 */
const BACKDROP_VERT = /* glsl */ `
    varying vec2 vUv;
    void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
`;

const BACKDROP_FRAG = /* glsl */ `
    uniform sampler2D uMap;
    uniform float uTime;
    uniform int uLevel;
    uniform vec2 uUvScale;
    uniform vec2 uUvOffset;

    varying vec2 vUv;

    void main() {
        // Gentle ultra-slow optical drift (0.4% max — soothing, zero motion sickness)
        vec2 drift = vec2(sin(uTime * 0.18) * 0.004, cos(uTime * 0.14) * 0.003);
        vec2 uv = vUv * uUvScale + uUvOffset + drift;
        vec3 col = texture2D(uMap, clamp(uv, 0.002, 0.998)).rgb;

        if (uLevel == 1) {
            // Soft morning golden sunlight warmth breathing from upper right
            float sunDist = length(vUv - vec2(0.88, 0.88));
            float warmth = smoothstep(0.9, 0.0, sunDist) * (0.045 + 0.02 * sin(uTime * 0.65));
            col += vec3(1.0, 0.92, 0.72) * warmth;
        } else if (uLevel == 2) {
            // Gentle shimmering sunlit underwater caustic shafts descending from top
            float rayCoord = vUv.x * 7.5 + vUv.y * 2.2;
            float shafts = pow(0.5 + 0.5 * sin(rayCoord + uTime * 0.55) * cos(rayCoord * 0.6 - uTime * 0.35), 2.5);
            float topFade = smoothstep(0.15, 0.95, vUv.y);
            col += vec3(0.45, 0.88, 0.96) * shafts * topFade * 0.11;
        } else {
            // Subtle serene cosmic brightness pulse along nebula edges
            float glow = 0.018 * sin(uTime * 0.5 + vUv.x * 3.0);
            col += vec3(0.18, 0.32, 0.58) * max(0.0, glow);
        }

        // Gentle radial vignette to naturally draw elderly eyes toward the clear play area
        float vig = smoothstep(0.92, 0.32, length(vUv - 0.5));
        col *= mix(0.90, 1.02, vig);

        gl_FragColor = vec4(col, 1.0);
    }
`;

/**
 * Manages the Three.js WebGL stage with photorealistic soft-bokeh living worlds,
 * 2.5D GLSL-animated realistic subjects, volumetric bokeh particles,
 * responsive safe frustum bounds, deltaTime motion, and +25% generous touch hitboxes.
 */
class Stage3D {
    constructor(canvas) {
        this.canvas = canvas;
        this.renderer = new THREE.WebGLRenderer({
            canvas,
            antialias: true,
            alpha: false,
            powerPreference: 'high-performance'
        });
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.renderer.outputColorSpace = THREE.SRGBColorSpace;

        this.scene = new THREE.Scene();

        // Calm perspective camera (minimal distortion, zero nausea)
        this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);
        this.camera.position.set(0, 0, 12);

        // Preload 3 photorealistic bokeh background textures
        this.texLoader = new THREE.TextureLoader();
        this.bgTextures = {};
        for (const lvl of [1, 2, 3]) {
            const tex = loadDataUriTexture(BG_ASSET_URLS[lvl]);
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.minFilter = THREE.LinearFilter;
            tex.magFilter = THREE.LinearFilter;
            this.bgTextures[lvl] = tex;
        }

        // Full-bleed living backdrop plane positioned behind play area
        this.backdropZ = -8;
        this.backdropUniforms = {
            uMap: { value: this.bgTextures[1] },
            uTime: { value: 0 },
            uLevel: { value: 1 },
            uUvScale: { value: new THREE.Vector2(1, 1) },
            uUvOffset: { value: new THREE.Vector2(0, 0) }
        };
        this.backdropMat = new THREE.ShaderMaterial({
            vertexShader: BACKDROP_VERT,
            fragmentShader: BACKDROP_FRAG,
            uniforms: this.backdropUniforms,
            depthWrite: false
        });
        this.backdropMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.backdropMat);
        this.backdropMesh.position.z = this.backdropZ;
        this.backdropMesh.renderOrder = -10;
        this.scene.add(this.backdropMesh);

        // Atmospheric depth particles container
        this.ambientGroup = new THREE.Group();
        this.scene.add(this.ambientGroup);
        this.ambientActors = [];
        this.ambientQuadGeo = new THREE.PlaneGeometry(1, 1);

        // Photorealistic subject factory & 3D particle effects
        this.subjects = new SubjectLibrary(this.renderer);
        this.effects = new EffectsManager(this.scene);

        // Active playable object state
        this.activeWrapper = null;
        this.activeHitSphere = null;
        this.activeModel = null;
        this.activeState = null;

        this.raycaster = new THREE.Raycaster();
        this.pointerNdc = new THREE.Vector2();
        this.clock = new THREE.Clock();
        this.elapsed = 0;
        this.worldWidth = 10;
        this.worldHeight = 8;
        this.currentWorldLevel = 1;

        this.resize();
        this.setWorld(1);

        this._boundResize = () => this.resize();
        window.addEventListener('resize', this._boundResize);

        this._animate = this._animate.bind(this);
        this.rafId = requestAnimationFrame(this._animate);
    }

    getThumbnails() {
        return {
            1: SUBJECT_ASSET_URLS[1].target,
            2: SUBJECT_ASSET_URLS[2].target,
            3: SUBJECT_ASSET_URLS[3].target
        };
    }

    resize() {
        const width = window.innerWidth;
        const height = window.innerHeight;
        const aspect = width / height;

        this.camera.aspect = aspect;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(width, height, false);

        const vFovRad = THREE.MathUtils.degToRad(this.camera.fov);
        this.worldHeight = 2 * Math.tan(vFovRad / 2) * this.camera.position.z;
        this.worldWidth = this.worldHeight * aspect;

        // Fit backdrop plane cleanly across entire frustum at z = backdropZ with true CSS "cover" aspect fit
        const bgDist = this.camera.position.z - this.backdropZ;
        const bgH = 2 * Math.tan(vFovRad / 2) * bgDist;
        const bgW = bgH * aspect;
        this.backdropMesh.scale.set(bgW * 1.02, bgH * 1.02, 1);

        const imgAspect = 16 / 9;
        if (aspect > imgAspect) {
            // Wider than 16:9: crop vertically
            const scaleY = imgAspect / aspect;
            this.backdropUniforms.uUvScale.value.set(0.98, scaleY * 0.98);
            this.backdropUniforms.uUvOffset.value.set(0.01, (1 - scaleY * 0.98) * 0.5);
        } else {
            // Narrower / portrait: crop horizontally
            const scaleX = aspect / imgAspect;
            this.backdropUniforms.uUvScale.value.set(scaleX * 0.98, 0.98);
            this.backdropUniforms.uUvOffset.value.set((1 - scaleX * 0.98) * 0.5, 0.01);
        }

        if (this.activeWrapper && this.activeState && !this.activeState.exiting) {
            const bounds = this.getSafeBounds(this.activeState.visualRadius);
            this.activeWrapper.position.x = THREE.MathUtils.clamp(
                this.activeWrapper.position.x,
                bounds.minX,
                bounds.maxX
            );
            this.activeWrapper.position.y = THREE.MathUtils.clamp(
                this.activeWrapper.position.y,
                bounds.minY,
                bounds.maxY
            );
        }
    }

    /**
     * Switches to the photorealistic soft-bokeh world & matching atmospheric depth particles.
     */
    setWorld(level) {
        this.currentWorldLevel = level;
        this.backdropUniforms.uMap.value = this.bgTextures[level] || this.bgTextures[1];
        this.backdropUniforms.uLevel.value = level;

        while (this.ambientGroup.children.length > 0) {
            const child = this.ambientGroup.children[0];
            this.ambientGroup.remove(child);
            if (child.material) child.material.dispose();
        }
        this.ambientActors = [];

        const sharedTex = this.effects.getSharedTextures();

        if (level === 1) {
            // Soft warm sunlit bokeh pollen floating lazily through the garden air
            for (let i = 0; i < 24; i++) {
                const mat = new THREE.MeshBasicMaterial({
                    map: sharedTex.bokeh,
                    color: i % 2 === 0 ? 0xfff5c0 : 0xffe494,
                    transparent: true,
                    opacity: 0.25 + Math.random() * 0.35,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false
                });
                const mesh = new THREE.Mesh(this.ambientQuadGeo, mat);
                const s = 0.22 + Math.random() * 0.45;
                mesh.scale.setScalar(s);
                const baseX = (Math.random() - 0.5) * 18;
                const baseY = (Math.random() - 0.5) * 10;
                mesh.position.set(baseX, baseY, -2.5 - Math.random() * 3.8);
                this.ambientGroup.add(mesh);
                this.ambientActors.push({
                    type: 'mote',
                    mesh,
                    baseX,
                    baseY,
                    phase: Math.random() * Math.PI * 2,
                    speed: 0.28 + Math.random() * 0.38,
                    baseOpacity: mat.opacity
                });
            }
        } else if (level === 2) {
            // Glistening realistic underwater bubbles drifting slowly upward
            for (let i = 0; i < 28; i++) {
                const mat = new THREE.MeshBasicMaterial({
                    map: sharedTex.bubble,
                    color: 0xe6fcff,
                    transparent: true,
                    opacity: 0.32 + Math.random() * 0.36,
                    depthWrite: false
                });
                const mesh = new THREE.Mesh(this.ambientQuadGeo, mat);
                const s = 0.14 + Math.random() * 0.28;
                mesh.scale.setScalar(s);
                const baseX = (Math.random() - 0.5) * 18;
                mesh.position.set(baseX, (Math.random() - 0.5) * 12, -2.2 - Math.random() * 4.2);
                this.ambientGroup.add(mesh);
                this.ambientActors.push({
                    type: 'bubble',
                    mesh,
                    baseX,
                    speed: 0.38 + Math.random() * 0.52,
                    phase: Math.random() * Math.PI * 2
                });
            }
        } else {
            // Twinkling delicate depth stars drifting gently in space
            const starCols = [0xffffff, 0xfff0cc, 0xcbe4ff, 0xffe2ba];
            for (let i = 0; i < 36; i++) {
                const mat = new THREE.MeshBasicMaterial({
                    map: sharedTex.star,
                    color: starCols[i % starCols.length],
                    transparent: true,
                    opacity: 0.3 + Math.random() * 0.45,
                    blending: THREE.AdditiveBlending,
                    depthWrite: false
                });
                const mesh = new THREE.Mesh(this.ambientQuadGeo, mat);
                const s = 0.12 + Math.random() * 0.24;
                mesh.scale.setScalar(s);
                mesh.position.set(
                    (Math.random() - 0.5) * 20,
                    (Math.random() - 0.5) * 12,
                    -2.5 - Math.random() * 4.5
                );
                this.ambientGroup.add(mesh);
                this.ambientActors.push({
                    type: 'star',
                    mesh,
                    phase: Math.random() * Math.PI * 2,
                    speed: 0.9 + Math.random() * 1.4,
                    baseOpacity: mat.opacity
                });
            }
        }
    }

    getSafeBounds(visualRadius) {
        const halfW = this.worldWidth / 2;
        const halfH = this.worldHeight / 2;

        const topReserve = this.worldHeight * 0.21;
        const botReserve = this.worldHeight * 0.14;
        const sideReserve = this.worldWidth * 0.08;

        let minX = -halfW + sideReserve + visualRadius;
        let maxX = halfW - sideReserve - visualRadius;
        let minY = -halfH + botReserve + visualRadius;
        let maxY = halfH - topReserve - visualRadius;

        if (minX > maxX) {
            minX = 0;
            maxX = 0;
        }
        if (minY > maxY) {
            const mid = (minY + maxY) * 0.5;
            minY = mid;
            maxY = mid;
        }
        return { minX, maxX, minY, maxY };
    }

    spawnObject(level, isDecoy) {
        this.clearActiveObject();

        const model = this.subjects.createSubject(level, isDecoy);

        // Large, effortless clinical proportions
        const radiusFraction = level === 1 ? 0.23 : (level === 2 ? 0.165 : 0.13);
        const maxWidthFraction = 0.36;
        const visualRadius = Math.min(
            this.worldHeight * radiusFraction,
            this.worldWidth * maxWidthFraction
        );

        const wrapper = new THREE.Group();
        wrapper.add(model);

        // +25% generous invisible touch sphere for elderly finger accuracy
        const hitBase = model.userData.hitRadius || 1.06;
        const hitGeo = new THREE.SphereGeometry(hitBase * 1.25, 14, 12);
        const hitMat = new THREE.MeshBasicMaterial({ visible: false });
        const hitSphere = new THREE.Mesh(hitGeo, hitMat);
        wrapper.add(hitSphere);

        const bounds = this.getSafeBounds(visualRadius);
        const startX = THREE.MathUtils.lerp(bounds.minX, bounds.maxX, Math.random());
        const startY = THREE.MathUtils.lerp(bounds.minY, bounds.maxY, Math.random());
        wrapper.position.set(startX, startY, 0);

        const initialScale = level === 1 && !isDecoy ? visualRadius * 0.26 : visualRadius * 0.22;
        wrapper.scale.setScalar(initialScale);

        this.scene.add(wrapper);

        const baseSpeed = level === 2
            ? this.worldHeight * 0.115
            : (level === 3 ? this.worldHeight * 0.245 : 0);

        const startAngle = Math.random() * Math.PI * 2;
        const vx = Math.cos(startAngle) * baseSpeed;
        const vy = Math.sin(startAngle) * baseSpeed;

        // Pre-orient fish or rocket on spawn so there's no initial flip jump
        if (level === 2 && !isDecoy) {
            model.rotation.y = vx >= 0 ? 0 : Math.PI;
        } else if (level === 3 && !isDecoy) {
            model.rotation.z = Math.atan2(vy, vx) - Math.PI / 2;
        }

        this.activeWrapper = wrapper;
        this.activeHitSphere = hitSphere;
        this.activeModel = model;
        this.activeState = {
            level,
            isDecoy,
            visualRadius,
            age: 0,
            vx,
            vy,
            curvePhase: Math.random() * Math.PI * 2,
            curveFreq: level === 2 ? 0.9 : 1.35,
            trailTimer: 0,
            exiting: false,
            exitType: null,
            exitProgress: 0,
            wobbleTimer: 0
        };
    }

    checkHit(clientX, clientY) {
        if (!this.activeHitSphere || !this.activeState || this.activeState.exiting) {
            return { hit: false };
        }

        const rect = this.canvas.getBoundingClientRect();
        this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
        this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

        this.raycaster.setFromCamera(this.pointerNdc, this.camera);
        const hits = this.raycaster.intersectObject(this.activeHitSphere, false);

        if (hits.length > 0) {
            const worldPos = this.activeWrapper.position.clone();
            const screenPos = this.worldToScreen(worldPos);
            return {
                hit: true,
                isDecoy: this.activeState.isDecoy,
                worldPos,
                screenPos
            };
        }
        return { hit: false };
    }

    worldToScreen(worldPos) {
        const projected = worldPos.clone().project(this.camera);
        const rect = this.canvas.getBoundingClientRect();
        return {
            x: rect.left + (projected.x * 0.5 + 0.5) * rect.width,
            y: rect.top + (-projected.y * 0.5 + 0.5) * rect.height
        };
    }

    getActiveScreenPos() {
        if (!this.activeWrapper) {
            return { x: window.innerWidth / 2, y: window.innerHeight / 2 };
        }
        return this.worldToScreen(this.activeWrapper.position);
    }

    playHitExit() {
        if (!this.activeWrapper || !this.activeState) return;
        const { level, visualRadius } = this.activeState;
        this.effects.spawnHitEffect(this.activeWrapper.position, level, Math.max(0.8, visualRadius * 0.65));
        this.activeModel?.userData?.setHighlight?.(1.0);
        this.activeState.exiting = true;
        this.activeState.exitType = 'pop';
        this.activeState.exitProgress = 0;
    }

    playDecoySuccessExit() {
        if (!this.activeWrapper || !this.activeState) return;
        const { visualRadius } = this.activeState;
        this.effects.spawnDecoySuccessRing(this.activeWrapper.position, Math.max(0.8, visualRadius * 0.65));
        this.activeState.exiting = true;
        this.activeState.exitType = 'fadeUp';
        this.activeState.exitProgress = 0;
    }

    playGentleDecoyWobble() {
        if (!this.activeWrapper || !this.activeState) return;
        const { visualRadius } = this.activeState;
        this.effects.spawnGentleWarningRing(this.activeWrapper.position, Math.max(0.8, visualRadius * 0.65));
        this.activeState.wobbleTimer = 0.42;
    }

    triggerComboFlourish() {
        this.effects.triggerComboFlourish(this.currentWorldLevel, this.worldWidth, this.worldHeight);
    }

    clearActiveObject() {
        if (this.activeWrapper) {
            this.scene.remove(this.activeWrapper);
            if (this.activeHitSphere) {
                this.activeHitSphere.geometry.dispose();
                this.activeHitSphere.material.dispose();
            }
            if (this.activeModel) {
                this.activeModel.traverse(obj => {
                    if (obj.material) obj.material.dispose();
                });
            }
        }
        this.activeWrapper = null;
        this.activeHitSphere = null;
        this.activeModel = null;
        this.activeState = null;
    }

    _updateAmbient(dt, t) {
        this.backdropUniforms.uTime.value = t;

        for (const a of this.ambientActors) {
            if (a.type === 'mote') {
                a.mesh.position.x = a.baseX + Math.sin(t * a.speed + a.phase) * 0.55;
                a.mesh.position.y = a.baseY + Math.cos(t * a.speed * 0.8 + a.phase) * 0.42;
                a.mesh.material.opacity = a.baseOpacity * (0.7 + 0.3 * Math.sin(t * 1.1 + a.phase));
            } else if (a.type === 'bubble') {
                a.mesh.position.y += a.speed * dt;
                a.mesh.position.x = a.baseX + Math.sin(t * 1.1 + a.phase) * 0.28;
                if (a.mesh.position.y > 6.8) a.mesh.position.y = -6.5;
            } else if (a.type === 'star') {
                a.mesh.material.opacity = a.baseOpacity * (0.55 + 0.45 * Math.sin(t * a.speed + a.phase));
            }
        }
    }

    _updateActiveObject(dt, t) {
        if (!this.activeWrapper || !this.activeState) return;
        const st = this.activeState;
        st.age += dt;

        // Smooth exit animations
        if (st.exiting) {
            const dur = st.exitType === 'pop' ? 0.22 : 0.34;
            st.exitProgress += dt / dur;
            if (st.exitProgress >= 1) {
                this.clearActiveObject();
                return;
            }
            const p = st.exitProgress;
            if (st.exitType === 'pop') {
                const s = st.visualRadius * (1 + p * 0.42);
                this.activeWrapper.scale.setScalar(Math.max(0.01, s));
                this.activeModel?.userData?.setOpacity?.(1 - p);
            } else {
                this.activeWrapper.position.y += dt * 1.3;
                this.activeWrapper.scale.setScalar(Math.max(0.01, st.visualRadius * (1 - p * 0.35)));
                this.activeModel?.userData?.setOpacity?.(1 - p);
            }
            return;
        }

        // Smooth entry & Level 1 gradual 5s blooming grow
        let targetScale = st.visualRadius;
        let bloomProgress = 1;
        let entryAlpha = 1;

        if (st.level === 1 && !st.isDecoy) {
            bloomProgress = THREE.MathUtils.clamp(st.age / 5.0, 0, 1);
            const growEase = 0.25 + 0.75 * bloomProgress;
            targetScale = st.visualRadius * growEase;
            entryAlpha = THREE.MathUtils.clamp(st.age / 0.35, 0, 1);
        } else {
            const entryT = THREE.MathUtils.clamp(st.age / 0.45, 0, 1);
            const easeBack = 1 - Math.pow(1 - entryT, 3);
            targetScale = st.visualRadius * (0.28 + 0.72 * easeBack);
            entryAlpha = THREE.MathUtils.clamp(st.age / 0.28, 0, 1);
        }

        this.activeWrapper.scale.setScalar(targetScale);
        this.activeModel?.userData?.setOpacity?.(entryAlpha);
        this.activeModel?.userData?.update?.(t, bloomProgress);

        // Smooth curved swimming / flying for Level 2 & 3
        if (st.level === 2 || st.level === 3) {
            const bounds = this.getSafeBounds(st.visualRadius);

            const perpAngle = Math.atan2(st.vy, st.vx) + Math.PI / 2;
            const weaveAmp = st.level === 2 ? 0.22 : 0.34;
            const weave = Math.sin(st.age * st.curveFreq + st.curvePhase) * weaveAmp;

            this.activeWrapper.position.x += (st.vx + Math.cos(perpAngle) * weave) * dt;
            this.activeWrapper.position.y += (st.vy + Math.sin(perpAngle) * weave) * dt;

            if (this.activeWrapper.position.x <= bounds.minX && st.vx < 0) {
                this.activeWrapper.position.x = bounds.minX;
                st.vx = Math.abs(st.vx);
            } else if (this.activeWrapper.position.x >= bounds.maxX && st.vx > 0) {
                this.activeWrapper.position.x = bounds.maxX;
                st.vx = -Math.abs(st.vx);
            }

            if (this.activeWrapper.position.y <= bounds.minY && st.vy < 0) {
                this.activeWrapper.position.y = bounds.minY;
                st.vy = Math.abs(st.vy);
            } else if (this.activeWrapper.position.y >= bounds.maxY && st.vy > 0) {
                this.activeWrapper.position.y = bounds.maxY;
                st.vy = -Math.abs(st.vy);
            }

            if (st.level === 2 && !st.isDecoy) {
                // Smooth horizontal fish turn in 3D via Y rotation (stays upright!)
                const targetYRot = st.vx >= 0 ? 0.0 : Math.PI;
                this.activeModel.rotation.y = THREE.MathUtils.lerp(
                    this.activeModel.rotation.y,
                    targetYRot,
                    Math.min(1, dt * 6.5)
                );
                const pitch = THREE.MathUtils.clamp(st.vy * 0.16, -0.26, 0.26);
                this.activeModel.rotation.z = THREE.MathUtils.lerp(
                    this.activeModel.rotation.z,
                    pitch,
                    Math.min(1, dt * 5)
                );
            } else if (st.level === 2 && st.isDecoy) {
                this.activeModel.rotation.z = Math.sin(t * 1.4) * 0.08;
            } else if (st.level === 3 && !st.isDecoy) {
                const flightAngle = Math.atan2(st.vy, st.vx) - Math.PI / 2;
                let diff = flightAngle - this.activeModel.rotation.z;
                while (diff > Math.PI) diff -= Math.PI * 2;
                while (diff < -Math.PI) diff += Math.PI * 2;
                this.activeModel.rotation.z += diff * Math.min(1, dt * 6);

                st.trailTimer += dt;
                if (st.trailTimer >= 0.085) {
                    st.trailTimer = 0;
                    const dirLen = Math.hypot(st.vx, st.vy) || 1;
                    const tailOffset = st.visualRadius * 0.92;
                    const tailPos = this.activeWrapper.position.clone();
                    tailPos.x -= (st.vx / dirLen) * tailOffset;
                    tailPos.y -= (st.vy / dirLen) * tailOffset;
                    this.effects.spawnRocketTrail(tailPos, Math.max(0.7, st.visualRadius * 0.72));
                }
            }
        }

        // Gentle non-startling wobble if decoy was tapped
        if (st.wobbleTimer > 0) {
            st.wobbleTimer = Math.max(0, st.wobbleTimer - dt);
            this.activeWrapper.rotation.z = Math.sin(st.wobbleTimer * 34) * 0.14 * (st.wobbleTimer / 0.42);
            this.activeModel?.userData?.setHighlight?.((st.wobbleTimer / 0.42) * 0.6);
        } else {
            this.activeWrapper.rotation.z = THREE.MathUtils.lerp(this.activeWrapper.rotation.z, 0, Math.min(1, dt * 10));
            this.activeModel?.userData?.setHighlight?.(0);
        }
    }

    _animate() {
        this.rafId = requestAnimationFrame(this._animate);
        const dt = Math.min(this.clock.getDelta(), 0.05);
        this.elapsed += dt;

        this._updateAmbient(dt, this.elapsed);
        this._updateActiveObject(dt, this.elapsed);
        this.effects.update(dt);

        this.renderer.render(this.scene, this.camera);
    }

    dispose() {
        cancelAnimationFrame(this.rafId);
        window.removeEventListener('resize', this._boundResize);
        this.clearActiveObject();
        this.subjects.dispose();
        this.effects.dispose();
        Object.values(this.bgTextures).forEach(t => t.dispose());
        this.backdropMesh.geometry.dispose();
        this.backdropMat.dispose();
        this.ambientQuadGeo.dispose();
        this.renderer.dispose();
    }
}




const LEVEL_CONFIG = {
    1: {
        name: '花園漫步',
        targetName: '向日葵',
        targetTimeout: 10000,
        decoyTimeout: 3500
    },
    2: {
        name: '中速漂流',
        targetName: '小丑魚',
        targetTimeout: 7500,
        decoyTimeout: 3500
    },
    3: {
        name: '快速飛行',
        targetName: '火箭',
        targetTimeout: 7000,
        decoyTimeout: 3500
    }
};

const MILESTONE_PHRASES = [
    '做得好！',
    '好叻呀！',
    '真係好反應！',
    '繼續加油！',
    '太棒了！'
];

class CognitiveGameApp {
    constructor() {
        this.canvas = document.getElementById('stage-canvas');
        this.startScreen = document.getElementById('start-screen');
        this.gameScreen = document.getElementById('game-screen');
        this.startBtn = document.getElementById('start-btn');
        this.stopBtn = document.getElementById('stop-btn');
        this.muteBtn = document.getElementById('mute-btn');
        this.muteStartBtn = document.getElementById('mute-start-btn');
        this.hintImg = document.getElementById('hint-img');
        this.hintName = document.getElementById('hint-name');
        this.scoreVal = document.getElementById('score-val');
        this.streakVal = document.getElementById('streak-val');
        this.milestoneMsg = document.getElementById('milestone-msg');
        this.feedbackLayer = document.getElementById('feedback-layer');
        this.levelInputs = Array.from(document.querySelectorAll('input[name="level"]'));

        this.stage = new Stage3D(this.canvas);
        this.audio = new AudioEngine();

        this.isPlaying = false;
        this.currentLevel = 1;
        this.score = 0;
        this.streak = 0;
        this.attemptsInRound = 0;
        this.nextDecoyAt = 0;
        this.isDecoyActive = false;

        this.targetTimer = null;
        this.respawnTimer = null;
        this.milestoneTimer = null;

        this._applyThumbnails();
        this._bindEvents();
        this._updateMuteButtons();
    }

    _applyThumbnails() {
        const thumbs = this.stage.getThumbnails();
        for (const level of [1, 2, 3]) {
            const previewImg = document.getElementById(`preview-lvl${level}`);
            if (previewImg && thumbs[level]) {
                previewImg.src = thumbs[level];
            }
        }
        this.hintImg.src = thumbs[1] || '';
    }

    _bindEvents() {
        // Switching level on start screen previews that 3D world immediately
        this.levelInputs.forEach(input => {
            input.addEventListener('change', () => {
                if (input.checked) {
                    const lvl = Number(input.value);
                    this.currentLevel = lvl;
                    this.stage.setWorld(lvl);
                    this._updateThemeClass(lvl);
                }
            });
        });

        this.startBtn.addEventListener('click', () => this.startGame());
        this.stopBtn.addEventListener('click', () => this.stopGame());

        const handleMuteToggle = (e) => {
            e.stopPropagation();
            this.audio.toggleMute();
            this._updateMuteButtons();
        };
        this.muteBtn.addEventListener('click', handleMuteToggle);
        this.muteStartBtn.addEventListener('click', handleMuteToggle);

        // Direct pointerdown on the game screen for zero-delay tablet/iPad touch
        this.gameScreen.addEventListener('pointerdown', (e) => this._handlePointerDown(e));
    }

    _updateThemeClass(level) {
        document.body.classList.remove('theme-1', 'theme-2', 'theme-3');
        document.body.classList.add(`theme-${level}`);
    }

    _updateMuteButtons() {
        const muted = this.audio.isMuted();
        const label = muted ? '🔇 已靜音' : '🔊 音效開';
        const aria = muted ? '開啟音效' : '靜音';
        [this.muteBtn, this.muteStartBtn].forEach(btn => {
            if (!btn) return;
            btn.textContent = label;
            btn.setAttribute('aria-label', aria);
            btn.classList.toggle('is-muted', muted);
        });
    }

    _scheduleNextDecoy() {
        this.nextDecoyAt = this.attemptsInRound + Math.floor(Math.random() * 5) + 3;
    }

    _clearTimers() {
        clearTimeout(this.targetTimer);
        clearTimeout(this.respawnTimer);
        this.targetTimer = null;
        this.respawnTimer = null;
    }

    startGame() {
        this.audio.unlock();
        const checked = this.levelInputs.find(i => i.checked);
        this.currentLevel = checked ? Number(checked.value) : 1;

        const cfg = LEVEL_CONFIG[this.currentLevel];
        const thumbs = this.stage.getThumbnails();
        this.hintImg.src = thumbs[this.currentLevel] || '';
        this.hintName.textContent = cfg.targetName;

        this.stage.setWorld(this.currentLevel);
        this._updateThemeClass(this.currentLevel);

        this.startScreen.classList.add('hidden');
        this.gameScreen.classList.remove('hidden');

        this.isPlaying = true;
        this.score = 0;
        this.streak = 0;
        this.attemptsInRound = 0;
        this._scheduleNextDecoy();
        this._updateHud();

        this._spawnNext();
    }

    stopGame() {
        this.isPlaying = false;
        this._clearTimers();
        this.stage.clearActiveObject();
        this.feedbackLayer.innerHTML = '';
        this.milestoneMsg.classList.remove('show');

        this.gameScreen.classList.add('hidden');
        this.startScreen.classList.remove('hidden');
    }

    _updateHud() {
        this.scoreVal.textContent = String(this.score);
        this.streakVal.textContent = String(this.streak);
    }

    _spawnNext() {
        if (!this.isPlaying) return;
        this._clearTimers();

        this.attemptsInRound++;
        this.isDecoyActive = (this.attemptsInRound === this.nextDecoyAt);
        if (this.isDecoyActive) {
            this._scheduleNextDecoy();
        }

        this.stage.spawnObject(this.currentLevel, this.isDecoyActive);

        const cfg = LEVEL_CONFIG[this.currentLevel];
        const timeLimit = this.isDecoyActive ? cfg.decoyTimeout : cfg.targetTimeout;
        this.targetTimer = setTimeout(() => this._handleTimeout(), timeLimit);
    }

    _handlePointerDown(e) {
        if (!this.isPlaying) return;
        // Ignore secondary palm / multi-finger contacts common on tablets
        if (e.isPrimary === false) return;
        // Ignore taps on HUD controls
        if (e.target.closest('#stop-btn, #mute-btn, #hud')) return;

        e.preventDefault();
        this.audio.unlock();

        const result = this.stage.checkHit(e.clientX, e.clientY);

        if (result.hit) {
            if (result.isDecoy) {
                // Gently remind elderly patient not to tap the decoy
                this._handleMistake(result.screenPos, '唔好撳呢個呀', true);
            } else {
                this._handleSuccess(result.screenPos, false);
            }
        } else {
            // Missed tap on empty background — very gentle, zero punishment
            this._handleMistake({ x: e.clientX, y: e.clientY }, null, false);
        }
    }

    _handleTimeout() {
        if (!this.isPlaying) return;

        if (this.isDecoyActive) {
            // Patient successfully resisted tapping the decoy!
            const pos = this.stage.getActiveScreenPos();
            this._handleSuccess(pos, true);
        } else {
            // Target timed out calmly without harsh buzzer
            this.streak = 0;
            this._updateHud();
            this.stage.clearActiveObject();
            this.respawnTimer = setTimeout(() => this._spawnNext(), 500);
        }
    }

    _handleSuccess(screenPos, wasIgnoredDecoy) {
        this._clearTimers();

        this.score++;
        this.streak++;
        this._updateHud();

        // Warm pop pulse on score counter
        this.scoreVal.classList.remove('bump');
        void this.scoreVal.offsetWidth;
        this.scoreVal.classList.add('bump');

        if (wasIgnoredDecoy) {
            this.stage.playDecoySuccessExit();
            this._showFloatingText(screenPos.x, screenPos.y, '忍得好！+1', 'praise');
        } else {
            this.stage.playHitExit();
            this._showFloatingText(screenPos.x, screenPos.y, '+1', 'score');
        }

        if (this.streak > 0 && this.streak % 5 === 0) {
            this.audio.playMilestone();
            this.stage.triggerComboFlourish();
            const phrase = MILESTONE_PHRASES[((this.streak / 5) - 1) % MILESTONE_PHRASES.length];
            this._showMilestone(`${phrase} 連續 ${this.streak} 次`);
        } else {
            this.audio.playSuccess(this.streak);
        }

        if (navigator.vibrate) {
            navigator.vibrate(35);
        }

        const nextDelay = wasIgnoredDecoy ? 550 : 500;
        this.respawnTimer = setTimeout(() => this._spawnNext(), nextDelay);
    }

    _handleMistake(screenPos, hintText, tappedDecoy) {
        this.streak = 0;
        this._updateHud();
        this.audio.playGentleMiss();

        if (tappedDecoy) {
            this.stage.playGentleDecoyWobble();
            if (hintText) {
                this._showFloatingText(screenPos.x, screenPos.y - 24, hintText, 'gentle');
            }
        }
    }

    _showFloatingText(x, y, text, variant = 'score') {
        const el = document.createElement('div');
        el.className = `float-pop float-${variant}`;
        el.textContent = text;
        // Clamp neatly inside viewport so text is never cut off
        const safeX = Math.max(90, Math.min(window.innerWidth - 90, x));
        const safeY = Math.max(110, Math.min(window.innerHeight - 90, y));
        el.style.left = `${safeX}px`;
        el.style.top = `${safeY}px`;
        this.feedbackLayer.appendChild(el);
        setTimeout(() => el.remove(), 950);
    }

    _showMilestone(text) {
        clearTimeout(this.milestoneTimer);
        this.milestoneMsg.textContent = text;
        this.milestoneMsg.classList.add('show');
        this.milestoneTimer = setTimeout(() => {
            this.milestoneMsg.classList.remove('show');
        }, 1500);
    }
}

if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => {
        new CognitiveGameApp();
    });
} else {
    new CognitiveGameApp();
}

})();
