import React, { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  ContactShadows,
  Environment as DreiEnvironment,
  Lightformer,
  MeshReflectorMaterial,
} from '@react-three/drei';
import * as THREE from 'three';
import { scrollState } from '../state/scrollState';

const MAX_PARTICLES = 420;
const MOBILE_PARTICLES = 170;

function ParticleController() {
  const materialRef = useRef();
  const flowPhaseRef = useRef(0);
  const { size } = useThree();
  const isMobile = size.width < 768;

  const { geometry, uniforms } = useMemo(() => {
    const positions = new Float32Array(MAX_PARTICLES * 3);
    const scales = new Float32Array(MAX_PARTICLES);
    const phases = new Float32Array(MAX_PARTICLES);

    for (let i = 0; i < MAX_PARTICLES; i++) {
      const radius = 2.1 + Math.pow(Math.random(), 0.72) * 13.5;
      const angle = Math.random() * Math.PI * 2;
      const y = 0.14 + Math.pow(Math.random(), 1.15) * 5.2;

      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = Math.sin(angle) * radius;

      scales[i] = 0.65 + Math.pow(Math.random(), 1.35) * 2.1;
      phases[i] = Math.random() * Math.PI * 2;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geo.setDrawRange(0, isMobile ? MOBILE_PARTICLES : MAX_PARTICLES);

    const uni = {
      uTime: { value: 0 },
      uFlowOffset: { value: 0 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uEnergyMix: { value: 0 },
      uStreak: { value: 0 },
      uActivity: { value: 0 },
      uWarmMix: { value: 0 },
      uMorphPull: { value: 0 },
    };

    return { geometry: geo, uniforms: uni };
  }, []);

  useFrame((_, delta) => {
    geometry.setDrawRange(0, isMobile ? MOBILE_PARTICLES : MAX_PARTICLES);
    if (!materialRef.current) return;

    const dt = Math.min(delta, 0.05);
    const u = materialRef.current.uniforms;

    u.uTime.value += dt;

    const cityRev = scrollState.cityReveal;
    const finaleCalm = 1.0 - scrollState.finaleSilence * 0.88;
    const aeroStreak = scrollState.aeroActive * 0.45;
    const speedNorm = THREE.MathUtils.clamp((Math.abs(scrollState.driveSpeed) - 12) / 32, 0, 1);

    const targetStreak = Math.max(aeroStreak, speedNorm * 0.92) * finaleCalm;
    const targetActivity =
      (0.14 +
        scrollState.brandToCarMorph * 0.45 +
        scrollState.aeroActive * 0.5 +
        cityRev * 0.45 +
        speedNorm * 0.75) *
      finaleCalm;

    const studioFlow = scrollState.aeroActive * 4.5 + scrollState.perfWheelSpin * 1.4;
    flowPhaseRef.current += dt * studioFlow;

    u.uFlowOffset.value = flowPhaseRef.current + scrollState.driveDistance * 0.95;
    u.uEnergyMix.value = THREE.MathUtils.damp(u.uEnergyMix.value, scrollState.energyReveal, 5.0, dt);
    u.uStreak.value = THREE.MathUtils.damp(u.uStreak.value, targetStreak, 5.0, dt);
    u.uActivity.value = THREE.MathUtils.damp(u.uActivity.value, targetActivity, 4.5, dt);
    u.uWarmMix.value = THREE.MathUtils.damp(u.uWarmMix.value, cityRev * 0.34, 4.0, dt);
    u.uMorphPull.value = THREE.MathUtils.damp(
      u.uMorphPull.value,
      scrollState.brandToCarMorph,
      5.0,
      dt
    );
  });

  return (
    <points geometry={geometry} frustumCulled={false}>
      <shaderMaterial
        ref={materialRef}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        uniforms={uniforms}
        vertexShader={`
          uniform float uTime;
          uniform float uFlowOffset;
          uniform float uPixelRatio;
          uniform float uEnergyMix;
          uniform float uStreak;
          uniform float uActivity;
          uniform float uMorphPull;

          attribute float aScale;
          attribute float aPhase;

          varying float vAlpha;
          varying float vEnergy;
          varying float vStreak;
          varying float vSeed;

          void main() {
            vec3 pos = position;

            pos.y += sin(uTime * (0.24 + uActivity * 0.2) + aPhase) * (0.16 + uEnergyMix * 0.22);
            pos.x += cos(uTime * 0.15 + aPhase * 1.3) * 0.14;

            // Gentle inward convergence toward chassis silhouette during Act 00 Letter -> Car morph
            pos.xz *= (1.0 - uMorphPull * 0.48);
            pos.y = mix(pos.y, 0.55 + sin(aPhase) * 0.42, uMorphPull * 0.45);

            float zSpan = 26.0;
            pos.z = mod(pos.z - uFlowOffset + 13.0, zSpan) - 13.0;

            float rXZ = length(pos.xz);
            float pull = uEnergyMix * smoothstep(9.0, 2.8, rXZ) * 0.45;
            pos.xz *= (1.0 - pull * 0.28);
            pos.y += uEnergyMix * (0.22 + 0.22 * sin(uTime * 1.4 + aPhase));

            vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
            float dist = max(-mvPosition.z, 1.0);

            float radialFade = smoothstep(14.5, 3.6, length(pos.xz));
            float heightFade = smoothstep(0.05, 0.5, pos.y) * smoothstep(5.8, 2.8, pos.y);
            float twinkle = 0.58 + 0.42 * sin(uTime * (0.65 + uEnergyMix * 1.4) + aPhase * 2.1);

            vAlpha = radialFade * heightFade * twinkle * (0.55 + uMorphPull * 0.4 + uEnergyMix * 0.24 + uStreak * 0.25) * uActivity * 2.2;
            vEnergy = uEnergyMix;
            vStreak = uStreak;
            vSeed = fract(aPhase * 1.37);

            float streakSize = mix(1.0, 3.5, uStreak);
            gl_PointSize = aScale * 34.0 * streakSize * uPixelRatio * (1.0 / dist);
            gl_Position = projectionMatrix * mvPosition;
          }
        `}
        fragmentShader={`
          uniform float uWarmMix;
          varying float vAlpha;
          varying float vEnergy;
          varying float vStreak;
          varying float vSeed;

          void main() {
            vec2 uv = gl_PointCoord - vec2(0.5);

            uv.x *= mix(1.0, 0.24, vStreak);
            uv.y *= mix(1.0, 4.4, vStreak);

            float d = length(uv);
            if (d > 0.5) discard;

            float strength = pow(1.0 - d * 2.0, mix(2.3, 1.8, vStreak));
            vec3 coolCol = mix(vec3(0.55, 0.76, 1.0), vec3(0.95, 0.98, 1.0), strength);
            vec3 warmCityCol = vec3(1.0, 0.78, 0.48);
            vec3 baseColor = mix(coolCol, warmCityCol, uWarmMix * step(0.58, vSeed));
            vec3 energyColor = mix(vec3(0.18, 0.72, 1.0), vec3(0.75, 0.94, 1.0), strength);
            vec3 color = mix(baseColor, energyColor, vEnergy);

            gl_FragColor = vec4(color, strength * clamp(vAlpha, 0.0, 0.95));
          }
        `}
      />
    </points>
  );
}

export default function Environment() {
  const { scene } = useThree();
  const bgRef = useRef();
  const fogRef = useRef();
  const floorMatRef = useRef();
  const skyDomeMatRef = useRef();
  const skyMeshRef = useRef();

  const studioBg = useMemo(() => new THREE.Color('#050810'), []);
  const nightBg = useMemo(() => new THREE.Color('#0a1220'), []);
  const finaleBg = useMemo(() => new THREE.Color('#030407'), []);
  const studioFog = useMemo(() => new THREE.Color('#050810'), []);
  const nightFog = useMemo(() => new THREE.Color('#0f192b'), []);
  const workBg = useMemo(() => new THREE.Color(), []);
  const workFog = useMemo(() => new THREE.Color(), []);

  useFrame(() => {
    const rev = scrollState.cityReveal;
    const blackout = scrollState.cityBlackout;
    const silence = scrollState.finaleSilence;

    if (bgRef.current) {
      workBg.lerpColors(studioBg, nightBg, rev);
      workBg.lerp(finaleBg, Math.max(blackout * 0.9, silence));
      bgRef.current.copy(workBg);
    }

    if (fogRef.current) {
      workFog.lerpColors(studioFog, nightFog, rev);
      workFog.lerp(finaleBg, Math.max(blackout * 0.9, silence));
      fogRef.current.color.copy(workFog);
      fogRef.current.near = THREE.MathUtils.lerp(9.5, 22.0, rev) * (1 - silence * 0.55);
      fogRef.current.far = THREE.MathUtils.lerp(26.0, 132.0, rev) * (1 - silence * 0.65);
    }

    // Progressive Act 00 -> Act 01 silhouette unveil via global IBL attenuation (works for procedural & GLB)
    if ('environmentIntensity' in scene) {
      const blackDim = 1 - blackout * 0.92;
      const finDim = 1 - silence * 0.92;
      scene.environmentIntensity = scrollState.vehicleEnvIntensity * blackDim * finDim;
    }

    if (skyMeshRef.current) {
      skyMeshRef.current.visible = rev > 0.002 && silence < 0.98;
    }
    if (skyDomeMatRef.current) {
      skyDomeMatRef.current.uniforms.uReveal.value = rev * (1 - silence);
    }

    if (floorMatRef.current) {
      floorMatRef.current.roughness = THREE.MathUtils.lerp(0.91, 0.58, rev);
      floorMatRef.current.color
        .set('#0a0f18')
        .multiplyScalar(1 - silence * 0.85);
    }
  });

  return (
    <>
      <color ref={bgRef} attach="background" args={['#050810']} />
      <fog ref={fogRef} attach="fog" args={['#050810', 9.5, 26]} />

      {/* Deep navy-black atmospheric night sky dome for Manhattan skyline separation */}
      <mesh ref={skyMeshRef} visible={false} scale={[220, 220, 220]} frustumCulled={false}>
        <sphereGeometry args={[1, 32, 20]} />
        <shaderMaterial
          ref={skyDomeMatRef}
          side={THREE.BackSide}
          depthWrite={false}
          transparent
          uniforms={{ uReveal: { value: 0 } }}
          vertexShader={`
            varying vec3 vDir;
            void main() {
              vDir = normalize(position);
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `}
          fragmentShader={`
            uniform float uReveal;
            varying vec3 vDir;
            void main() {
              float h = clamp(vDir.y, 0.0, 1.0);
              vec3 horizon = vec3(0.075, 0.118, 0.195);
              vec3 midSky = vec3(0.032, 0.052, 0.095);
              vec3 zenith = vec3(0.012, 0.02, 0.042);
              vec3 col = mix(horizon, midSky, smoothstep(0.0, 0.28, h));
              col = mix(col, zenith, smoothstep(0.28, 0.85, h));
              gl_FragColor = vec4(col, uReveal);
            }
          `}
        />
      </mesh>

      <DreiEnvironment resolution={256} frames={1}>
        <color attach="background" args={['#060a12']} />

        <Lightformer
          form="rect"
          intensity={2.6}
          color="#f6f8fc"
          scale={[0.95, 15, 1]}
          position={[0, 5.8, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={2.8}
          color="#d4e5ff"
          scale={[0.3, 13, 1]}
          position={[1.7, 5.0, 0.2]}
          rotation={[Math.PI / 2, 0, -0.14]}
        />
        <Lightformer
          form="rect"
          intensity={1.35}
          color="#5c7396"
          scale={[18, 3.8, 1]}
          position={[9.5, 2.0, 0]}
          rotation={[0, -Math.PI / 2, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.0}
          color="#4d6385"
          scale={[18, 3.8, 1]}
          position={[-9.5, 2.0, 0]}
          rotation={[0, Math.PI / 2, 0]}
        />
        <Lightformer
          form="rect"
          intensity={2.2}
          color="#e2eeff"
          scale={[14, 0.18, 1]}
          position={[6.4, 0.92, 0]}
          rotation={[0, -Math.PI / 2, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.4}
          color="#89b6eb"
          scale={[13, 0.18, 1]}
          position={[-6.4, 1.05, 0]}
          rotation={[0, Math.PI / 2, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.95}
          color="#ffc57d"
          scale={[16, 0.65, 1]}
          position={[7.2, 2.8, 0]}
          rotation={[0, -Math.PI / 2, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.7}
          color="#ffcf91"
          scale={[16, 0.65, 1]}
          position={[-7.2, 2.8, 0]}
          rotation={[0, Math.PI / 2, 0]}
        />
        <Lightformer
          form="rect"
          intensity={2.2}
          color="#edf4ff"
          scale={[7, 0.45, 1]}
          position={[0, 0.92, 6.8]}
          rotation={[0, Math.PI, 0]}
        />
        <Lightformer
          form="rect"
          intensity={2.7}
          color="#72bdff"
          scale={[7, 0.45, 1]}
          position={[0, 1.35, -6.8]}
          rotation={[0, 0, 0]}
        />
      </DreiEnvironment>

      {/* Reflective dark studio & wet Manhattan asphalt base plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <circleGeometry args={[260, 72]} />
        <MeshReflectorMaterial
          ref={floorMatRef}
          blur={[340, 110]}
          resolution={512}
          mixBlur={1}
          mixStrength={26}
          roughness={0.91}
          depthScale={1.05}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.35}
          color="#0a0f18"
          metalness={0.58}
          mirror={0.14}
        />
      </mesh>

      <ContactShadows
        position={[0, 0.002, 0]}
        opacity={0.75}
        scale={11.5}
        blur={2.2}
        far={2.5}
        resolution={512}
        color="#000000"
      />

      <ParticleController />
    </>
  );
}
