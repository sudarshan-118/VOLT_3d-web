import React, { Suspense, useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import Environment from './Environment';
import Lights from './Lights';
import Vehicle from './Vehicle';
import CityWorld from './CityWorld';
import BrandTransform from './BrandTransform';
import CalloutAnchors from './CalloutAnchors';
import CameraController from './CameraController';
import { scrollState, stepScrollDamping } from '../state/scrollState';

function ScrollDampingDriver() {
  const { gl, scene, camera } = useThree();
  const compiledRef = useRef(false);
  const curtainDismissedRef = useRef(false);

  useEffect(() => {
    window.__VOLT_DIAG = () => ({
      programs: gl.info?.programs?.length ?? 0,
      calls: gl.info?.render?.calls ?? 0,
      triangles: gl.info?.render?.triangles ?? 0,
      warmupFrames: scrollState.warmupFrames,
      warmupActive: scrollState.warmupActive,
    });

    if (!compiledRef.current) {
      compiledRef.current = true;
      try {
        gl.compile(scene, camera);
      } catch {
        // Warmup frames below also rasterize all mounted meshes cleanly
      }
    }
    return () => {
      delete window.__VOLT_DIAG;
    };
  }, [gl, scene, camera]);

  useFrame((_, delta) => {
    stepScrollDamping(delta);
    if (!scrollState.warmupActive && !curtainDismissedRef.current) {
      curtainDismissedRef.current = true;
      document.getElementById('volt-warmup-curtain')?.classList.add('is-ready');
    }
  }, -2);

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
          toneMappingExposure: 1.12,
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
