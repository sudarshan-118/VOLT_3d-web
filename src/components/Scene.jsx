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

const isMobileDevice =
  typeof window !== 'undefined' &&
  (window.innerWidth <= 768 || /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent));

function ScrollDampingDriver() {
  const { gl, scene, camera, size } = useThree();
  const compiledRef = useRef(false);
  const curtainDismissedRef = useRef(false);
  const isPhone = isMobileDevice || size.width <= 768;

  useEffect(() => {
    window.__VOLT_DIAG = () => ({
      programs: gl.info?.programs?.length ?? 0,
      calls: gl.info?.render?.calls ?? 0,
      triangles: gl.info?.render?.triangles ?? 0,
      warmupFrames: scrollState.warmupFrames,
      warmupActive: scrollState.warmupActive,
    });

    const handleContextLost = (e) => {
      e.preventDefault();
      document.getElementById('volt-warmup-curtain')?.classList.add('is-ready');
    };
    gl.domElement.addEventListener('webglcontextlost', handleContextLost, false);

    // Guarantee warm-up curtain dismisses safely even on slow mobile GPUs
    const failsafeTimer = setTimeout(() => {
      scrollState.warmupActive = false;
      curtainDismissedRef.current = true;
      document.getElementById('volt-warmup-curtain')?.classList.add('is-ready');
    }, isPhone ? 900 : 2500);

    if (!compiledRef.current && !isPhone) {
      compiledRef.current = true;
      try {
        gl.compile(scene, camera);
      } catch {
        // Warmup frames below also rasterize all mounted meshes cleanly
      }
    }
    return () => {
      clearTimeout(failsafeTimer);
      gl.domElement.removeEventListener('webglcontextlost', handleContextLost);
      delete window.__VOLT_DIAG;
    };
  }, [gl, scene, camera, isPhone]);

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
        dpr={isMobileDevice ? [1, 1.5] : [1, 2]}
        camera={{
          position: [0.0, 1.35, 7.4],
          fov: 34,
          near: 0.1,
          far: 165,
        }}
        gl={{
          antialias: true,
          powerPreference: isMobileDevice ? 'default' : 'high-performance',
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
