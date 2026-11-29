import { useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { STAGES, scrollState } from '../state/scrollState';

/**
 * Projects the active stage's 3D focal coordinate into normalized viewport px
 * on every frame so Layer 3 UI callout lines dynamically attach to the car
 * without triggering React re-renders.
 */
export default function CalloutAnchors() {
  const { camera, size } = useThree();
  const vecRef = useRef(new THREE.Vector3());
  const stageAnchors = useMemo(
    () => STAGES.map((s) => new THREE.Vector3(...(s.anchor3D || [0, 0.6, 0]))),
    []
  );

  useFrame(() => {
    const idx = THREE.MathUtils.clamp(scrollState.stage - 1, 0, stageAnchors.length - 1);
    const targetAnchor = stageAnchors[idx];
    vecRef.current.copy(targetAnchor);
    vecRef.current.project(camera);

    const onScreen = vecRef.current.z > -1 && vecRef.current.z < 1;
    scrollState.calloutScreenX = (vecRef.current.x * 0.5 + 0.5) * size.width;
    scrollState.calloutScreenY = (-vecRef.current.y * 0.5 + 0.5) * size.height;
    scrollState.calloutActive = onScreen && scrollState.stage >= 4 && scrollState.stage <= 13;
  });

  return null;
}
