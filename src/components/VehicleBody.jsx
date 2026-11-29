import React, { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { bandEnvelope, scrollState, smoothstep } from '../state/scrollState';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const lerp = (a, b, t) => a + (b - a) * t;

/**
 * Evaluates longitudinal body profile functions at a given Z coordinate.
 * +Z = front nose (+2.38), -Z = rear tail (-2.42)
 */
function sampleBodyProfile(z) {
  // Normalized length t: 0 at nose (+2.38) -> 1 at tail (-2.42)
  const t = clamp((2.38 - z) / 4.8, 0, 1);

  // Plan-view half-width: aerodynamic nose taper, front fender flare, waist pinch, muscular rear haunch
  const noseTaper = smoothstep(0.0, 0.19, t);
  const frontFlare = Math.exp(-Math.pow((t - 0.2) / 0.11, 2)) * 0.055;
  const waistPinch = Math.exp(-Math.pow((t - 0.5) / 0.16, 2)) * 0.048;
  const rearHaunch = Math.exp(-Math.pow((t - 0.77) / 0.13, 2)) * 0.085;
  const tailTaper = smoothstep(1.0, 0.82, t);

  const baseWidth = lerp(0.68, 0.935, noseTaper);
  const halfWidth =
    (baseWidth + frontFlare - waistPinch + rearHaunch) *
    lerp(0.86, 1.0, tailTaper);

  // Beltline / shoulder crest height
  const frontRise = smoothstep(0.0, 0.24, t);
  const rearKick = smoothstep(0.55, 0.82, t) * 0.105;
  const tailDrop = smoothstep(0.86, 1.0, t) * 0.025;
  const shoulderY =
    lerp(0.49, 0.825, frontRise) +
    Math.exp(-Math.pow((t - 0.21) / 0.1, 2)) * 0.025 -
    Math.exp(-Math.pow((t - 0.48) / 0.15, 2)) * 0.025 +
    rearKick -
    tailDrop;

  // Centerline deck height (hood -> recessed cockpit floor -> rear deck / ducktail)
  let centerY;
  if (t < 0.31) {
    // Sculpted low hood rising gracefully to windshield cowl
    const ht = smoothstep(0.0, 0.31, t);
    centerY = lerp(0.45, 0.765, Math.pow(ht, 0.85));
  } else if (t < 0.8) {
    // Tucked cockpit base inside canopy footprint
    const ct = smoothstep(0.31, 0.38, t) * (1 - smoothstep(0.73, 0.82, t));
    const baseDeck = lerp(0.765, 0.905, smoothstep(0.31, 0.82, t));
    centerY = lerp(baseDeck, 0.72, ct);
  } else {
    // Sleek fastback rear deck with subtle integrated aero ducktail at tail edge
    const rt = smoothstep(0.8, 1.0, t);
    centerY = lerp(0.905, 0.895, rt) + Math.pow(rt, 2.2) * 0.028;
  }

  // Rocker / underbody height: low flat sill rising at front chin and kicking up into rear diffuser
  const noseLift = smoothstep(0.14, 0.0, t) * 0.085;
  const diffuserLift = Math.pow(smoothstep(0.84, 1.0, t), 1.6) * 0.21;
  const rockerY = 0.135 + noseLift + diffuserLift;

  return { t, halfWidth, shoulderY, centerY, rockerY };
}

/**
 * Generates a continuous, smooth, watertight parametric lofted lower body shell
 * with sculpted wheel-arch recesses, fender flares, and plan-view nose/tail sweep.
 */
function createBodyShellGeometry() {
  const nz = 168;
  const nv = 64;
  const zFront = 2.38;
  const zRear = -2.42;

  const positions = [];
  const indices = [];

  const frontAxleZ = 1.44;
  const rearAxleZ = -1.44;
  const wheelY = 0.365;

  for (let i = 0; i <= nz; i++) {
    // Concentrate resolution slightly more toward nose and wheel arches
    const u = i / nz;
    const zBase = lerp(zFront, zRear, u);
    const prof = sampleBodyProfile(zBase);
    const { t, halfWidth, shoulderY, centerY, rockerY } = prof;

    // Nose leading-edge pinch at t=0, tail transom closure at t=1
    const nosePinch = smoothstep(0.0, 0.032, t);
    const tailPinch = smoothstep(1.0, 0.975, t);
    const midY = lerp(rockerY, shoulderY, 0.56);

    for (let j = 0; j <= nv; j++) {
      // s goes 0 -> 1 around cross section:
      // 0.00 = bottom-center, 0.12..0.34 = right flank (-X), 0.34..0.66 = top (-X to +X), 0.66..0.88 = left flank (+X), 0.88..1.00 = bottom-center
      const s = j / nv;
      let x = 0;
      let y = 0;

      // Mirror symmetry around s = 0.5 (top center)
      const sideSign = s < 0.5 ? -1 : 1;
      const m = s < 0.5 ? 0.5 - s : s - 0.5; // 0 (top center) -> 0.5 (bottom center)

      if (m <= 0.16) {
        // Top deck (centerline out to shoulder crest)
        const k = m / 0.16; // 0 -> 1
        x = sideSign * halfWidth * 0.84 * k;

        // Subtle hood crease / fender crown sculpting
        const hoodZone = smoothstep(0.32, 0.04, t);
        const fenderCrown = Math.sin(k * Math.PI) * 0.022 * hoodZone;
        const cockpitCut = smoothstep(0.31, 0.38, t) * (1 - smoothstep(0.73, 0.82, t));
        const deckBlend = smoothstep(0.15, 0.85, k);
        y = lerp(centerY, shoulderY, deckBlend) + fenderCrown - cockpitCut * (1 - k) * 0.02;
      } else if (m <= 0.25) {
        // Rounded upper shoulder / beltline bevel
        const k = (m - 0.16) / 0.09;
        const angle = (k * Math.PI) / 2;
        x = sideSign * halfWidth * lerp(0.84, 1.0, Math.sin(angle));
        y = lerp(shoulderY, shoulderY - 0.115, 1 - Math.cos(angle));
      } else if (m <= 0.41) {
        // Sculpted body flank with subtle negative door undercut
        const k = (m - 0.25) / 0.16;
        const undercut = Math.pow(k, 1.35) * 0.115;
        const flankCrease = Math.sin(k * Math.PI) * 0.018;
        x = sideSign * halfWidth * (1.0 - undercut + flankCrease);
        y = lerp(shoulderY - 0.115, rockerY + 0.038, k);
      } else if (m <= 0.45) {
        // Lower rocker sill tuck
        const k = (m - 0.41) / 0.04;
        x = sideSign * halfWidth * lerp(0.885, 0.76, k);
        y = lerp(rockerY + 0.038, rockerY, Math.sin((k * Math.PI) / 2));
      } else {
        // Flat underbody return to centerline
        const k = (m - 0.45) / 0.05;
        x = sideSign * halfWidth * lerp(0.76, 0.0, k);
        y = rockerY;
      }

      // Plan-view nose and tail sweep (center projects gracefully ahead of corners)
      const normX = clamp(Math.abs(x) / Math.max(halfWidth, 0.01), 0, 1);
      const frontSweep = (1 - normX * normX) * 0.17 * smoothstep(0.28, 0.0, t);
      const rearSweep = -(1 - normX * normX) * 0.09 * smoothstep(0.76, 1.0, t);
      let z = zBase + frontSweep + rearSweep;

      // Apply nose leading-edge and rear transom smooth closure
      y = lerp(midY + 0.02 * (1 - normX), y, nosePinch);
      if (t > 0.975) {
        y = lerp(lerp(rockerY + 0.08, shoulderY - 0.05, 0.5), y, tailPinch);
        x *= lerp(0.92, 1.0, tailPinch);
        z = lerp(zRear + 0.05, z, tailPinch);
      }

      // Carve crisp semicircular wheel arch wells at front and rear axles
      const absX = Math.abs(x);
      if (absX > 0.62 && y < 0.78 && m > 0.15 && m < 0.46) {
        const dFront = Math.hypot(z - frontAxleZ, y - wheelY);
        const dRear = Math.hypot(z - rearAxleZ, y - wheelY);

        const archRFront = 0.412;
        const archRRear = 0.422;

        // Smoothly recess wheel well inward cleanly inside carbon arch trim
        if (dFront < archRFront - 0.002) {
          const inset = smoothstep(archRFront - 0.002, archRFront - 0.055, dFront);
          x = sideSign * lerp(absX, 0.61, inset);
        }
        if (dRear < archRRear - 0.002) {
          const inset = smoothstep(archRRear - 0.002, archRRear - 0.055, dRear);
          x = sideSign * lerp(absX, 0.61, inset);
        }
      }

      positions.push(x, y, z);
    }
  }

  const row = nv + 1;
  for (let i = 0; i < nz; i++) {
    for (let j = 0; j < nv; j++) {
      const a = i * row + j;
      const b = (i + 1) * row + j;
      const c = (i + 1) * row + (j + 1);
      const d = i * row + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted teardrop panoramic dark glass canopy flush with beltline.
 */
function createCanopyGeometry() {
  const nz = 72;
  const nv = 36;
  const zStart = 0.98;
  const zEnd = -2.14;

  const positions = [];
  const indices = [];

  for (let i = 0; i <= nz; i++) {
    const t = i / nz; // 0 = windshield base, 1 = fastback rear glass tip
    const zBase = lerp(zStart, zEnd, t);

    // Roofline silhouette: steep raked windshield -> low coupe apex -> long fastback slope
    let roofY;
    if (t < 0.28) {
      const wt = t / 0.28;
      roofY = lerp(0.755, 1.258, Math.sin((wt * Math.PI) / 2));
    } else {
      const ft = (t - 0.28) / 0.72;
      roofY =
        lerp(1.258, 0.895, Math.pow(ft, 1.55)) +
        Math.sin(ft * Math.PI) * 0.045;
    }

    // Beltline base tucked slightly inside metallic body
    const beltY = lerp(0.745, 0.885, smoothstep(0.0, 1.0, t));

    // Half-widths at beltline and roof crown (tumblehome)
    const beltHalfW =
      lerp(0.74, 0.815, smoothstep(0.0, 0.22, t)) *
      lerp(1.0, 0.74, Math.pow(smoothstep(0.55, 1.0, t), 1.4));
    const roofHalfW = beltHalfW * lerp(0.84, 0.72, Math.sin(t * Math.PI));

    for (let j = 0; j <= nv; j++) {
      // s goes 0 (-belt) -> 0.5 (roof center) -> 1 (+belt)
      const s = j / nv;
      const u = (s - 0.5) * 2; // -1 -> +1
      const absU = Math.abs(u);
      const sign = u < 0 ? -1 : 1;

      // Cross-section curve: curved side glass smoothly rolling into crowned glass roof
      const x = sign * lerp(0, beltHalfW, Math.pow(absU, 0.82)) *
        lerp(1.0, roofHalfW / beltHalfW, Math.pow(1 - absU, 1.2) * 0.25);

      const archY = lerp(roofY, beltY, Math.pow(absU, 2.15));
      const glassCrown = (1 - absU * absU) * 0.022 * Math.sin(t * Math.PI);
      const y = archY + glassCrown;

      // Plan-view windshield & rear glass curvature
      const centerCurve =
        (1 - absU * absU) *
        (smoothstep(0.32, 0.0, t) * 0.14 - smoothstep(0.72, 1.0, t) * 0.1);
      const z = zBase + centerCurve;

      positions.push(x, y, z);
    }
  }

  const row = nv + 1;
  for (let i = 0; i < nz; i++) {
    for (let j = 0; j < nv; j++) {
      const a = i * row + j;
      const b = (i + 1) * row + j;
      const c = (i + 1) * row + (j + 1);
      const d = i * row + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a smooth swept cantrail / A-to-C pillar metallic arch rail.
 */
function createCantrailGeometry(side) {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(side * 0.77, 0.76, 0.94),
    new THREE.Vector3(side * 0.67, 1.15, 0.34),
    new THREE.Vector3(side * 0.61, 1.268, -0.18),
    new THREE.Vector3(side * 0.62, 1.22, -0.82),
    new THREE.Vector3(side * 0.68, 1.05, -1.52),
    new THREE.Vector3(side * 0.73, 0.905, -2.06),
  ]);

  const shape = new THREE.Shape();
  shape.moveTo(-0.022, -0.016);
  shape.quadraticCurveTo(0, 0.026, 0.024, -0.012);
  shape.quadraticCurveTo(0, -0.028, -0.022, -0.016);

  const geo = new THREE.ExtrudeGeometry(shape, {
    steps: 64,
    bevelEnabled: false,
    extrudePath: curve,
  });
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates wheel arch eyebrow trim ring and dark inner wheel-well liner.
 */
function createWheelArchTrim(radius) {
  const shape = new THREE.Shape();
  const rIn = radius - 0.026;
  const rOut = radius + 0.046;
  const a0 = -0.36;
  const a1 = Math.PI + 0.36;

  shape.absarc(0, 0, rOut, a0, a1, false);
  shape.absarc(0, 0, rIn, a1, a0, true);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.072,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.005,
    bevelSegments: 2,
    curveSegments: 48,
  });
  geo.rotateY(Math.PI / 2);
  geo.translate(-0.036, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Sculpted monolithic sport bucket seat shell.
 */
function createSeatGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.14, 0.0);
  shape.lineTo(0.20, 0.01);
  shape.quadraticCurveTo(0.24, 0.05, 0.16, 0.08);
  shape.lineTo(-0.02, 0.07);
  shape.quadraticCurveTo(-0.09, 0.16, -0.14, 0.36);
  shape.quadraticCurveTo(-0.17, 0.48, -0.22, 0.50);
  shape.quadraticCurveTo(-0.27, 0.48, -0.25, 0.34);
  shape.quadraticCurveTo(-0.20, 0.14, -0.14, 0.0);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.028,
    bevelSize: 0.024,
    bevelSegments: 3,
    curveSegments: 16,
  });
  geo.rotateY(-Math.PI / 2);
  geo.translate(0.14, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Curved minimalist wrap-around cockpit wing dash.
 */
function createDashGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.62, -0.06);
  shape.quadraticCurveTo(0, 0.08, 0.62, -0.06);
  shape.lineTo(0.58, -0.20);
  shape.quadraticCurveTo(0, -0.08, -0.58, -0.20);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.075,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.018,
    bevelSegments: 3,
    curveSegments: 24,
  });
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates aerodynamic front chin splitter matched to nose sweep.
 */
function createFrontSplitterGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.69, 2.28);
  shape.quadraticCurveTo(-0.38, 2.48, 0, 2.525);
  shape.quadraticCurveTo(0.38, 2.48, 0.69, 2.28);
  shape.lineTo(0.81, 1.88);
  shape.lineTo(-0.81, 1.88);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.024,
    bevelEnabled: true,
    bevelThickness: 0.007,
    bevelSize: 0.007,
    bevelSegments: 2,
    curveSegments: 32,
  });
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates sculpted side rocker aero skirt blade (extends along -Z from +0.94 to -0.94).
 */
function createSideSkirtGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(1.88, 0);
  shape.lineTo(1.88, 0.03);
  shape.lineTo(1.82, 0.095); // Subtle rear aero winglet right ahead of rear wheel
  shape.lineTo(1.66, 0.032);
  shape.lineTo(0.06, 0.032);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.075,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  geo.rotateY(Math.PI / 2);
  geo.translate(-0.0375, 0, 0);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Evaluates a point flush on the sculpted front nose/fender surface.
 */
function sampleNoseSurfacePoint(side, zBase, normX, yOffset = 0, zOffset = 0.008) {
  const { t, halfWidth, shoulderY, centerY } = sampleBodyProfile(zBase);
  const x = side * halfWidth * 0.84 * normX;
  const hoodZone = smoothstep(0.32, 0.04, t);
  const fenderCrown = Math.sin(normX * Math.PI) * 0.022 * hoodZone;
  const deckBlend = smoothstep(0.15, 0.85, normX);
  const y = lerp(centerY, shoulderY, deckBlend) + fenderCrown + yOffset;

  const actualNormX = clamp(Math.abs(x) / Math.max(halfWidth, 0.01), 0, 1);
  const frontSweep = (1 - actualNormX * actualNormX) * 0.17 * smoothstep(0.28, 0.0, t);
  const z = zBase + frontSweep + zOffset;
  return new THREE.Vector3(x, y, z);
}

