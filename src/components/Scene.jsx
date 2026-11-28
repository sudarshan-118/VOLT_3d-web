import React, { Suspense } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import Environment from './Environment';
import Lights from './Lights';
import Vehicle from './Vehicle';
import CityWorld from './CityWorld';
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
          position: [4.65, 1.44, 5.32],
          fov: 34,
          near: 0.1,
          far: 160,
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
          <CityWorld />
          <Vehicle />
          <CameraController />
        </Suspense>
      </Canvas>
    </div>
  );
}
