import React, { useEffect, useRef } from 'react';
import {
  bandEnvelope,
  clamp01,
  evaluateSectionWindow,
  scrollState,
  scrollToProgress,
  smoothstep,
} from '../state/scrollState';

function applyLayerStyle(el, opacity, yOffset = 0, scale = 1, blurPx = 0, interactive = false) {
  if (!el) return;
  const visible = opacity > 0.008;
  el.style.opacity = opacity.toFixed(3);
  el.style.transform = `translate3d(0, ${yOffset.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
  el.style.filter = blurPx > 0.08 ? `blur(${blurPx.toFixed(2)}px)` : 'none';
  el.style.visibility = visible ? 'visible' : 'hidden';
  el.style.pointerEvents = interactive && opacity > 0.55 ? 'auto' : 'none';
}

const BIRTH_CUES = [
  { start: 0.095, end: 0.118, index: '01', label: 'FRONT LIGHT SIGNATURE' },
  { start: 0.118, end: 0.138, index: '02', label: 'AERODYNAMIC HOOD' },
  { start: 0.138, end: 0.156, index: '03', label: 'PANORAMIC GLASS & ROOFLINE' },
  { start: 0.156, end: 0.172, index: '04', label: 'FORGED TURBINE WHEEL' },
  { start: 0.172, end: 0.194, index: '05', label: 'SHOULDER & REAR QUARTER' },
  { start: 0.068, end: 0.086, index: '01', label: 'REFLECTION SWEEP' },
  { start: 0.086, end: 0.102, index: '02', label: 'FRONT LIGHT SIGNATURE' },
  { start: 0.102, end: 0.122, index: '03', label: 'SILHOUETTE & RIM' },
  { start: 0.122, end: 0.144, index: '04', label: 'SCULPTED METALLIC BODY' },
  { start: 0.144, end: 0.164, index: '05', label: 'PANORAMIC GLASS CANOPY' },
  { start: 0.164, end: 0.194, index: '06', label: 'TURBINE WHEELS & TAILBAR' },
];

const INFO_SECTIONS = [
  {
    id: 'design',
    num: '01',
    label: 'DESIGN',
    start: 0.252,
    end: 0.314,
    lines: ['FORM,', 'UNDER TENSION.'],
    copy: 'Every surface is shaped around airflow, visibility and presence.',
    specs: ['SCULPTED AERO SHELL', 'FLUSH GLAZING'],
  },
  {
    id: 'aero',
    num: '02',
    label: 'AERODYNAMICS',
    start: 0.314,
    end: 0.376,
    lines: ['BUILT TO', 'MOVE THROUGH AIR.'],
    copy: 'Sculpted front intakes and a continuous fastback plane channel pressure cleanly from nose to rear diffuser.',
    specs: ['LOW DRAG', 'ACTIVE AIR MANAGEMENT', 'AIRFLOW OPTIMIZED'],
  },
  {
    id: 'performance',
    num: '03',
    label: 'PERFORMANCE',
    start: 0.376,
    end: 0.438,
    lines: ['INSTANT', 'RESPONSE.'],
    copy: 'Instant torque is delivered through independently controlled front and rear drive units, allowing VOLT to adjust traction before the driver feels the correction.',
    metric: { type: 'accel' },
    specs: ['DUAL-MOTOR', 'INSTANT TORQUE'],
  },
  {
    id: 'light',
    num: '04',
    label: 'LIGHT',
    start: 0.438,
    end: 0.502,
    lines: ["SEE WHAT'S", 'NEXT.'],
    copy: 'Individual matrix optical elements ignite sequentially to shape forward illumination with razor-sharp precision.',
    specs: ['MATRIX LED PROJECTORS', 'ADAPTIVE OPTICS'],
  },
  {
    id: 'cabin',
    num: '05',
    label: 'THE CABIN',
    start: 0.502,
    end: 0.564,
    lines: ['DESIGNED AROUND', 'THE DRIVER.'],
    copy: 'Smoked acoustic canopy glass shields a minimalist cockpit with sculpted seating, yoke steering, and an uncluttered horizon line.',
    specs: ['SMOKED PANORAMIC GLASS', 'DRIVER-FOCUSED'],
  },
  {
    id: 'energy',
    num: '06',
    label: 'ENERGY',
    start: 0.564,
    end: 0.624,
    lines: ['POWER,', 'REFINED.'],
    copy: 'A floor-integrated 800-volt battery structure lowers center of gravity while stabilizing sustained thermal performance.',
    metric: { type: 'voltage' },
    specs: ['ACTIVE THERMAL MANAGEMENT'],
  },
  {
    id: 'signature',
    num: '07',
    label: 'SIGNATURE',
    start: 0.624,
    end: 0.684,
    lines: ['RECOGNIZED FROM', 'ANY ANGLE.'],
    copy: 'Fourteen recessed vertical OLED fins ignite in sequence across a brushed graphite channel.',
    specs: ['FULL-WIDTH LIGHT BAR', 'SEGMENTED OLED'],
  },
];

export default function TextController() {
  const brandStageRef = useRef(null);
  const letterRefs = useRef([]);
  const brandSubRef = useRef(null);

  const birthRootRef = useRef(null);
  const birthNumRef = useRef(null);
  const birthLabelRef = useRef(null);

  const heroRef = useRef(null);
  const heroRangeRef = useRef(null);
  const heroAccelRef = useRef(null);

  const infoSectionRefs = useRef([]);
  const infoRuleRefs = useRef([]);
  const infoBarRefs = useRef([]);
  const infoPhaseRefs = useRef([]);
  const perfCounterRef = useRef(null);
  const voltCounterRef = useRef(null);

  const calloutSvgRef = useRef(null);
  const calloutLineRef = useRef(null);
  const calloutDotRef = useRef(null);

  const cityTransRef = useRef(null);
  const nightOpticsRef = useRef(null);
  const nightCraftRef = useRef(null);
  const fullNightRef = useRef(null);
  const speedBadgeRef = useRef(null);

  const finaleRootRef = useRef(null);
  const finaleVoltRef = useRef(null);
  const finaleTagRef = useRef(null);
  const finaleSubRef = useRef(null);
  const finaleCtaRef = useRef(null);

  useEffect(() => {
    let rafId = 0;

    const update = () => {
      const p = scrollState.progress;

      // --- ACT 00: FULLSCREEN BRAND + INDIVIDUAL LETTER CHOREOGRAPHY ---
      const brandOp = scrollState.brandVisibility;
      const split = scrollState.brandSplit;
      if (brandStageRef.current) {
        brandStageRef.current.style.opacity = brandOp.toFixed(3);
        brandStageRef.current.style.visibility = brandOp > 0.008 ? 'visible' : 'hidden';
      }

      if (brandOp > 0.008) {
        const targets = [
          // V -> sharp nose chevron tension
          { tx: -11 * split, ty: 4 * split, tz: 45 * split, rx: 10 * split, ry: -18 * split, sx: 1 - 0.06 * split, sy: 1 + 0.04 * split },
          // O -> front wheel hub ring
          { tx: -14 * split, ty: 11 * split, tz: 90 * split, rx: -4 * split, ry: 22 * split, sx: 1 - 0.22 * split, sy: 1 - 0.22 * split },
          // L -> side body flank stroke
          { tx: 4 * split, ty: 8 * split, tz: 20 * split, rx: 24 * split, ry: -14 * split, sx: 1 + 0.34 * split, sy: 1 - 0.24 * split },
          // T -> roofline cantrail & rear bar
          { tx: 16 * split, ty: -7 * split, tz: -75 * split, rx: -18 * split, ry: 16 * split, sx: 1 + 0.22 * split, sy: 1 - 0.16 * split },
        ];
        const letterBlur = smoothstep(0.046, 0.112, p) * 9.0;

        letterRefs.current.forEach((el, idx) => {
          if (!el) return;
          const m = targets[idx];
          el.style.transform =
            `perspective(1200px) translate3d(${m.tx.toFixed(2)}vw, ${m.ty.toFixed(2)}vh, ${m.tz.toFixed(1)}px) ` +
            `rotateX(${m.rx.toFixed(1)}deg) rotateY(${m.ry.toFixed(1)}deg) ` +
            `scale(${m.sx.toFixed(3)}, ${m.sy.toFixed(3)})`;
          el.style.filter = letterBlur > 0.1 ? `blur(${letterBlur.toFixed(2)}px)` : 'none';
        });

        if (brandSubRef.current) {
          const hintOp = clamp01(1 - smoothstep(0.014, 0.045, p)) * 0.48;
          brandSubRef.current.style.opacity = hintOp.toFixed(3);
        }
      }

      // --- ACT 01: PROGRESSIVE SILHOUETTE BIRTH MICRO-CUES ---
      const birthVis = bandEnvelope(p, 0.092, 0.106, 0.184, 0.200);
      const birthVis = bandEnvelope(p, 0.074, 0.092, 0.184, 0.200);
      applyLayerStyle(birthRootRef.current, birthVis, (1 - birthVis) * 14, 1, 0);
      if (birthVis > 0.01 && birthNumRef.current && birthLabelRef.current) {
        let activeCue = BIRTH_CUES[0];
        for (const cue of BIRTH_CUES) {
          if (p >= cue.start) activeCue = cue;
        }
        birthNumRef.current.textContent = activeCue.index;
        birthLabelRef.current.textContent = activeCue.label;
      }

      // --- ACT 01: FULL HERO MOMENT (0.192 .. 0.254) ---
      const heroEnv = bandEnvelope(p, 0.192, 0.210, 0.238, 0.254);
      applyLayerStyle(heroRef.current, heroEnv, (1 - heroEnv) * 22, 0.98 + heroEnv * 0.02, (1 - heroEnv) * 4);
      if (heroEnv > 0.01) {
        const specRoll = smoothstep(0.196, 0.228, p);
        if (heroRangeRef.current) heroRangeRef.current.textContent = `${Math.round(specRoll * 520)} KM`;
        if (heroAccelRef.current) heroAccelRef.current.textContent = `${(specRoll * 3.2).toFixed(1)} SEC`;
      }

      // --- SECTIONS 01–07: PINNED EDITORIAL STORYTELLING + LAYER 3 CONNECTORS ---
      let activeConnectorIdx = -1;
      let activeConnectorStrength = 0;

      INFO_SECTIONS.forEach((sec, idx) => {
        const state = evaluateSectionWindow(p, sec.start, sec.end);
        const rootEl = infoSectionRefs.current[idx];
        const y = (1 - state.enter) * 26 - state.exit * 22;
        const scale = 0.975 + state.enter * 0.025 - state.exit * 0.015;
        const blur = (1 - state.enter) * 4 + state.exit * 4;
        applyLayerStyle(rootEl, state.visibility, y, scale, blur);

        if (state.visibility > 0.01) {
          if (infoRuleRefs.current[idx]) {
            infoRuleRefs.current[idx].style.transform = `scaleX(${state.reveal.toFixed(3)})`;
          }
          if (infoBarRefs.current[idx]) {
            infoBarRefs.current[idx].style.transform = `scaleX(${Math.max(0.05, state.local).toFixed(3)})`;
          }
          if (infoPhaseRefs.current[idx]) {
            infoPhaseRefs.current[idx].textContent = state.phase;
          }

          if (sec.metric?.type === 'accel' && perfCounterRef.current) {
            const val = (state.readHold * 3.2).toFixed(1);
            perfCounterRef.current.textContent = `${val} SEC`;
          }
          if (sec.metric?.type === 'voltage' && voltCounterRef.current) {
            const val = Math.round(state.readHold * 800);
            voltCounterRef.current.textContent = `${val}V`;
          }

          if (state.visibility > activeConnectorStrength) {
            activeConnectorStrength = state.visibility;
            activeConnectorIdx = idx;
          }
        }
      });

      // Layer 3 Animated Thin SVG Pointer Connector attached to active section rule
      if (calloutSvgRef.current && calloutLineRef.current && calloutDotRef.current) {
        const activeRuleEl = activeConnectorIdx >= 0 ? infoRuleRefs.current[activeConnectorIdx] : null;
        const showConn =
          scrollState.calloutActive &&
          activeConnectorStrength > 0.22 &&
          activeRuleEl &&
          window.innerWidth >= 900;

        calloutSvgRef.current.style.opacity = showConn
          ? (activeConnectorStrength * 0.72).toFixed(3)
          : '0';

        if (showConn) {
          const rect = activeRuleEl.getBoundingClientRect();
          const ox = rect.right + 12;
          const oy = rect.top + rect.height * 0.5;
          const tx = Math.max(40, Math.min(window.innerWidth - 40, scrollState.calloutScreenX));
          const ty = Math.max(40, Math.min(window.innerHeight - 40, scrollState.calloutScreenY));
          const midX = ox + Math.max(24, (tx - ox) * 0.42);
          calloutLineRef.current.setAttribute(
            'points',
            `${ox.toFixed(1)},${oy.toFixed(1)} ${midX.toFixed(1)},${oy.toFixed(1)} ${tx.toFixed(1)},${ty.toFixed(1)}`
          );
          calloutDotRef.current.setAttribute('cx', tx.toFixed(1));
          calloutDotRef.current.setAttribute('cy', ty.toFixed(1));
        }
      }

      // --- ACT 04: CITY TRANSITION ("THE CITY IS WAITING.") ---
      const cityTransOp = bandEnvelope(p, 0.684, 0.696, 0.716, 0.734);
      applyLayerStyle(
        cityTransRef.current,
        cityTransOp,
        (1 - cityTransOp) * 20,
        0.97 + cityTransOp * 0.03,
        (1 - cityTransOp) * 5
      );

      // --- ACT 04: NIGHT DRIVE ROLLING FEATURE REPRISES (WHAT / WHY / HOW) ---
      const optOp = bandEnvelope(p, 0.752, 0.766, 0.796, 0.810);
      applyLayerStyle(nightOpticsRef.current, optOp, (1 - optOp) * 22, 1, (1 - optOp) * 4);

      const craftOp = bandEnvelope(p, 0.812, 0.824, 0.854, 0.868);
      applyLayerStyle(nightCraftRef.current, craftOp, (1 - craftOp) * 22, 1, (1 - craftOp) * 4);

      // --- ACT 05: MANHATTAN FULL REVEAL & FULL SPEED ---
      const fullNightOp = bandEnvelope(p, 0.870, 0.884, 0.896, 0.912);
      applyLayerStyle(fullNightRef.current, fullNightOp, (1 - fullNightOp) * 24, 1, (1 - fullNightOp) * 4);

      const speedOp = bandEnvelope(p, 0.926, 0.938, 0.956, 0.966);
      applyLayerStyle(speedBadgeRef.current, speedOp, (1 - speedOp) * 18, 1, (1 - speedOp) * 3);

      // --- ACT 05: TIMED SILENCE FINALE (VOLT -> ELECTRIC, REIMAGINED. -> THE FUTURE...) ---
      const finMaster = smoothstep(0.970, 0.980, p);
      applyLayerStyle(finaleRootRef.current, finMaster, 0, 1, 0, true);
      if (finMaster > 0.01) {
        const vIn = smoothstep(0.972, 0.980, p);
        const tagIn = smoothstep(0.980, 0.988, p);
        const subIn = smoothstep(0.988, 0.995, p);

        if (finaleVoltRef.current) {
          finaleVoltRef.current.style.opacity = vIn.toFixed(3);
          finaleVoltRef.current.style.transform = `translate3d(0, ${(1 - vIn) * 18}px, 0)`;
        }
        if (finaleTagRef.current) {
          finaleTagRef.current.style.opacity = tagIn.toFixed(3);
          finaleTagRef.current.style.transform = `translate3d(0, ${(1 - tagIn) * 16}px, 0)`;
        }
        if (finaleSubRef.current) {
          finaleSubRef.current.style.opacity = subIn.toFixed(3);
          finaleSubRef.current.style.transform = `translate3d(0, ${(1 - subIn) * 14}px, 0)`;
        }
        if (finaleCtaRef.current) {
          finaleCtaRef.current.style.opacity = subIn.toFixed(3);
        }
      }

      rafId = requestAnimationFrame(update);
    };

    rafId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="stage-text-root">
      {/* ACT 00 — Fullscreen Physical Brand Monolith */}
      <div ref={brandStageRef} className="stage-layer brand-monolith-stage">
        <div className="brand-word-hero" aria-label="VOLT">
          {['V', 'O', 'L', 'T'].map((char, idx) => (
            <span
              key={char}
              ref={(el) => {
                letterRefs.current[idx] = el;
              }}
              className="brand-glyph"
            >
              {char}
            </span>
          ))}
        </div>
        <div ref={brandSubRef} className="brand-sub-cue">
          ELECTRIC ARCHITECTURE
        </div>
      </div>

      {/* ACT 01 — Progressive Silhouette Birth Micro-Cue */}
      <div ref={birthRootRef} className="stage-layer stage-layer-lower" style={{ opacity: 0, visibility: 'hidden' }}>
        <div className="birth-cue-block">
          <span ref={birthNumRef} className="birth-index">01</span>
          <span className="birth-divider" />
          <span ref={birthLabelRef} className="birth-label">FRONT LIGHT SIGNATURE</span>
        </div>
      </div>

      {/* ACT 01 — Integrated Hero Moment */}
      <div ref={heroRef} className="stage-layer stage-layer-lower" style={{ opacity: 0, visibility: 'hidden' }}>
        <div className="hero-integrated-block">
          <div className="stage-eyebrow accent">VOLT</div>
          <h1 className="hero-headline hero-integrated-title">
            <span className="line-static">ELECTRIC,</span>
            <span className="line-static">REIMAGINED.</span>
          </h1>
          <p className="hero-manifesto">BUILT FOR WHAT COMES NEXT.</p>
          <div className="final-specs">
            <span ref={heroRangeRef}>0 KM</span>
            <span className="spec-dot" aria-hidden="true" />
            <span ref={heroAccelRef}>0.0 SEC 0—100</span>
            <span className="spec-dot" aria-hidden="true" />
            <span>800V ARCHITECTURE</span>
          </div>
        </div>
      </div>

      {/* ACTS 02–03 — Pinned 3-Layer Editorial Information Sections */}
      {INFO_SECTIONS.map((sec, idx) => (
        <div
          key={sec.id}
          ref={(el) => {
            infoSectionRefs.current[idx] = el;
          }}
          className="stage-layer stage-layer-upper"
          style={{ opacity: 0, visibility: 'hidden' }}
        >
          <div className="editorial-section-block">
            <div className="section-meta-row">
              <span className="stage-eyebrow accent">
                {sec.num} / {sec.label}
              </span>
              <span
                ref={(el) => {
                  infoPhaseRefs.current[idx] = el;
                }}
                className="section-phase-tag"
              >
                READ
              </span>
            </div>

            <div className="section-rule-track" aria-hidden="true">
              <span
                ref={(el) => {
                  infoRuleRefs.current[idx] = el;
                }}
                className="section-rule-fill"
              />
            </div>

            <h2 className="stage-headline editorial-title">
              {sec.lines.map((line) => (
                <span key={line}>{line}</span>
              ))}
            </h2>

            <p className="editorial-copy">{sec.copy}</p>

            {sec.metric?.type === 'accel' && (
              <div className="editorial-metric-row">
                <div className="metric-cell">
                  <span ref={perfCounterRef} className="metric-num">0.0 SEC</span>
                  <span className="metric-caption">0—100 KM/H</span>
                </div>
              </div>
            )}

            {sec.metric?.type === 'voltage' && (
              <div className="editorial-metric-row">
                <div className="metric-cell">
                  <span ref={voltCounterRef} className="metric-num">0V</span>
                  <span className="metric-caption">ARCHITECTURE</span>
                </div>
              </div>
            )}

            <div className="spec-descriptor-row">
              {sec.specs.map((sp) => (
                <span key={sp} className="spec-descriptor">
                  {sp}
                </span>
              ))}
            </div>

            <div className="section-dwell-track" aria-hidden="true">
              <span
                ref={(el) => {
                  infoBarRefs.current[idx] = el;
                }}
                className="section-dwell-fill"
              />
            </div>
          </div>
        </div>
      ))}

      {/* Layer 3 Live 3D -> 2D Technical Annotation Connector */}
      <svg ref={calloutSvgRef} className="callout-connector-svg" aria-hidden="true" style={{ opacity: 0 }}>
        <polyline ref={calloutLineRef} className="callout-connector-line" points="0,0 0,0" />
        <circle ref={calloutDotRef} className="callout-connector-dot" cx="0" cy="0" r="3" />
      </svg>

      {/* ACT 04 — City Transition Blackout Typography */}
      <div ref={cityTransRef} className="stage-layer stage-layer-centered" style={{ opacity: 0, visibility: 'hidden' }}>
        <div className="city-transition-block">
          <div className="stage-eyebrow accent">ACT 04 / THE CITY</div>
          <h2 className="stage-headline city-headline">
            <span>THE CITY</span>
            <span>IS WAITING.</span>
          </h2>
          <p className="editorial-copy centered-copy">Now you've met the machine. Watch it move.</p>
        </div>
      </div>

      {/* ACT 04 — Night Drive Rolling Feature Reprises (What / Why / How) */}
      <div ref={nightOpticsRef} className="stage-layer stage-layer-upper" style={{ opacity: 0, visibility: 'hidden' }}>
        <div className="editorial-section-block compact-night">
          <div className="stage-eyebrow accent">NIGHT DRIVE / OPTICS & AERO</div>
          <h2 className="stage-headline editorial-title">
            <span>CUTTING</span>
            <span>THE NIGHT.</span>
          </h2>
          <p className="editorial-copy">
            Matrix beam optics project across wet asphalt while laminar airstreams compress over the fastback cabin at speed.
          </p>
        </div>
      </div>

      <div ref={nightCraftRef} className="stage-layer stage-layer-upper" style={{ opacity: 0, visibility: 'hidden' }}>
        <div className="editorial-section-block compact-night">
          <div className="stage-eyebrow accent">NIGHT DRIVE / CHASSIS & SIGNATURE</div>
          <h2 className="stage-headline editorial-title">
            <span>POISE IN</span>
            <span>MOTION.</span>
          </h2>
          <p className="editorial-copy">
            Turbine rims track velocity under sweeping streetlamps while 800V energy and the ruby OLED bar trail behind.
          </p>
        </div>
      </div>

      {/* ACT 05 — Manhattan Full Reveal */}
      <div ref={fullNightRef} className="stage-layer stage-layer-upper" style={{ opacity: 0, visibility: 'hidden' }}>
        <div className="editorial-section-block compact-night">
          <div className="stage-eyebrow">MANHATTAN / 14</div>
          <h2 className="stage-headline editorial-title">
            <span>ENGINEERED</span>
            <span>FOR THE NIGHT.</span>
          </h2>
        </div>
      </div>

      {/* ACT 05 — Full Speed */}
      <div ref={speedBadgeRef} className="stage-layer stage-layer-lower" style={{ opacity: 0, visibility: 'hidden' }}>
        <div className="birth-cue-block">
          <span className="birth-index">15</span>
          <span className="birth-divider" />
          <span className="birth-label">FULL SPEED — INSTANT TORQUE</span>
        </div>
      </div>

      {/* ACT 05 — Silence Finale (Staggered Reveal -> Manifesto -> Fade) */}
      <div ref={finaleRootRef} className="stage-layer stage-layer-centered" style={{ opacity: 0, visibility: 'hidden' }}>
        <div className="finale-manifesto-block">
          <div ref={finaleVoltRef} className="finale-volt-mark" style={{ opacity: 0 }}>
            VOLT
          </div>
          <h2 ref={finaleTagRef} className="stage-headline finale-tagline" style={{ opacity: 0 }}>
            <span>ELECTRIC,</span>
            <span>REIMAGINED.</span>
          </h2>
          <p ref={finaleSubRef} className="finale-manifesto-copy" style={{ opacity: 0 }}>
            THE FUTURE DOESN'T ARRIVE. IT'S BUILT.
          </p>
          <button
            ref={finaleCtaRef}
            type="button"
            className="explore-cta"
            style={{ opacity: 0 }}
            onClick={() => scrollToProgress(0)}
          >
            <span>RETURN TO START</span>
            <span className="cta-arrow" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
