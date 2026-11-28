import React, { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  ContactShadows,
  Environment as DreiEnvironment,
  Lightformer,
  MeshReflectorMaterial,
} from '@react-three/drei';
import * as THREE from 'three';
import { bandEnvelope, scrollState, smoothstep } from '../state/scrollState';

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
      const radius = 2.4 + Math.pow(Math.random(), 0.72) * 13.5;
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
    };

    return { geometry: geo, uniforms: uni };
  }, []);

  useFrame((_, delta) => {
    geometry.setDrawRange(0, isMobile ? MOBILE_PARTICLES : MAX_PARTICLES);
    if (!materialRef.current) return;

    const dt = Math.min(delta, 0.05);
    const p = scrollState.progress;
    const u = materialRef.current.uniforms;

    u.uTime.value += dt;

    // Phase 2 bands (0 .. 0.25)
    const designLift = bandEnvelope(p, 0.03, 0.048, 0.068, 0.088) * 0.25;
    const perfFlow = bandEnvelope(p, 0.075, 0.098, 0.118, 0.14);
    const powerEnergy = bandEnvelope(p, 0.125, 0.148, 0.172, 0.195);
    const phase2Streak = bandEnvelope(p, 0.175, 0.198, 0.218, 0.24);

    // Phase 3 Night Drive bands (0.29 .. 1.00)
    const cityRev = scrollState.cityReveal;
    const underbodyEnergy = bandEnvelope(p, 0.785, 0.808, 0.842, 0.865);
    const fullSpeedStreak = bandEnvelope(p, 0.935, 0.955, 0.978, 0.996);
    const horizonCalm = 1.0 - smoothstep(0.978, 1.0, p) * 0.65;

    const driveStreak =
      Math.max(
        phase2Streak,
        THREE.MathUtils.clamp((Math.abs(scrollState.driveSpeed) - 12) / 34, 0, 1) * 0.7 +
          fullSpeedStreak * 0.45
      ) * horizonCalm;

    const energyMix = Math.max(powerEnergy, underbodyEnergy);
    const targetActivity =
      (0.15 + designLift + perfFlow * 0.65 + cityRev * 0.45 + fullSpeedStreak * 0.8) *
      horizonCalm;

    // Sync particle flow directly to driveDistance during Night Drive!
    const phase2Flow = perfFlow * 2.6 + phase2Streak * 8.5;
    flowPhaseRef.current += dt * phase2Flow;

    u.uFlowOffset.value = flowPhaseRef.current + scrollState.driveDistance * 0.95;
    u.uEnergyMix.value = THREE.MathUtils.damp(u.uEnergyMix.value, energyMix, 5.0, dt);
    u.uStreak.value = THREE.MathUtils.damp(u.uStreak.value, driveStreak, 5.0, dt);
    u.uActivity.value = THREE.MathUtils.damp(u.uActivity.value, targetActivity, 4.5, dt);
    u.uWarmMix.value = THREE.MathUtils.damp(u.uWarmMix.value, cityRev * 0.32, 4.0, dt);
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

            float zSpan = 26.0;
            pos.z = mod(pos.z - uFlowOffset + 13.0, zSpan) - 13.0;

            float rXZ = length(pos.xz);
            float pull = uEnergyMix * smoothstep(9.0, 2.8, rXZ) * 0.45;
            pos.xz *= (1.0 - pull * 0.28);
            pos.y += uEnergyMix * (0.22 + 0.22 * sin(uTime * 1.4 + aPhase));

            vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
            float dist = max(-mvPosition.z, 1.0);

            float radialFade = smoothstep(14.5, 4.2, length(pos.xz));
            float heightFade = smoothstep(0.05, 0.5, pos.y) * smoothstep(5.8, 2.8, pos.y);
            float twinkle = 0.58 + 0.42 * sin(uTime * (0.65 + uEnergyMix * 1.4) + aPhase * 2.1);

            vAlpha = radialFade * heightFade * twinkle * (0.65 + uEnergyMix * 0.24 + uStreak * 0.25);
            vEnergy = uEnergyMix;
            vStreak = uStreak;
            vSeed = fract(aPhase * 1.37);

            float streakSize = mix(1.0, 3.6, uStreak);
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

            gl_FragColor = vec4(color, strength * vAlpha);
          }
        `}
      />
    </points>
  );
}

export default function Environment() {
  const fogRef = useRef();
  const floorMatRef = useRef();

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const rev = scrollState.cityReveal;

    // Expand fog distance cleanly when Manhattan city opens up
    if (fogRef.current) {
      fogRef.current.near = THREE.MathUtils.damp(
        fogRef.current.near,
        THREE.MathUtils.lerp(8.5, 20.0, rev),
        4.5,
        dt
      );
      fogRef.current.far = THREE.MathUtils.damp(
        fogRef.current.far,
        THREE.MathUtils.lerp(23.0, 118.0, rev),
        4.5,
        dt
      );
    }

    if (floorMatRef.current) {
      floorMatRef.current.roughness = THREE.MathUtils.lerp(0.86, 0.62, rev);
    }
  });

  return (
    <>
      <color attach="background" args={['#030407']} />
      <fog ref={fogRef} attach="fog" args={['#030407', 8.5, 23]} />

      <DreiEnvironment resolution={256} frames={1}>
        <color attach="background" args={['#020305']} />

        <Lightformer
          form="rect"
          intensity={2.4}
          color="#f4f8ff"
          scale={[0.85, 15, 1]}
          position={[0, 5.8, 0]}
          rotation={[Math.PI / 2, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={2.6}
          color="#cbe2ff"
          scale={[0.25, 13, 1]}
          position={[1.7, 5.0, 0.2]}
          rotation={[Math.PI / 2, 0, -0.14]}
        />
        <Lightformer
          form="rect"
          intensity={2.1}
          color="#dcebff"
          scale={[14, 0.16, 1]}
          position={[6.4, 0.92, 0]}
          rotation={[0, -Math.PI / 2, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.3}
          color="#7eaee6"
          scale={[13, 0.16, 1]}
          position={[-6.4, 1.05, 0]}
          rotation={[0, Math.PI / 2, 0]}
        />
        {/* Subtle warm Manhattan skyscraper window reflection strips */}
        <Lightformer
          form="rect"
          intensity={0.75}
          color="#ffc57d"
          scale={[16, 0.55, 1]}
          position={[7.2, 2.8, 0]}
          rotation={[0, -Math.PI / 2, 0]}
        />
        <Lightformer
          form="rect"
          intensity={0.55}
          color="#ffcf91"
          scale={[16, 0.55, 1]}
          position={[-7.2, 2.8, 0]}
          rotation={[0, Math.PI / 2, 0]}
        />
        <Lightformer
          form="rect"
          intensity={2.1}
          color="#edf4ff"
          scale={[7, 0.45, 1]}
          position={[0, 0.92, 6.8]}
          rotation={[0, Math.PI, 0]}
        />
        <Lightformer
          form="rect"
          intensity={2.6}
          color="#6db7ff"
          scale={[7, 0.45, 1]}
          position={[0, 1.35, -6.8]}
          rotation={[0, 0, 0]}
        />
      </DreiEnvironment>

      {/* Reflective dark studio & wet Manhattan asphalt base plane */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <circleGeometry args={[120, 72]} />
        <MeshReflectorMaterial
          ref={floorMatRef}
          blur={[340, 110]}
          resolution={512}
          mixBlur={1}
          mixStrength={24}
          roughness={0.86}
          depthScale={1.05}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.35}
          color="#05070b"
          metalness={0.62}
          mirror={0.48}
        />
      </mesh>

      <ContactShadows
        position={[0, 0.002, 0]}
        opacity={0.8}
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
