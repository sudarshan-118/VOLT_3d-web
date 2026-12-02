import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { clamp01, scrollState, smoothstep } from '../state/scrollState';

/**
 * 3D Architectural Form Splines bridging VOLT typography into the physical vehicle.
 * Each letter contributes signature structural geometry right on VOLT's chassis:
 * - V -> Front nose chevron, hood ribs, & DRL leading edge
 * - O -> Front turbine wheel rims & circular rotor rings
 * - L -> Lower rocker aero blades & sweeping shoulder beltlines
 * - T -> Fastback roofline spine & transverse rear light bar
 */
export default function BrandTransform() {
  const groupRef = useRef();
  const matRefs = useRef([]);

  const letterCurves = useMemo(() => {
    // V: Front nose V-signature + hood sculpting lines
    const vPaths = [
      [
        [0.0, 0.45, 2.55],
        [0.44, 0.49, 2.38],
        [0.82, 0.62, 1.88],
        [0.72, 0.78, 1.05],
      ],
      [
        [0.0, 0.45, 2.55],
        [-0.44, 0.49, 2.38],
        [-0.82, 0.62, 1.88],
        [-0.72, 0.78, 1.05],
      ],
      [
        [0.0, 0.45, 2.52],
        [0.0, 0.64, 1.98],
        [0.0, 0.79, 1.15],
      ],
    ];

    // O: Circular wheel rings (FL & FR wheelhouses)
    const oPaths = [1, -1].map((side) => {
      const pts = [];
      const steps = 28;
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        pts.push([side * 0.87, 0.365 + Math.sin(a) * 0.365, 1.44 + Math.cos(a) * 0.365]);
      }
      return pts;
    });

    // L: Elongated side rocker + rising shoulder beltline curves
    const lPaths = [1, -1].flatMap((side) => [
      [
        [side * 0.92, 0.18, 1.95],
        [side * 0.92, 0.16, 0.5],
        [side * 0.94, 0.18, -1.1],
        [side * 0.92, 0.34, -2.2],
      ],
      [
        [side * 0.92, 0.64, 1.75],
        [side * 0.91, 0.75, 0.55],
        [side * 0.94, 0.83, -0.85],
        [side * 0.88, 0.81, -2.35],
      ],
    ]);

    // T: Canopy centerline spine + transverse full-width rear deck bar
    const tPaths = [
      [
        [0.0, 0.78, 1.12],
        [0.0, 1.12, 0.32],
        [0.0, 1.31, -0.15],
        [0.0, 1.14, -1.18],
        [0.0, 0.86, -2.32],
      ],
      [
        [-0.76, 0.78, -2.41],
        [-0.38, 0.78, -2.46],
        [0.0, 0.78, -2.48],
        [0.38, 0.78, -2.46],
        [0.76, 0.78, -2.41],
      ],
    ];

    const groups = [
      { key: 'V', startDelay: 0.0, paths: vPaths },
      { key: 'O', startDelay: 0.1, paths: oPaths },
      { key: 'L', startDelay: 0.18, paths: lPaths },
      { key: 'T', startDelay: 0.25, paths: tPaths },
    ];

    return groups.map((g) => ({
      ...g,
      geos: g.paths.map((pts) => {
        const curve = new THREE.CatmullRomCurve3(
          pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))
        );
        return new THREE.TubeGeometry(curve, 48, 0.011, 6, false);
      }),
      uniforms: {
        uTime: { value: 0 },
        uDraw: { value: 0 },
        uOpacity: { value: 0 },
        uSpread: { value: 1 },
      },
    }));
  }, []);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const p = scrollState.progress;
    const t = clock.getElapsedTime();

    const isWarm = scrollState.warmupActive;
    const active = isWarm || (p >= 0.012 && p <= 0.088);
    if (groupRef.current) {
      groupRef.current.visible = active;
    }
    if (!active) return;

    const fadeOut = 1 - smoothstep(0.056, 0.082, p);
    const spreadOut = 1 - smoothstep(0.014, 0.052, p);

    letterCurves.forEach((group, idx) => {
      const mat = matRefs.current[idx];
      if (!mat) return;
      if (isWarm) {
        mat.uniforms.uOpacity.value = 0.05;
        mat.uniforms.uDraw.value = 1.0;
        mat.uniforms.uSpread.value = 0.5;
        return;
      }
      const drawStart = 0.014 + group.startDelay * 0.04;
      const draw = smoothstep(drawStart, drawStart + 0.026, p);
      const opacity = clamp01(smoothstep(0.012, 0.026, p) * fadeOut);

      mat.uniforms.uTime.value = t;
      mat.uniforms.uDraw.value = THREE.MathUtils.damp(mat.uniforms.uDraw.value, draw, 7.0, dt);
      mat.uniforms.uOpacity.value = THREE.MathUtils.damp(mat.uniforms.uOpacity.value, opacity, 7.0, dt);
      mat.uniforms.uSpread.value = THREE.MathUtils.damp(mat.uniforms.uSpread.value, spreadOut, 6.0, dt);
    });
  });

  return (
    <group ref={groupRef} visible={false} name="brand-transform-lines">
      {letterCurves.map((group, gIdx) => (
        <group key={group.key}>
          {group.geos.map((geo, mIdx) => (
            <mesh key={`${group.key}-${mIdx}`} geometry={geo}>
              <shaderMaterial
                ref={(el) => {
                  if (mIdx === 0) matRefs.current[gIdx] = el;
                }}
                transparent
                depthWrite={false}
                blending={THREE.AdditiveBlending}
                uniforms={group.uniforms}
                vertexShader={`
                  uniform float uSpread;
                  uniform float uTime;
                  varying vec2 vUv;
                  void main() {
                    vUv = uv;
                    vec3 p = position;
                    // Morph from wide letter-space trajectory inward onto exact chassis silhouette
                    float explode = uSpread * 1.65;
                    p.x *= (1.0 + explode * 0.65);
                    p.y += uSpread * (0.45 * sin(position.z * 0.8 + uTime * 0.5));
                    p.z += uSpread * (position.x * 0.45);
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
                  }
                `}
                fragmentShader={`
                  uniform float uTime;
                  uniform float uDraw;
                  uniform float uOpacity;
                  varying vec2 vUv;

                  void main() {
                    float drawHead = smoothstep(uDraw + 0.02, max(0.0, uDraw - 0.08), vUv.x);
                    float leadingSpark = exp(-pow((vUv.x - uDraw) * 14.0, 2.0)) * step(0.01, uDraw);
                    float pulse = 0.72 + 0.28 * sin(vUv.x * 16.0 - uTime * 3.0);

                    float alpha = (drawHead * 0.62 * pulse + leadingSpark * 0.95) * uOpacity;
                    vec3 silverIce = mix(vec3(0.42, 0.68, 0.98), vec3(0.96, 0.98, 1.0), leadingSpark + pulse * 0.35);

                    gl_FragColor = vec4(silverIce, clamp(alpha, 0.0, 0.95));
                  }
                `}
              />
            </mesh>
          ))}
        </group>
      ))}
    </group>
  );
}