/**
 * Creates front/rear curved LED light blade tube geometries flush with body skin.
 */
function createLightingGeometries() {
  // Left & Right front razor DRL blades hugging the exact nose/fender contour
  const makeFrontBlade = (s) =>
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        sampleNoseSurfacePoint(s, 2.34, 0.25, -0.012, 0.014),
        sampleNoseSurfacePoint(s, 2.30, 0.54, -0.006, 0.012),
        sampleNoseSurfacePoint(s, 2.22, 0.84, 0.002, 0.008),
        sampleNoseSurfacePoint(s, 2.08, 1.0, 0.006, 0.005),
      ]),
      32,
      0.0075,
      10,
      false
    );

  // Lower subtle front cyan matrix accent strip
  const makeFrontLowerBlade = (s) =>
    new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3([
        sampleNoseSurfacePoint(s, 2.31, 0.56, -0.055, 0.015),
        sampleNoseSurfacePoint(s, 2.24, 0.82, -0.048, 0.012),
        sampleNoseSurfacePoint(s, 2.15, 0.98, -0.04, 0.008),
      ]),
      24,
      0.005,
      8,
      false
    );

  // Continuous rear full-width OLED light bar sitting flush along curved Kamm tail
  const rearBar = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.74, 0.785, -2.365),
      new THREE.Vector3(-0.46, 0.795, -2.445),
      new THREE.Vector3(0, 0.80, -2.482),
      new THREE.Vector3(0.46, 0.795, -2.445),
      new THREE.Vector3(0.74, 0.785, -2.365),
    ]),
    52,
    0.012,
    10,
    false
  );

  // Recessed rear dark smoked taillight channel behind the OLED blade
  const rearChannel = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.76, 0.785, -2.35),
      new THREE.Vector3(-0.46, 0.795, -2.428),
      new THREE.Vector3(0, 0.80, -2.466),
      new THREE.Vector3(0.46, 0.795, -2.428),
      new THREE.Vector3(0.76, 0.785, -2.35),
    ]),
    44,
    0.026,
    10,
    false
  );

  // Front fascia dark intake grill curve tucked cleanly inside nose corners
  const frontIntake = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.54, 0.305, 2.26),
      new THREE.Vector3(-0.30, 0.3, 2.365),
      new THREE.Vector3(0, 0.295, 2.405),
      new THREE.Vector3(0.30, 0.3, 2.365),
      new THREE.Vector3(0.54, 0.305, 2.26),
    ]),
    36,
    0.036,
    10,
    false
  );

  return {
    frontBladeL: makeFrontBlade(1),
    frontBladeR: makeFrontBlade(-1),
    frontLowerL: makeFrontLowerBlade(1),
    frontLowerR: makeFrontLowerBlade(-1),
    rearBar,
    rearChannel,
    frontIntake,
  };
}

