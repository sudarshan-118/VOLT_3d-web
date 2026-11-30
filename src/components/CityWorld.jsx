import React, { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { scrollState, smoothstep } from '../state/scrollState';

const LOOP_LEN = 240;
const HALF_LOOP = LOOP_LEN * 0.5;

function wrapZ(baseZ, offset) {
  return ((((baseZ - offset + HALF_LOOP) % LOOP_LEN) + LOOP_LEN) % LOOP_LEN) - HALF_LOOP;
}

// Deterministic pseudo-random helper for consistent city architecture
function seeded(i) {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export default function CityWorld() {
  const { size } = useThree();
  const isMobile = size.width < 768;
  const groupRef = useRef();
  const buildingMeshRef = useRef();
  const crownMeshRef = useRef();
  const poleMeshRef = useRef();
  const lampHeadMeshRef = useRef();
  const trafficBodyRef = useRef();
  const trafficHeadlightRef = useRef();
  const trafficTaillightRef = useRef();
  const signalPostRef = useRef();
  const signalLightRef = useRef();
  const roadMatRef = useRef();
  const buildingMatRef = useRef();
  const crownMatRef = useRef();
  const lampMatRef = useRef();

  const tempObj = useMemo(() => new THREE.Object3D(), []);
  const tempColor = useMemo(() => new THREE.Color(), []);

  // Sleek fastback silhouette geometry for distant traffic cars (not rectangular cubes)
  const trafficGeo = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-2.1, 0.14);
    s.lineTo(2.1, 0.14);
    s.lineTo(2.12, 0.44);
    s.quadraticCurveTo(1.55, 0.64, 0.85, 0.68);
    s.lineTo(0.15, 1.16);
    s.quadraticCurveTo(-0.45, 1.22, -1.25, 0.82);
    s.lineTo(-2.05, 0.76);
    s.lineTo(-2.1, 0.14);
    s.closePath();

    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 1.78,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.06,
      bevelSegments: 2,
    });
    geo.rotateY(-Math.PI / 2);
    geo.translate(0.89, 0, 0);
    geo.computeVertexNormals();
    return geo;
  }, []);

  // Build deterministic Manhattan block layout (8 blocks x 30m = 240m loop)
  const layout = useMemo(() => {
    const buildings = [];
    const crowns = [];
    let seed = 1;

    for (let block = 0; block < 8; block++) {
      const blockCenterZ = -HALF_LOOP + block * 30 + 15;
      // Leave clean 8m cross-streets every 60m
      const isIntersection = block % 2 === 0;
      const zSpread = isIntersection ? 9.5 : 13.0;

      for (const side of [-1, 1]) {
        // Front-row avenue towers + second-row deep canyon skyscrapers
        for (let row = 0; row < 2; row++) {
          const countInRow = row === 0 ? 2 : 2;
          for (let b = 0; b < countInRow; b++) {
            const r1 = seeded(seed++);
            const r2 = seeded(seed++);
            const r3 = seeded(seed++);
            const r4 = seeded(seed++);

            const w = 9 + r1 * 8.5;
            const d = 9 + r2 * 7.5;
            const h = row === 0 ? 28 + r3 * 54 : 46 + r4 * 72;
            const x = side * (16.5 + w * 0.5 + row * 16.5 + r2 * 4.5);
            const z = blockCenterZ + (b === 0 ? -zSpread * 0.55 : zSpread * 0.55) + (r1 - 0.5) * 2.0;

            buildings.push({ x, z, w, d, h, seed: r1 * 100 + r3 * 50 });

            // Upper setback / spire tier for authentic NY skyline silhouettes
            if (h > 44) {
              const cw = w * (0.55 + r4 * 0.2);
              const cd = d * (0.55 + r1 * 0.2);
              const ch = 8 + r2 * 18;
              crowns.push({ x, z, y: h + ch * 0.5, w: cw, d: cd, h: ch, seed: r4 * 100 });
            }
          }
        }
      }
    }

    // Street lamps every 15m along both avenue curbs
    const lamps = [];
    for (let i = 0; i < 16; i++) {
      const z = -HALF_LOOP + i * 15 + 7.5;
      lamps.push({ x: -10.6, z, side: -1 });
      lamps.push({ x: 10.6, z, side: 1 });
    }

    // Cross-street traffic signals every 60m
    const signals = [];
    for (let i = 0; i < 4; i++) {
      const z = -HALF_LOOP + i * 60 + 2;
      signals.push({ x: -9.8, z, side: -1 });
      signals.push({ x: 9.8, z, side: 1 });
    }

    // Distant traffic vehicles: oncoming in left lanes, far-ahead receding in right lanes
    const traffic = [];
    for (let i = 0; i < 16; i++) {
      const oncoming = i % 2 === 0;
      const laneX = oncoming
        ? -5.6 - (i % 4 === 0 ? 2.4 : 0)
        : 5.8 + (i % 3 === 0 ? 2.2 : 0);
      const zBase = -HALF_LOOP + (i / 16) * LOOP_LEN;
      traffic.push({
        x: laneX,
        zBase,
        oncoming,
        speed: oncoming ? 16 + (i % 3) * 3 : 11 + (i % 3) * 2,
      });
    }

    return { buildings, crowns, lamps, signals, traffic };
  }, []);

  // Procedural skyscraper facade shader with cool blue-gray concrete/glass massing & warm/white windows
  const buildingShaderArgs = useMemo(
    () => ({
      uniforms: {
        uReveal: { value: 0 },
        uFogColor: { value: new THREE.Color('#101b2e') },
        uFogNear: { value: 24.0 },
        uFogFar: { value: 134.0 },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        varying vec3 vLocalPos;
        varying float vInstanceSeed;

        void main() {
          vec4 worldPos = modelMatrix * instanceMatrix * vec4(position, 1.0);
          vWorldPos = worldPos.xyz;
          vNormal = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
          // Scale local unit box coordinates by instance dimensions for true-scale window bays
          vec3 instScale = vec3(
            length(instanceMatrix[0].xyz),
            length(instanceMatrix[1].xyz),
            length(instanceMatrix[2].xyz)
          );
          vLocalPos = position * instScale;
          vInstanceSeed = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
          gl_Position = projectionMatrix * viewMatrix * worldPos;
        }
      `,
      fragmentShader: `
        uniform float uReveal;
        uniform vec3 uFogColor;
        uniform float uFogNear;
        uniform float uFogFar;

        varying vec3 vWorldPos;
        varying vec3 vNormal;
        varying vec3 vLocalPos;
        varying float vInstanceSeed;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        void main() {
          vec3 n = abs(vNormal);
          // Roof top stays dark blue-gray steel
          if (n.y > 0.7) {
            vec3 roofCol = vec3(0.036, 0.052, 0.082) * uReveal;
            float dist = length(cameraPosition - vWorldPos);
            float fogF = smoothstep(uFogNear, uFogFar, dist);
            gl_FragColor = vec4(mix(roofCol, uFogColor, fogF), uReveal);
            return;
          }

          // Project horizontal facade coordinate along building face
          float faceU = n.x > 0.5 ? vLocalPos.z : vLocalPos.x;
          float faceV = vWorldPos.y;

          // Architectural window bay (1.9m wide x 3.4m floor height)
          vec2 cell = vec2(floor(faceU / 1.9), floor(faceV / 3.4));
          vec2 f = fract(vec2(faceU / 1.9, faceV / 3.4));

          // Mullions / concrete spandrel frame
          float winMask = step(0.18, f.x) * step(f.x, 0.82) * step(0.24, f.y) * step(f.y, 0.84);

          float rnd = hash21(cell + vec2(vInstanceSeed * 37.0, n.x * 11.0));
          float floorLit = hash21(vec2(cell.y, vInstanceSeed * 19.0));
          float isLit = step(0.56, rnd * 0.75 + floorLit * 0.35);

          // Storefront ground level warm glow (y < 5.2m)
          float storefront = (1.0 - smoothstep(3.5, 6.2, faceV)) * winMask * 0.65;

          // Mix warm amber/tungsten apartments & warm-white office windows
          vec3 warmWin = mix(vec3(1.0, 0.74, 0.42), vec3(1.0, 0.91, 0.76), hash21(cell * 2.1));
          vec3 coolWin = vec3(0.84, 0.91, 1.0);
          vec3 winColor = mix(warmWin, coolWin, step(0.74, hash21(cell + 7.3)));

          // Subtle vertical gradient inside window pane + cool blue-gray skyscraper facade
          float paneShade = 0.72 + 0.28 * (1.0 - f.y);
          float glassSheen = (0.5 + 0.5 * n.z) * 0.032 + smoothstep(0.0, 65.0, faceV) * 0.024;
          vec3 facadeBase = vec3(0.062, 0.086, 0.132) + vec3(0.04, 0.065, 0.105) * glassSheen;
          vec3 darkGlassPane = vec3(0.088, 0.125, 0.19) * winMask * (1.0 - isLit);
          vec3 litColor = winColor * (0.45 + 0.65 * rnd) * paneShade * winMask * isLit;
          vec3 storeColor = vec3(1.0, 0.78, 0.48) * storefront;

          // Subtle upward street-level warm bounce on lower building facade
          float streetBounce = exp(-faceV * 0.13) * 0.14;
          vec3 col = facadeBase + darkGlassPane + vec3(0.28, 0.18, 0.09) * streetBounce + litColor + storeColor;

          // Apply distance fog matching scene atmosphere
          float dist = length(cameraPosition - vWorldPos);
          float fogFactor = smoothstep(uFogNear, uFogFar, dist);
          col = mix(col, uFogColor, fogFactor) * uReveal;

          gl_FragColor = vec4(col, uReveal);
        }
      `,
    }),
    []
  );

  // Wet Manhattan avenue road overlay shader with lane markings, crosswalks & wet sheen
  const roadUniforms = useMemo(
    () => ({
      uDistance: { value: 0 },
      uReveal: { value: 0 },
      uSpeed: { value: 0 },
      uTime: { value: 0 },
    }),
    []
  );

  useFrame(({ clock }) => {
    const isWarm = scrollState.warmupActive;
    const rev = isWarm ? 0.08 : scrollState.cityReveal * (1 - smoothstep(0.964, 0.986, scrollState.progress));
    const dist = scrollState.driveDistance;
    const spd = scrollState.driveSpeed;
    const t = clock.getElapsedTime();

    const active = isWarm || rev > 0.015;
    if (groupRef.current) {
      groupRef.current.visible = active;
      groupRef.current.scale.setScalar(1);
      groupRef.current.position.y = 0;
    }
    if (!active) return;

    // Mobile density optimization (fewer distant instances cleanly without layout gaps)
    if (buildingMeshRef.current) {
      buildingMeshRef.current.count = isMobile
        ? Math.ceil(layout.buildings.length * 0.65)
        : layout.buildings.length;
    }
    if (crownMeshRef.current) {
      crownMeshRef.current.count = isMobile
        ? Math.ceil(layout.crowns.length * 0.6)
        : layout.crowns.length;
    }
    if (trafficBodyRef.current && trafficHeadlightRef.current && trafficTaillightRef.current) {
      const tCount = isMobile ? Math.ceil(layout.traffic.length * 0.55) : layout.traffic.length;
      trafficBodyRef.current.count = tCount;
      trafficHeadlightRef.current.count = tCount;
      trafficTaillightRef.current.count = tCount;
    }

    if (roadMatRef.current) {
      roadMatRef.current.uniforms.uDistance.value = dist;
      roadMatRef.current.uniforms.uReveal.value = rev;
      roadMatRef.current.uniforms.uSpeed.value = Math.abs(spd);
      roadMatRef.current.uniforms.uTime.value = t;
    }
    if (buildingMatRef.current) {
      buildingMatRef.current.uniforms.uReveal.value = rev;
    }
    if (crownMatRef.current) {
      crownMatRef.current.uniforms.uReveal.value = rev;
    }
    if (lampMatRef.current) {
      lampMatRef.current.opacity = rev;
    }

    // Update skyscraper instances along seamless wrapping avenue
    if (buildingMeshRef.current) {
      layout.buildings.forEach((b, i) => {
        const wz = wrapZ(b.z, dist);
        tempObj.position.set(b.x, b.h * 0.5, wz);
        tempObj.scale.set(b.w, b.h, b.d);
        tempObj.rotation.set(0, 0, 0);
        tempObj.updateMatrix();
        buildingMeshRef.current.setMatrixAt(i, tempObj.matrix);
      });
      buildingMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    if (crownMeshRef.current) {
      layout.crowns.forEach((c, i) => {
        const wz = wrapZ(c.z, dist);
        tempObj.position.set(c.x, c.y, wz);
        tempObj.scale.set(c.w, c.h, c.d);
        tempObj.rotation.set(0, 0, 0);
        tempObj.updateMatrix();
        crownMeshRef.current.setMatrixAt(i, tempObj.matrix);
      });
      crownMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    // Update street lamps
    if (poleMeshRef.current && lampHeadMeshRef.current) {
      layout.lamps.forEach((l, i) => {
        const wz = wrapZ(l.z, dist);
        tempObj.position.set(l.x, 3.6, wz);
        tempObj.scale.set(1, 1, 1);
        tempObj.rotation.set(0, 0, 0);
        tempObj.updateMatrix();
        poleMeshRef.current.setMatrixAt(i, tempObj.matrix);

        tempObj.position.set(l.x - l.side * 1.15, 7.15, wz);
        tempObj.updateMatrix();
        lampHeadMeshRef.current.setMatrixAt(i, tempObj.matrix);
      });
      poleMeshRef.current.instanceMatrix.needsUpdate = true;
      lampHeadMeshRef.current.instanceMatrix.needsUpdate = true;
    }

    // Update intersection traffic signal posts
    if (signalPostRef.current && signalLightRef.current) {
      layout.signals.forEach((s, i) => {
        const wz = wrapZ(s.z, dist);
        tempObj.position.set(s.x - s.side * 2.2, 5.4, wz);
        tempObj.scale.set(1, 1, 1);
        tempObj.rotation.set(0, 0, 0);
        tempObj.updateMatrix();
        signalPostRef.current.setMatrixAt(i, tempObj.matrix);

        tempObj.position.set(s.x - s.side * 3.4, 5.2, wz);
        tempObj.updateMatrix();
        signalLightRef.current.setMatrixAt(i, tempObj.matrix);
        // Alternating green/amber city signals
        tempColor.set(i % 4 < 2 ? '#34d399' : '#fbbf24');
        signalLightRef.current.setColorAt(i, tempColor);
      });
      signalPostRef.current.instanceMatrix.needsUpdate = true;
      signalLightRef.current.instanceMatrix.needsUpdate = true;
      if (signalLightRef.current.instanceColor) {
        signalLightRef.current.instanceColor.needsUpdate = true;
      }
    }

    // Update distant city traffic (white oncoming headlights, ruby receding taillights)
    if (trafficBodyRef.current && trafficHeadlightRef.current && trafficTaillightRef.current) {
      layout.traffic.forEach((tr, i) => {
        const worldShift = tr.oncoming
          ? dist + t * tr.speed
          : dist - t * tr.speed;
        let wz = wrapZ(tr.zBase, worldShift);

        // Keep right-lane traffic ahead of VOLT so it never clips VOLT
        if (!tr.oncoming && wz > -14 && wz < 22) {
          wz += 36;
        }

        tempObj.position.set(tr.x, 0.0, wz);
        tempObj.scale.set(1, 1, 1);
        tempObj.rotation.set(0, tr.oncoming ? Math.PI : 0, 0);
        tempObj.updateMatrix();
        trafficBodyRef.current.setMatrixAt(i, tempObj.matrix);

        // Headlights (visible for oncoming cars)
        const headZ = tr.oncoming ? wz - 2.12 : wz + 2.12;
        tempObj.position.set(tr.x, 0.46, headZ);
        tempObj.scale.set(tr.oncoming ? 1 : 0.001, 1, 1);
        tempObj.rotation.set(0, 0, 0);
        tempObj.updateMatrix();
        trafficHeadlightRef.current.setMatrixAt(i, tempObj.matrix);

        // Taillights (visible for receding cars)
        const tailZ = tr.oncoming ? wz + 2.12 : wz - 2.12;
        tempObj.position.set(tr.x, 0.68, tailZ);
        tempObj.scale.set(tr.oncoming ? 0.001 : 1, 1, 1);
        tempObj.rotation.set(0, 0, 0);
        tempObj.updateMatrix();
        trafficTaillightRef.current.setMatrixAt(i, tempObj.matrix);
      });

      trafficBodyRef.current.instanceMatrix.needsUpdate = true;
      trafficHeadlightRef.current.instanceMatrix.needsUpdate = true;
      trafficTaillightRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group ref={groupRef} position={[0, 0, 0]} name="manhattan-city-world">
      {/* Wet Manhattan Avenue Road Surface & Markings */}
      <mesh position={[0, 0.004, 15]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[21, 220]} />
        <shaderMaterial
          ref={roadMatRef}
          transparent
          depthWrite={false}
          uniforms={roadUniforms}
          vertexShader={`
            varying vec2 vWorldXZ;
            void main() {
              vec4 wp = modelMatrix * vec4(position, 1.0);
              vWorldXZ = wp.xz;
              gl_Position = projectionMatrix * viewMatrix * wp;
            }
          `}
          fragmentShader={`
            uniform float uDistance;
            uniform float uReveal;
            uniform float uSpeed;
            uniform float uTime;
            varying vec2 vWorldXZ;

            float hash21(vec2 p) {
              p = fract(p * vec2(234.34, 435.345));
              p += dot(p, p + 34.23);
              return fract(p.x * p.y);
            }

            void main() {
              float x = vWorldXZ.x;
              float z = vWorldXZ.y + uDistance;

              // Road surface bounds (-10.2m .. +10.2m)
              float roadMask = smoothstep(10.3, 9.9, abs(x));

              // Double amber center divider separating oncoming lanes at x = -3.4m
              float centerLineL = smoothstep(0.08, 0.03, abs(x + 3.55));
              float centerLineR = smoothstep(0.08, 0.03, abs(x + 3.25));
              float doubleAmber = max(centerLineL, centerLineR);

              // Crisp dashed white lane dividers at x = +3.4m and x = -6.8m
              float dashPattern = step(0.45, fract(z / 12.0));
              float laneR = smoothstep(0.075, 0.03, abs(x - 3.4)) * dashPattern;
              float laneL = smoothstep(0.075, 0.03, abs(x + 6.8)) * dashPattern;

              // Outer curb lines at x = +-9.6m
              float curbLine = smoothstep(0.09, 0.03, abs(abs(x) - 9.6));

              // Crosswalks every 60m
              float zMod = mod(z, 60.0);
              float inCrosswalk = step(0.0, zMod) * step(zMod, 3.2);
              float zebra = step(0.45, fract(x * 1.15)) * inCrosswalk * step(abs(x), 9.4);

              // Subtle warm streetlamp light pools every 15m along curbs
              float lampMod = abs(mod(z + 7.5, 15.0) - 7.5);
              float lampPool = exp(-lampMod * lampMod * 0.14) * exp(-pow(abs(x) - 8.5, 2.0) * 0.12);

              // Subtle wet asphalt specular sheen / streaks
              float grain = hash21(vec2(floor(x * 8.0), floor(z * 2.5)));
              float wetStreak = smoothstep(0.65, 1.0, grain) * 0.055 * (1.0 + min(uSpeed * 0.04, 1.5));

              vec3 asphalt = vec3(0.042, 0.056, 0.086) + vec3(0.09, 0.125, 0.19) * wetStreak;
              vec3 amberCol = vec3(0.95, 0.64, 0.2) * doubleAmber * 0.72;
              vec3 whiteCol = vec3(0.86, 0.9, 0.96) * (laneR + laneL + curbLine * 0.6 + zebra * 0.6) * 0.58;
              vec3 lampGlow = vec3(1.0, 0.7, 0.36) * lampPool * 0.28;

              // Sidewalk edge blue-gray concrete
              float sidewalk = (1.0 - roadMask) * 0.55;
              vec3 sidewalkCol = vec3(0.042, 0.052, 0.072) * sidewalk;

              vec3 col = mix(sidewalkCol, asphalt, roadMask) + amberCol + whiteCol + lampGlow;

              // Distance fade into blue-gray night fog
              float distFade = smoothstep(115.0, 24.0, length(vWorldXZ));
              float alpha = clamp((0.62 * roadMask + 0.38 * sidewalk + doubleAmber + laneR + laneL + zebra) * distFade * uReveal, 0.0, 0.9);

              gl_FragColor = vec4(col * uReveal, alpha);
            }
          `}
        />
      </mesh>

      {/* Instanced Manhattan Skyscrapers */}
      <instancedMesh
        ref={buildingMeshRef}
        args={[null, null, layout.buildings.length]}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <shaderMaterial
          ref={buildingMatRef}
          transparent
          args={[buildingShaderArgs]}
        />
      </instancedMesh>

      {/* Instanced Skyscraper Setbacks & Crowns */}
      <instancedMesh
        ref={crownMeshRef}
        args={[null, null, layout.crowns.length]}
        frustumCulled={false}
      >
        <boxGeometry args={[1, 1, 1]} />
        <shaderMaterial
          ref={crownMatRef}
          transparent
          args={[buildingShaderArgs]}
        />
      </instancedMesh>

      {/* Instanced Street Lamp Poles */}
      <instancedMesh
        ref={poleMeshRef}
        args={[null, null, layout.lamps.length]}
        frustumCulled={false}
      >
        <cylinderGeometry args={[0.07, 0.11, 7.2, 8]} />
        <meshStandardMaterial color="#141820" metalness={0.8} roughness={0.4} />
      </instancedMesh>

      {/* Instanced Warm Amber Street Lamp Fixtures */}
      <instancedMesh
        ref={lampHeadMeshRef}
        args={[null, null, layout.lamps.length]}
        frustumCulled={false}
      >
        <boxGeometry args={[0.85, 0.14, 0.32]} />
        <meshBasicMaterial
          ref={lampMatRef}
          color="#ffd199"
          transparent
          opacity={0}
          toneMapped={false}
        />
      </instancedMesh>

      {/* Intersection Traffic Signal Arms & Indicators */}
      <instancedMesh
        ref={signalPostRef}
        args={[null, null, layout.signals.length]}
        frustumCulled={false}
      >
        <boxGeometry args={[3.8, 0.14, 0.14]} />
        <meshStandardMaterial color="#11151c" metalness={0.7} roughness={0.5} />
      </instancedMesh>

      <instancedMesh
        ref={signalLightRef}
        args={[null, null, layout.signals.length]}
        frustumCulled={false}
      >
        <sphereGeometry args={[0.16, 10, 10]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </instancedMesh>

      {/* Distant Traffic Vehicles + Headlights + Taillights */}
      <instancedMesh
        ref={trafficBodyRef}
        args={[trafficGeo, null, layout.traffic.length]}
        frustumCulled={false}
      >
        <meshStandardMaterial color="#0b0e15" metalness={0.75} roughness={0.32} />
      </instancedMesh>

      <instancedMesh
        ref={trafficHeadlightRef}
        args={[null, null, layout.traffic.length]}
        frustumCulled={false}
      >
        <boxGeometry args={[1.35, 0.14, 0.08]} />
        <meshBasicMaterial color="#eef6ff" toneMapped={false} />
      </instancedMesh>

      <instancedMesh
        ref={trafficTaillightRef}
        args={[null, null, layout.traffic.length]}
        frustumCulled={false}
      >
        <boxGeometry args={[1.45, 0.12, 0.08]} />
        <meshBasicMaterial color="#ff1e3a" toneMapped={false} />
      </instancedMesh>
    </group>
  );
}
