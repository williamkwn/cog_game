import * as THREE from 'three';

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
export class EffectsManager {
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
