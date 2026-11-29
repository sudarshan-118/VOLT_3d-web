import React, { Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import Environment from './Environment';
import Lights from './Lights';
import Vehicle from './Vehicle';
import CityWorld from './CityWorld';
import BrandTransform from './BrandTransform';
import CalloutAnchors from './CalloutAnchors';
import CameraController from './CameraController';
import { stepScrollDamping } from '../state/scrollState';

function ScrollDampingDriver() {
  useFrame((_, delta) => {
    stepScrollDamping(delta);
  }, -1);
  return null;
}

export default function Scene() {
  return (
    <div className="canvas-wrapper">
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{
          position: [0.0, 1.35, 7.4],
          fov: 34,
          near: 0.1,
          far: 165,
        }}
        gl={{
          antialias: true,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
      >
        <Suspense fallback={null}>
          <ScrollDampingDriver />
          <Environment />
          <Lights />
          <BrandTransform />
          <CityWorld />
          <Vehicle />
          <CameraController />
          <CalloutAnchors />
        </Suspense>
      </Canvas>
    </div>
  );
}
