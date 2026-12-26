import * as THREE from 'three';

/**
 * Asset paths for all 6 photorealistic transparent WebP subjects.
 */
export const SUBJECT_ASSET_URLS = {
    1: { target: './assets/target_1.webp', decoy: './assets/decoy_1.webp' },
    2: { target: './assets/target_2.webp?v=2', decoy: './assets/decoy_2.webp?v=2' },
    3: { target: './assets/target_3.webp', decoy: './assets/decoy_3.webp' }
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
export class SubjectLibrary {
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
                const tex = this.loader.load(url);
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
