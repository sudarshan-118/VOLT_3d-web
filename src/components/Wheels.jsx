import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { scrollState, smoothstep } from '../state/scrollState';

const TIRE_RADIUS = 0.365;
const RIM_RADIUS = 0.268;

function createTireGeometry(width) {
  const halfW = width * 0.5;
  const rInner = RIM_RADIUS - 0.005;
  const rOuter = TIRE_RADIUS;

  const points = [
    new THREE.Vector2(rInner, -halfW * 0.88),
    new THREE.Vector2(rInner + 0.015, -halfW * 0.96),
    new THREE.Vector2(rInner + 0.045, -halfW * 1.0),
    new THREE.Vector2(rOuter - 0.024, -halfW * 0.96),
    new THREE.Vector2(rOuter - 0.006, -halfW * 0.84),
    new THREE.Vector2(rOuter, -halfW * 0.62),
    new THREE.Vector2(rOuter + 0.002, 0),
    new THREE.Vector2(rOuter, halfW * 0.62),
    new THREE.Vector2(rOuter - 0.006, halfW * 0.84),
    new THREE.Vector2(rOuter - 0.024, halfW * 0.96),
    new THREE.Vector2(rInner + 0.045, halfW * 1.0),
    new THREE.Vector2(rInner + 0.015, halfW * 0.96),
    new THREE.Vector2(rInner, halfW * 0.88),
  ];

  const geo = new THREE.LatheGeometry(points, 56);
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createRimBarrelGeometry(width) {
  const halfW = width * 0.44;
  const rRim = RIM_RADIUS;

  const points = [
    new THREE.Vector2(rRim - 0.022, -halfW),
    new THREE.Vector2(rRim, -halfW),
    new THREE.Vector2(rRim, -halfW + 0.014),
    new THREE.Vector2(rRim - 0.016, -halfW + 0.028),
    new THREE.Vector2(rRim - 0.024, 0),
    new THREE.Vector2(rRim - 0.014, halfW - 0.026),
    new THREE.Vector2(rRim, halfW - 0.012),
    new THREE.Vector2(rRim, halfW),
    new THREE.Vector2(rRim - 0.018, halfW),
    new THREE.Vector2(rRim - 0.026, halfW - 0.014),
  ];

  const geo = new THREE.LatheGeometry(points, 48);
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function createSpokeGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.014, 0.052);
  shape.lineTo(0.012, 0.052);
  shape.lineTo(0.022, 0.165);
  shape.lineTo(0.007, 0.256);
  shape.lineTo(-0.009, 0.256);
  shape.lineTo(-0.021, 0.158);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.022,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
  });

  geo.rotateY(Math.PI / 2);
  geo.translate(-0.011, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

function createAeroBladeGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.01, 0.068);
  shape.lineTo(0.032, 0.092);
  shape.lineTo(0.044, 0.246);
  shape.lineTo(0.008, 0.25);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: 1,
  });

  geo.rotateY(Math.PI / 2);
  geo.translate(-0.006, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

function createCaliperGeometry() {
  const shape = new THREE.Shape();
  const rIn = 0.138;
  const rOut = 0.205;
  const aStart = -0.34;
  const aEnd = 0.34;

  shape.absarc(0, 0, rOut, aStart, aEnd, false);
  shape.absarc(0, 0, rIn, aEnd, aStart, true);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.056,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
    curveSegments: 16,
  });

  geo.rotateY(Math.PI / 2);
  geo.translate(-0.028, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

export default function Wheels() {
  const spinRefs = useRef([]);
  const blurMatRefs = useRef([]);

  const blurUniforms = useMemo(
    () => ({
      uBlur: { value: 0 },
      uTime: { value: 0 },
    }),
    []
  );

  const assets = useMemo(() => {
    const frontTire = createTireGeometry(0.265);
    const rearTire = createTireGeometry(0.295);
    const frontBarrel = createRimBarrelGeometry(0.265);
    const rearBarrel = createRimBarrelGeometry(0.295);
    const spoke = createSpokeGeometry();
    const aeroBlade = createAeroBladeGeometry();
    const caliper = createCaliperGeometry();

    const tireMat = new THREE.MeshStandardMaterial({
      color: '#1d2129',
      roughness: 0.84,
      metalness: 0.08,
    });

    const alloyMat = new THREE.MeshPhysicalMaterial({
      color: '#bcc8da',
      metalness: 0.92,
      roughness: 0.22,
      clearcoat: 0.65,
      clearcoatRoughness: 0.1,
      envMapIntensity: 1.8,
    });

    const darkInsertMat = new THREE.MeshStandardMaterial({
      color: '#2d3748',
      metalness: 0.78,
      roughness: 0.32,
      envMapIntensity: 1.4,
    });

    const rotorMat = new THREE.MeshStandardMaterial({
      color: '#96a2b4',
      metalness: 0.88,
      roughness: 0.28,
    });

    const caliperMat = new THREE.MeshStandardMaterial({
      color: '#d4ae6c',
      metalness: 0.84,
      roughness: 0.26,
    });

    const centerAccentMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0.55, 0.88, 1.0),
      toneMapped: false,
    });

    return {
      frontTire,
      rearTire,
      frontBarrel,
      rearBarrel,
      spoke,
      aeroBlade,
      caliper,
      tireMat,
      alloyMat,
      darkInsertMat,
      rotorMat,
      caliperMat,
      centerAccentMat,
    };
  }, []);

  const corners = [
    { key: 'fl', pos: [0.835, TIRE_RADIUS, 1.44], isRight: false, isRear: false },
    { key: 'fr', pos: [-0.835, TIRE_RADIUS, 1.44], isRight: true, isRear: false },
    { key: 'rl', pos: [0.85, TIRE_RADIUS, -1.44], isRight: false, isRear: true },
    { key: 'rr', pos: [-0.85, TIRE_RADIUS, -1.44], isRight: true, isRear: true },
  ];

  const spokeAngles = [0, 1, 2, 3, 4].map((i) => (i * Math.PI * 2) / 5);

  useFrame(({ clock }, delta) => {
    const dt = Math.min(delta, 0.05);
    const totalAngle = scrollState.wheelSpinAngle;
    const finaleDim = 1 - scrollState.finaleSilence;
    const wheelRev = scrollState.warmupActive ? 1 : scrollState.wheelReveal;

    // Layer 6 reveal: gradually awaken turbine metallic highlights & hub accent
    assets.alloyMat.envMapIntensity = (0.18 + wheelRev * 1.62) * finaleDim;
    assets.darkInsertMat.envMapIntensity = (0.15 + wheelRev * 1.25) * finaleDim;
    const hubMult = (0.15 + wheelRev * 1.35) * finaleDim;
    assets.centerAccentMat.color.setRGB(0.42 * hubMult, 0.82 * hubMult, 1.0 * hubMult);

    spinRefs.current.forEach((group, idx) => {
      if (!group) return;
      const isRight = idx % 2 === 1;
      group.rotation.x = isRight ? -totalAngle : totalAngle;
    });

    // Radial turbine blur activates smoothly during Section 03 Performance surge & high Manhattan speed
    const perfBlur = scrollState.perfWheelSpin * smoothstep(0.398, 0.430, scrollState.progress) * 0.72;
    const speedBlur = THREE.MathUtils.clamp((Math.abs(scrollState.driveSpeed) - 10) / 36, 0, 1);
    blurUniforms.uTime.value = clock.getElapsedTime();
    blurUniforms.uBlur.value = THREE.MathUtils.damp(
      blurUniforms.uBlur.value,
      Math.max(perfBlur, speedBlur) * finaleDim,
      5.0,
      dt
    );
    blurMatRefs.current.forEach((m) => {
      if (m) m.visible = scrollState.warmupActive || blurUniforms.uBlur.value > 0.02;
    });
  });

  return (
    <group name="wheels">
      {corners.map(({ key, pos, isRight, isRear }, idx) => {
        const tireGeo = isRear ? assets.rearTire : assets.frontTire;
        const barrelGeo = isRear ? assets.rearBarrel : assets.frontBarrel;
        const faceX = isRear ? 0.115 : 0.102;
        const caliperAngle = isRear ? 0.55 : -2.55;

        return (
          <group
            key={key}
            position={pos}
            rotation={[0, isRight ? Math.PI : 0, 0]}
          >
            <group
              ref={(el) => {
                spinRefs.current[idx] = el;
              }}
            >
              <mesh geometry={tireGeo} material={assets.tireMat} castShadow receiveShadow />
              <mesh geometry={barrelGeo} material={assets.darkInsertMat} castShadow />

              <mesh position={[faceX + 0.012, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
                <torusGeometry args={[RIM_RADIUS - 0.008, 0.008, 12, 48]} />
                <primitive object={assets.alloyMat} attach="material" />
              </mesh>

              <group position={[faceX, 0, 0]}>
                {spokeAngles.map((angle, sIdx) => (
                  <group key={sIdx} rotation={[angle, 0, 0]}>
                    <mesh
                      geometry={assets.spoke}
                      material={assets.alloyMat}
                      rotation={[0.09, 0, -0.06]}
                      castShadow
                    />
                    <mesh
                      geometry={assets.spoke}
                      material={assets.alloyMat}
                      rotation={[-0.14, 0, -0.06]}
                      castShadow
                    />
                    <mesh
                      geometry={assets.aeroBlade}
                      material={assets.darkInsertMat}
                      position={[-0.018, 0, 0]}
                      rotation={[0.32, 0, 0]}
                    />
                  </group>
                ))}

                <mesh rotation={[0, 0, Math.PI / 2]} position={[0.005, 0, 0]}>
                  <cylinderGeometry args={[0.056, 0.064, 0.03, 28]} />
                  <primitive object={assets.darkInsertMat} attach="material" />
                </mesh>
                <mesh rotation={[0, Math.PI / 2, 0]} position={[0.021, 0, 0]}>
                  <torusGeometry args={[0.034, 0.0035, 10, 28]} />
                  <primitive object={assets.centerAccentMat} attach="material" />
                </mesh>
              </group>

              <mesh rotation={[0, 0, Math.PI / 2]} position={[0.015, 0, 0]}>
                <cylinderGeometry args={[0.192, 0.192, 0.02, 36]} />
                <primitive object={assets.rotorMat} attach="material" />
              </mesh>
              <mesh rotation={[0, 0, Math.PI / 2]} position={[0.024, 0, 0]}>
                <cylinderGeometry args={[0.095, 0.095, 0.032, 24]} />
                <primitive object={assets.darkInsertMat} attach="material" />
              </mesh>
            </group>

            {/* Subtle radial motion-blur ring at speed */}
            <mesh
              ref={(el) => {
                blurMatRefs.current[idx] = el;
              }}
              position={[faceX + 0.016, 0, 0]}
              rotation={[0, Math.PI / 2, 0]}
              visible={false}
            >
              <ringGeometry args={[0.075, RIM_RADIUS - 0.012, 36]} />
              <shaderMaterial
                transparent
                depthWrite={false}
                blending={THREE.AdditiveBlending}
                uniforms={blurUniforms}
                vertexShader={`
                  varying vec2 vUv;
                  varying vec3 vPos;
                  void main() {
                    vUv = uv;
                    vPos = position;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                  }
                `}
                fragmentShader={`
                  uniform float uBlur;
                  uniform float uTime;
                  varying vec3 vPos;

                  void main() {
                    float r = length(vPos.xy);
                    float ang = atan(vPos.y, vPos.x);
                    float streak = 0.5 + 0.5 * sin(ang * 5.0 - uTime * 28.0);
                    float ringFade = smoothstep(0.075, 0.13, r) * smoothstep(0.256, 0.21, r);
                    float alpha = ringFade * (0.14 + streak * 0.24) * uBlur;
                    gl_FragColor = vec4(0.72, 0.84, 0.98, alpha);
                  }
                `}
              />
            </mesh>

            {/* Stationary brake caliper */}
            <mesh
              geometry={assets.caliper}
              material={assets.caliperMat}
              position={[0.025, 0, 0]}
              rotation={[caliperAngle, 0, 0]}
            />
          </group>
        );
      })}
    </group>
  );
}
