import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import VehicleBody from './VehicleBody';
import Wheels from './Wheels';
import { VEHICLE_ASSET_CONFIG } from '../assets/vehicle/vehicleConfig';
import { bandEnvelope, scrollState, smoothstep } from '../state/scrollState';

function matchWheelSlot(name) {
  const n = (name || '').toLowerCase();
  const { wheelNodeNames } = VEHICLE_ASSET_CONFIG;
  for (const [slot, aliases] of Object.entries(wheelNodeNames)) {
    if (aliases.some((alias) => alias.toLowerCase() === n)) {
      return slot;
    }
  }
  if (/wheel|tire|rim/.test(n)) {
    if (/fl|front.*left|left.*front/.test(n)) return 'frontLeft';
    if (/fr|front.*right|right.*front/.test(n)) return 'frontRight';
    if (/rl|rear.*left|left.*rear|back.*left/.test(n)) return 'rearLeft';
    if (/rr|rear.*right|right.*rear|back.*right/.test(n)) return 'rearRight';
  }
  return null;
}

/**
 * Production GLB vehicle loader, normalizer, material harmonizer, and wheel/light binder.
 * Activated automatically whenever a `.glb` asset is dropped into `src/assets/vehicle/`.
 */
function ProductionGLBVehicle({ url }) {
  const gltf = useGLTF(url, true);
  const wheelsRef = useRef({
    frontLeft: null,
    frontRight: null,
    rearLeft: null,
    rearRight: null,
  });
  const headlightMatsRef = useRef([]);
  const taillightMatsRef = useRef([]);
  const beamLightRef = useRef();
  const beamWashMatRef = useRef();
  const cabinLightRef = useRef();
  const rearLightRef = useRef();

  const headTargetObj = useMemo(() => {
    const obj = new THREE.Object3D();
    obj.position.set(0, 0.0, 16.0);
    return obj;
  }, []);

  const preparedScene = useMemo(() => {
    const root = gltf.scene.clone(true);

    // Auto-normalize scale and ground tires at y = 0
    const box = new THREE.Box3().setFromObject(root);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxHorizontal = Math.max(size.z, size.x, 0.001);
    const scaleFactor = VEHICLE_ASSET_CONFIG.targetDimensions.length / maxHorizontal;
    root.scale.multiplyScalar(scaleFactor);

    const scaledBox = new THREE.Box3().setFromObject(root);
    const scaledCenter = new THREE.Vector3();
    scaledBox.getCenter(scaledCenter);
    root.position.x -= scaledCenter.x;
    root.position.z -= scaledCenter.z;
    root.position.y -= scaledBox.min.y;

    const { materialMatchers } = VEHICLE_ASSET_CONFIG;
    const headMats = [];
    const tailMats = [];
    const foundWheels = {
      frontLeft: null,
      frontRight: null,
      rearLeft: null,
      rearRight: null,
    };

    root.traverse((node) => {
      if (!node) return;
      const slot = matchWheelSlot(node.name);
      if (slot && !foundWheels[slot]) {
        foundWheels[slot] = node;
      }

      if (node.isMesh) {
        node.castShadow = true;
        node.receiveShadow = true;

        const mat = node.material;
        if (!mat) return;
        const key = `${node.name} ${mat.name || ''}`;

        if (materialMatchers.headlight.test(key)) {
          const m = mat.clone();
          m.emissive = new THREE.Color('#eef5ff');
          m.emissiveIntensity = 3.2;
          m.toneMapped = false;
          node.material = m;
          headMats.push(m);
        } else if (materialMatchers.taillight.test(key)) {
          const m = mat.clone();
          m.emissive = new THREE.Color('#ff1532');
          m.emissiveIntensity = 2.8;
          m.toneMapped = false;
          node.material = m;
          tailMats.push(m);
        } else if (materialMatchers.glass.test(key)) {
          node.material = new THREE.MeshPhysicalMaterial({
            color: '#111926',
            metalness: 0.14,
            roughness: 0.065,
            clearcoat: 0.75,
            clearcoatRoughness: 0.08,
            transmission: 0.25,
            transparent: true,
            opacity: 0.82,
            ior: 1.5,
            envMapIntensity: 1.15,
          });
        } else if (materialMatchers.paint.test(key)) {
          node.material = new THREE.MeshPhysicalMaterial({
            color: '#364152',
            metalness: 0.84,
            roughness: 0.24,
            clearcoat: 1.0,
            clearcoatRoughness: 0.06,
            envMapIntensity: 1.55,
          });
        } else if (materialMatchers.tire.test(key)) {
          node.material = new THREE.MeshStandardMaterial({
            color: '#181b21',
            roughness: 0.84,
            metalness: 0.06,
          });
        } else if (materialMatchers.rim.test(key)) {
          node.material = new THREE.MeshPhysicalMaterial({
            color: '#9aa6b8',
            metalness: 0.92,
            roughness: 0.2,
            clearcoat: 0.65,
          });
        } else if (materialMatchers.interior.test(key)) {
          node.material = new THREE.MeshStandardMaterial({
            color: '#1d232e',
            roughness: 0.82,
            metalness: 0.08,
          });
        }
      }
    });

    wheelsRef.current = foundWheels;
    headlightMatsRef.current = headMats;
    taillightMatsRef.current = tailMats;

    return root;
  }, [gltf.scene]);

  useEffect(() => {
    return () => {
      headlightMatsRef.current.forEach((m) => m.dispose());
      taillightMatsRef.current.forEach((m) => m.dispose());
    };
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const p = scrollState.progress;

    const totalAngle = scrollState.wheelSpinAngle;

    const { frontLeft, frontRight, rearLeft, rearRight } = wheelsRef.current;
    if (frontLeft) frontLeft.rotation.x = totalAngle;
    if (rearLeft) rearLeft.rotation.x = totalAngle;
    if (frontRight) frontRight.rotation.x = totalAngle;
    if (rearRight) rearRight.rotation.x = totalAngle;

    const finaleDim = 1 - scrollState.finaleSilence;
    const headFeatureBoost = bandEnvelope(p, 0.456, 0.486, 0.496, 0.506);
    const cabinFeature = scrollState.cabinReveal;
    const tailFeatureBoost = bandEnvelope(p, 0.640, 0.672, 0.680, 0.690);
    const nightHead = scrollState.cityReveal;

    const headIntensity =
      (scrollState.headlightIgnition * 3.4 + nightHead * 1.1 + headFeatureBoost * 2.4) * finaleDim;
    headlightMatsRef.current.forEach((m) => {
      m.emissiveIntensity = THREE.MathUtils.damp(m.emissiveIntensity, headIntensity, 6.0, dt);
    });

    const tailIntensity =
      (scrollState.taillightIgnition * 2.9 + nightHead * 0.9 + tailFeatureBoost * 3.6) * finaleDim;
    taillightMatsRef.current.forEach((m) => {
      m.emissiveIntensity = THREE.MathUtils.damp(m.emissiveIntensity, tailIntensity, 6.0, dt);
    });

    const beamDrive =
      Math.max(nightHead, headFeatureBoost * smoothstep(0.472, 0.494, p) * 0.72) * finaleDim;

    if (beamLightRef.current) {
      beamLightRef.current.intensity = THREE.MathUtils.damp(
        beamLightRef.current.intensity,
        beamDrive * 52 + headFeatureBoost * 28 * finaleDim,
        5.5,
        dt
      );
    }
    if (beamWashMatRef.current) {
      beamWashMatRef.current.uniforms.uOpacity.value = THREE.MathUtils.damp(
        beamWashMatRef.current.uniforms.uOpacity.value,
        (beamDrive * 0.068 + headFeatureBoost * 0.06) * finaleDim,
        5.5,
        dt
      );
    }
    if (cabinLightRef.current) {
      cabinLightRef.current.intensity = THREE.MathUtils.damp(
        cabinLightRef.current.intensity,
        (0.35 + cabinFeature * 2.65) * finaleDim,
        5.5,
        dt
      );
    }
    if (rearLightRef.current) {
      rearLightRef.current.intensity = THREE.MathUtils.damp(
        rearLightRef.current.intensity,
        (0.4 * scrollState.taillightIgnition + nightHead * 2.2 + tailFeatureBoost * 4.8) * finaleDim,
        5.5,
        dt
      );
    }
  });

  return (
    <group name="volt-production-glb">
      <primitive object={preparedScene} />

      {/* Synchronized Headlight Road Illumination & Ground Beam Wash */}
      <primitive object={headTargetObj} />
      <spotLight
        ref={beamLightRef}
        position={[0, 0.48, 2.48]}
        target={headTargetObj}
        angle={0.56}
        penumbra={0.85}
        intensity={0}
        distance={38}
        decay={1.35}
        color="#f2f6ff"
      />
      <mesh position={[0, 0.009, 9.5]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[6.4, 14.5]} />
        <shaderMaterial
          ref={beamWashMatRef}
          transparent
          depthWrite={false}
          blending={THREE.AdditiveBlending}
          uniforms={{ uOpacity: { value: 0 } }}
          vertexShader={`
            varying vec2 vUv;
            void main() {
              vUv = uv;
              gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
          `}
          fragmentShader={`
            uniform float uOpacity;
            varying vec2 vUv;
            void main() {
              float fwd = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.25, vUv.y);
              float spread = 0.18 + vUv.y * 0.36;
              float xL = exp(-pow((vUv.x - 0.38) / spread, 2.0) * 3.2);
              float xR = exp(-pow((vUv.x - 0.62) / spread, 2.0) * 3.2);
              float beam = (xL + xR) * fwd;
              gl_FragColor = vec4(0.92, 0.95, 1.0, beam * uOpacity * 3.2);
            }
          `}
        />
      </mesh>

      {/* Synchronized Subtle Cabin & Rear Taillight Bounce */}
      <pointLight
        ref={cabinLightRef}
        position={[0.1, 0.95, 0.05]}
        intensity={0.35}
        distance={2.0}
        decay={2}
        color="#a8d4ff"
      />
      <pointLight
        ref={rearLightRef}
        position={[0, 0.68, -2.75]}
        intensity={0.5}
        distance={6.0}
        decay={1.8}
        color="#ff1a35"
      />
    </group>
  );
}

/**
 * Unified VOLT Vehicle interface used by Vehicle.jsx.
 * Loads a production `.glb` automatically when available in `src/assets/vehicle/`,
 * or cleanly falls back to the high-detail procedural VOLT model.
 */
export default function VOLTVehicle() {
  if (VEHICLE_ASSET_CONFIG.hasProductionModel && VEHICLE_ASSET_CONFIG.glbUrl) {
    return <ProductionGLBVehicle url={VEHICLE_ASSET_CONFIG.glbUrl} />;
  }

  return (
    <group name="volt-procedural-fallback">
      <VehicleBody />
      <Wheels />
    </group>
  );
}