export default function VehicleBody() {
  const beamLightRef = useRef();
  const beamConeMatRef = useRef();
  const cabinLightRef = useRef();
  const rearLightRef = useRef();
  const headTargetObj = useMemo(() => {
    const obj = new THREE.Object3D();
    obj.position.set(0, 0.0, 16.0);
    return obj;
  }, []);

  const geo = useMemo(() => {
    return {
      bodyShell: createBodyShellGeometry(),
      canopy: createCanopyGeometry(),
      cantrailL: createCantrailGeometry(1),
      cantrailR: createCantrailGeometry(-1),
      archTrimFront: createWheelArchTrim(0.414),
      archTrimRear: createWheelArchTrim(0.424),
      splitter: createFrontSplitterGeometry(),
      skirtL: createSideSkirtGeometry(1),
      skirtR: createSideSkirtGeometry(-1),
      seat: createSeatGeometry(),
      dash: createDashGeometry(),
      lights: createLightingGeometries(),
    };
  }, []);

  const materials = useMemo(() => {
    // Rich deep gunmetal / graphite metallic automotive finish (avoids pure black crush)
    const paint = new THREE.MeshPhysicalMaterial({
      color: '#384454',
      metalness: 0.84,
      roughness: 0.24,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      reflectivity: 1.0,
      envMapIntensity: 1.55,
    });

    // Smoked dark slate glass with clear reflections & subtle cabin visibility
    const glass = new THREE.MeshPhysicalMaterial({
      color: '#111a28',
      metalness: 0.14,
      roughness: 0.065,
      clearcoat: 0.8,
      clearcoatRoughness: 0.08,
      transmission: 0.25,
      transparent: true,
      opacity: 0.84,
      ior: 1.5,
      reflectivity: 0.86,
      envMapIntensity: 1.08,
    });

    // Graphite forged carbon aero trim (splitter, skirts, diffuser, arch lips)
    const carbon = new THREE.MeshPhysicalMaterial({
      color: '#1b222c',
      metalness: 0.56,
      roughness: 0.34,
      clearcoat: 0.65,
      clearcoatRoughness: 0.18,
    });

    // Dark matte charcoal wheel-well liner
    const matteBlack = new THREE.MeshStandardMaterial({
      color: '#0a0d12',
      roughness: 0.9,
      metalness: 0.06,
      side: THREE.DoubleSide,
    });

    const chromeReflector = new THREE.MeshStandardMaterial({
      color: '#b8c3d4',
      metalness: 0.96,
      roughness: 0.12,
    });

    // Dark charcoal cabin seats & cockpit trim (discoverable through glass)
    const interiorSeat = new THREE.MeshStandardMaterial({
      color: '#1d2430',
      roughness: 0.82,
      metalness: 0.08,
    });

    const interiorDash = new THREE.MeshStandardMaterial({
      color: '#252e3d',
      roughness: 0.62,
      metalness: 0.28,
    });

    // Warm-neutral white headlights with controlled emission
    const headlight = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      emissive: '#f5efe6',
      emissiveIntensity: 0,
      roughness: 0.1,
      toneMapped: false,
    });

    // Sequential 4-cell Matrix LED materials for progressive optical ignition
    const matrixCells = [0, 1, 2, 3].map(
      () =>
        new THREE.MeshStandardMaterial({
          color: '#ffffff',
          emissive: '#faf4eb',
          emissiveIntensity: 0,
          roughness: 0.08,
          toneMapped: false,
        })
    );

    const accentLight = new THREE.MeshStandardMaterial({
      color: '#9ad4ff',
      emissive: '#4cb5ff',
      emissiveIntensity: 0,
      roughness: 0.1,
      toneMapped: false,
    });

    const taillight = new THREE.MeshStandardMaterial({
      color: '#ff334b',
      emissive: '#ff1532',
      emissiveIntensity: 0,
      roughness: 0.12,
      toneMapped: false,
    });

    // 7 center-outward ruby OLED segment rings (14 fins) for animated signature wake
    const tailRings = [0, 1, 2, 3, 4, 5, 6].map(
      () =>
        new THREE.MeshStandardMaterial({
          color: '#ff334b',
          emissive: '#ff1532',
          emissiveIntensity: 0,
          roughness: 0.12,
          toneMapped: false,
        })
    );

    return {
      paint,
      glass,
      carbon,
      matteBlack,
      chromeReflector,
      interiorSeat,
      interiorDash,
      headlight,
      matrixCells,
      accentLight,
      taillight,
      tailRings,
    };
  }, []);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const p = scrollState.progress;
    const finaleDim = 1 - scrollState.finaleSilence;

    const headFeatureBoost = Math.max(
      bandEnvelope(p, 0.450, 0.486, 0.496, 0.506),
      bandEnvelope(p, 0.752, 0.768, 0.780, 0.790) * 0.65
    );
    const cabinFeature = scrollState.cabinReveal;
    const tailFeatureBoost = Math.max(
      bandEnvelope(p, 0.634, 0.672, 0.680, 0.690),
      bandEnvelope(p, 0.850, 0.862, 0.870, 0.880) * 0.65
    );
    const nightHead = scrollState.cityReveal;

    const targetDrl =
      (scrollState.headlightIgnition * 3.5 + nightHead * 1.1 + headFeatureBoost * 2.2) * finaleDim;
    materials.headlight.emissiveIntensity = THREE.MathUtils.damp(
      materials.headlight.emissiveIntensity,
      targetDrl,
      6.0,
      dt
    );

    materials.accentLight.emissiveIntensity = THREE.MathUtils.damp(
      materials.accentLight.emissiveIntensity,
      Math.max(scrollState.headlightIgnition * 1.8, cabinFeature * 2.2) * finaleDim,
      6.0,
      dt
    );

    // Individual Matrix LED projector sequence (cells 0 -> 3)
    const mProg = scrollState.matrixProgress;
    const matrixPeak = (1.6 + nightHead * 2.4 + headFeatureBoost * 3.8) * finaleDim;
    materials.matrixCells.forEach((mat, idx) => {
      const cellReveal = smoothstep(idx * 0.21, idx * 0.21 + 0.26, mProg);
      mat.emissiveIntensity = THREE.MathUtils.damp(
        mat.emissiveIntensity,
        matrixPeak * cellReveal,
        7.0,
        dt
      );
    });

    // Full-width ruby tailbar + 7 center-outward OLED fin segments
    const targetTail =
      (scrollState.taillightIgnition * 2.9 + nightHead * 0.8 + tailFeatureBoost * 3.4) * finaleDim;
    materials.taillight.emissiveIntensity = THREE.MathUtils.damp(
      materials.taillight.emissiveIntensity,
      targetTail * smoothstep(0.45, 0.95, scrollState.tailSegmentProgress),
      6.0,
      dt
    );

    const tProg = scrollState.tailSegmentProgress;
    const finPeak = (2.8 + nightHead * 0.8 + tailFeatureBoost * 4.2) * finaleDim;
    materials.tailRings.forEach((mat, rIdx) => {
      const finReveal = smoothstep(rIdx * 0.11, rIdx * 0.11 + 0.22, tProg);
      mat.emissiveIntensity = THREE.MathUtils.damp(
        mat.emissiveIntensity,
        finPeak * finReveal,
        8.0,
        dt
      );
    });

    const beamSectionSeq = headFeatureBoost * smoothstep(0.468, 0.492, p);
    const beamDrive = Math.max(nightHead, beamSectionSeq * 0.8) * finaleDim;

    if (beamLightRef.current) {
      beamLightRef.current.intensity = THREE.MathUtils.damp(
        beamLightRef.current.intensity,
        beamDrive * 52 + headFeatureBoost * 34 * finaleDim,
        5.5,
        dt
      );
    }

    if (beamConeMatRef.current) {
      beamConeMatRef.current.uniforms.uOpacity.value = THREE.MathUtils.damp(
        beamConeMatRef.current.uniforms.uOpacity.value,
        (beamDrive * 0.068 + beamSectionSeq * 0.055) * finaleDim,
        5.5,
        dt
      );
    }

    if (cabinLightRef.current) {
      cabinLightRef.current.intensity = THREE.MathUtils.damp(
        cabinLightRef.current.intensity,
        (0.42 * scrollState.vehicleEnvIntensity + cabinFeature * 2.8) * finaleDim,
        5.5,
        dt
      );
    }

    if (rearLightRef.current) {
      rearLightRef.current.intensity = THREE.MathUtils.damp(
        rearLightRef.current.intensity,
        (0.45 * scrollState.taillightIgnition + nightHead * 2.2 + tailFeatureBoost * 5.0) * finaleDim,
        5.5,
        dt
      );
    }
  });

  const matrixIndices = [0, 1, 2, 3];
  const rearFinOffsets = [-0.66, -0.56, -0.46, -0.36, -0.26, -0.16, -0.06, 0.06, 0.16, 0.26, 0.36, 0.46, 0.56, 0.66];

  const wheelLiners = [
    { pos: [0.78, 0.365, 1.44], r: 0.405 },
    { pos: [-0.78, 0.365, 1.44], r: 0.405 },
    { pos: [0.79, 0.365, -1.44], r: 0.415 },
    { pos: [-0.79, 0.365, -1.44], r: 0.415 },
  ];

  const archTrims = [
    { pos: [0.958, 0.365, 1.44], geo: geo.archTrimFront },
    { pos: [-0.958, 0.365, 1.44], geo: geo.archTrimFront },
    { pos: [0.974, 0.365, -1.44], geo: geo.archTrimRear },
    { pos: [-0.974, 0.365, -1.44], geo: geo.archTrimRear },
  ];

  const diffuserFins = [-0.52, -0.26, 0, 0.26, 0.52];

  return (
    <group name="vehicle-body">
      {/* Main sculpted metallic body shell */}
      <mesh
        geometry={geo.bodyShell}
        material={materials.paint}
        castShadow
        receiveShadow
      />

      {/* Flush dark smoked panoramic glass canopy */}
      <mesh geometry={geo.canopy} material={materials.glass} castShadow />

      {/* Metallic A-to-C pillar side roof arches */}
      <mesh geometry={geo.cantrailL} material={materials.paint} castShadow />
      <mesh geometry={geo.cantrailR} material={materials.paint} castShadow />

      {/* Inner cabin sculpture (tucked cleanly inside smoked canopy) */}
      <group position={[0, 0.67, -0.22]} scale={[0.88, 0.86, 0.88]}>
        {[-0.29, 0.29].map((sx, idx) => (
          <mesh
            key={idx}
            position={[sx, -0.02, -0.04]}
            geometry={geo.seat}
            material={materials.interiorSeat}
          />
        ))}
        {/* Minimalist sculpted wrap-around cockpit wing dash */}
        <mesh position={[0, 0.14, 0.62]} material={materials.interiorDash} geometry={geo.dash} />
        {/* Sleek sculpted center console spine */}
        <mesh position={[0, 0.0, 0.14]} rotation={[0.08, 0, 0]} material={materials.interiorDash}>
          <boxGeometry args={[0.12, 0.10, 0.88]} />
        </mesh>
        {/* Minimalist driver steering yoke */}
        <mesh position={[0.29, 0.15, 0.42]} rotation={[0.35, 0, 0]} material={materials.carbon}>
          <torusGeometry args={[0.09, 0.012, 10, 24, Math.PI * 1.4]} />
        </mesh>
        {/* Subtle instrument horizon strip + cabin illumination for Feature 04 */}
        <mesh position={[0.28, 0.18, 0.56]} material={materials.accentLight}>
          <boxGeometry args={[0.36, 0.008, 0.014]} />
        </mesh>
        <pointLight
          ref={cabinLightRef}
          position={[0.1, 0.28, 0.25]}
          intensity={0.15}
          distance={1.8}
          decay={2}
          color="#9ad4ff"
        />
      </group>

      {/* Wheel-well dark inner liners & precision carbon arch eyebrows */}
      {wheelLiners.map(({ pos, r }, idx) => (
        <mesh
          key={`liner-${idx}`}
          position={pos}
          rotation={[0, 0, Math.PI / 2]}
          material={materials.matteBlack}
        >
          <cylinderGeometry args={[r, r, 0.34, 32, 1, true, 0, Math.PI]} />
        </mesh>
      ))}
      {archTrims.map(({ pos, geo: trimGeo }, idx) => (
        <mesh
          key={`trim-${idx}`}
          position={pos}
          geometry={trimGeo}
          material={materials.carbon}
          castShadow
        />
      ))}

      {/* Front aerodynamic carbon splitter, lower chin valance & intake shroud */}
      <mesh
        geometry={geo.splitter}
        material={materials.carbon}
        position={[0, 0.162, 0]}
        castShadow
      />
      <mesh position={[0, 0.205, 1.84]} scale={[1.02, 1.0, 0.92]} material={materials.matteBlack}>
        <cylinderGeometry args={[0.64, 0.70, 0.11, 28, 1, false, -Math.PI / 2, Math.PI]} />
      </mesh>
      <mesh geometry={geo.lights.frontIntake} material={materials.matteBlack} />

      {/* Side rocker carbon aero blades (cleanly between front and rear wheel arches) */}
      <mesh
        geometry={geo.skirtL}
        material={materials.carbon}
        position={[0.875, 0.125, 0.94]}
        castShadow
      />
      <mesh
        geometry={geo.skirtR}
        material={materials.carbon}
        position={[-0.875, 0.125, 0.94]}
        castShadow
      />

      {/* Rear aerodynamic diffuser apron + sleek tucked vertical strakes */}
      <mesh position={[0, 0.255, -2.25]} rotation={[0.16, 0, 0]} material={materials.carbon}>
        <boxGeometry args={[1.28, 0.085, 0.18]} />
      </mesh>
      {diffuserFins.map((fx, idx) => (
        <mesh
          key={`fin-${idx}`}
          position={[fx, 0.235, -2.27]}
          rotation={[0.14, 0, 0]}
          material={materials.carbon}
        >
          <boxGeometry args={[0.014, 0.082, 0.18]} />
        </mesh>
      ))}

      {/* Sculpted digital aero side mirrors */}
      {[1, -1].map((side) => (
        <group
          key={`mirror-${side}`}
          position={[side * 0.855, 0.86, 0.56]}
          rotation={[0, side * -0.18, side * 0.08]}
        >
          {/* Thin aero stalk */}
          <mesh position={[side * 0.045, 0, 0]} rotation={[0, 0, side * -0.35]} material={materials.carbon}>
            <boxGeometry args={[0.11, 0.018, 0.042]} />
          </mesh>
          {/* Streamlined camera pod */}
          <mesh position={[side * 0.105, 0.015, -0.02]} scale={[1.25, 0.55, 1.8]} material={materials.paint} castShadow>
            <sphereGeometry args={[0.042, 18, 14]} />
          </mesh>
        </group>
      ))}

      {/* Flush brushed-gunmetal door handle accent */}
      {[1, -1].map((side) => (
        <mesh
          key={`handle-${side}`}
          position={[side * 0.905, 0.745, 0.08]}
          material={materials.chromeReflector}
        >
          <boxGeometry args={[0.008, 0.014, 0.16]} />
        </mesh>
      ))}

      {/* Front Headlight DRL Blades & Detailed Matrix LED Projector Assemblies */}
      <mesh geometry={geo.lights.frontBladeL} material={materials.headlight} />
      <mesh geometry={geo.lights.frontBladeR} material={materials.headlight} />
      <mesh geometry={geo.lights.frontLowerL} material={materials.accentLight} />
      <mesh geometry={geo.lights.frontLowerR} material={materials.accentLight} />

      {/* Individual Matrix Micro-LED Projectors recessed cleanly in fender curve */}
      {[1, -1].map((side) => (
        <group key={`matrix-${side}`}>
          {matrixIndices.map((idx) => {
            const norm = 0.40 + idx * 0.145;
            const zBase = 2.31 - idx * 0.045;
            const x = side * 0.64 * norm;
            const z = zBase + (1 - norm * norm) * 0.155;
            const y = 0.448 + idx * 0.012;
            return (
              <group key={idx} position={[x, y, z]} rotation={[0, side * 0.22, 0]}>
                <mesh material={materials.chromeReflector}>
                  <boxGeometry args={[0.032, 0.018, 0.024]} />
                </mesh>
                <mesh position={[0, 0, 0.012]} material={materials.matrixCells[idx]}>
                  <boxGeometry args={[0.022, 0.011, 0.008]} />
                </mesh>
              </group>
            );
          })}
        </group>
      ))}

      {/* Center subtle nose luminous blade accent */}
      <mesh position={[0, 0.445, 2.518]} material={materials.accentLight}>
        <boxGeometry args={[0.18, 0.007, 0.014]} />
      </mesh>

      {/* Subtle ambient nose floor glow + Night Drive forward headlight road beam */}
      <pointLight
        position={[0, 0.38, 2.75]}
        intensity={1.9}
        distance={5.2}
        decay={2}
        color="#cbe4ff"
      />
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
        color="#f6f1e9"
      />

      {/* Feathered ground-projected headlight beam wash on wet asphalt (no hard cone edge) */}
      <mesh position={[0, 0.009, 9.5]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[6.4, 14.5]} />
        <shaderMaterial
          ref={beamConeMatRef}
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
              // Dual headlight fan forward along +Y of plane (vUv.y 0 near nose -> 1 ahead)
              float fwd = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.25, vUv.y);
              float spread = 0.18 + vUv.y * 0.36;
              float xL = exp(-pow((vUv.x - 0.38) / spread, 2.0) * 3.2);
              float xR = exp(-pow((vUv.x - 0.62) / spread, 2.0) * 3.2);
              float beam = (xL + xR) * fwd;
              gl_FragColor = vec4(0.95, 0.92, 0.88, beam * uOpacity * 3.2);
            }
          `}
        />
      </mesh>

      {/* Rear Full-Width OLED Light Bar, Smoked Channel & Segmented OLED Fins */}
      <mesh geometry={geo.lights.rearChannel} material={materials.matteBlack} />
      <mesh geometry={geo.lights.rearBar} material={materials.taillight} />

      {rearFinOffsets.map((xPos, i) => {
        const curveZ = -2.475 + Math.pow(Math.abs(xPos) / 0.74, 2) * 0.085;
        const ringIdx = Math.min(6, Math.max(0, Math.round((Math.abs(xPos) - 0.06) / 0.1)));
        return (
          <mesh
            key={`rear-seg-${i}`}
            position={[xPos, 0.768, curveZ]}
            material={materials.tailRings[ringIdx]}
          >
            <boxGeometry args={[0.012, 0.034, 0.014]} />
          </mesh>
        );
      })}

      {/* Rear crimson wet-asphalt reflection bounce light */}
      <pointLight
        ref={rearLightRef}
        position={[0, 0.68, -2.75]}
        intensity={0.4}
        distance={6.0}
        decay={1.8}
        color="#ff1a35"
      />
    </group>
  );
}
