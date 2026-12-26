import * as THREE from 'three';
import { SubjectLibrary, SUBJECT_ASSET_URLS } from './models.js?v=2';
import { EffectsManager } from './effects.js';

const BG_ASSET_URLS = {
    1: './assets/bg_1.webp',
    2: './assets/bg_2.webp',
    3: './assets/bg_3.webp'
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
export class Stage3D {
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
            const tex = this.texLoader.load(BG_ASSET_URLS[lvl]);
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
