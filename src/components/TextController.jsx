import React, { useEffect, useRef } from 'react';
import {
  bandEnvelope,
  clamp01,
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

function animateBand(el, p, inA, inB, outA, outB, interactive = false) {
  const enter = smoothstep(inA, inB, p);
  const exit = smoothstep(outA, outB, p);
  const opacity = clamp01(enter * (1 - exit));
  const y = (1 - enter) * 28 - exit * 24;
  const scale = 0.97 + enter * 0.03 - exit * 0.02;
  const blur = (1 - enter) * 5 + exit * 5;
  applyLayerStyle(el, opacity, y, scale, blur, interactive);
}

export default function TextController() {
  const stage1Ref = useRef(null);
  const stage2Ref = useRef(null);
  const stage3HeaderRef = useRef(null);
  const metric1Ref = useRef(null);
  const metric2Ref = useRef(null);
  const metric3Ref = useRef(null);
  const stage4Ref = useRef(null);
  const stage5Ref = useRef(null);
  const stage6Ref = useRef(null);

  const nightIntroRef = useRef(null);
  const feat1Ref = useRef(null);
  const feat2Ref = useRef(null);
  const feat3Ref = useRef(null);
  const feat4Ref = useRef(null);
  const feat5Ref = useRef(null);
  const feat6Ref = useRef(null);
  const feat7Ref = useRef(null);
  const feat8Ref = useRef(null);
  const horizonRef = useRef(null);

  useEffect(() => {
    let rafId = 0;

    const update = () => {
      const p = scrollState.progress;

      // STAGE 01 — ARRIVAL (0.000 .. 0.030)
      const s1Out = smoothstep(0.008, 0.030, p);
      applyLayerStyle(
        stage1Ref.current,
        clamp01(1 - s1Out),
        -s1Out * 28,
        1 - s1Out * 0.03,
        s1Out * 6
      );

      // STAGE 02 — DESIGN (0.030 .. 0.072)
      animateBand(stage2Ref.current, p, 0.030, 0.044, 0.058, 0.072);

      // STAGE 03 — PERFORMANCE (0.074 .. 0.125)
      const s3HeadOpacity = bandEnvelope(p, 0.073, 0.084, 0.114, 0.125);
      applyLayerStyle(
        stage3HeaderRef.current,
        s3HeadOpacity,
        (1 - s3HeadOpacity) * 16,
        1,
        (1 - s3HeadOpacity) * 4
      );
      animateBand(metric1Ref.current, p, 0.073, 0.081, 0.088, 0.096);
      animateBand(metric2Ref.current, p, 0.092, 0.100, 0.106, 0.114);
      animateBand(metric3Ref.current, p, 0.110, 0.116, 0.120, 0.127);

      // STAGE 04 — POWER (0.126 .. 0.174)
      animateBand(stage4Ref.current, p, 0.126, 0.140, 0.160, 0.174);

      // STAGE 05 — MOTION (0.175 .. 0.220)
      animateBand(stage5Ref.current, p, 0.175, 0.190, 0.208, 0.220);

      // STAGE 06 — FINAL PIVOT (0.222 .. 0.262)
      animateBand(stage6Ref.current, p, 0.222, 0.236, 0.250, 0.262, true);

      // (0.262 .. 0.280: Visual silence & darkness before headlights ignite)

      // STAGE 07 — NIGHT TRANSITION (0.280 .. 0.326)
      animateBand(nightIntroRef.current, p, 0.280, 0.295, 0.312, 0.326);

      // FEATURE 01 — HEADLIGHTS (0.348 .. 0.400)
      animateBand(feat1Ref.current, p, 0.348, 0.360, 0.384, 0.398);

      // FEATURE 02 — AERODYNAMICS (0.422 .. 0.480)
      animateBand(feat2Ref.current, p, 0.422, 0.436, 0.464, 0.480);

      // FEATURE 03 — WHEELS (0.504 .. 0.560)
      animateBand(feat3Ref.current, p, 0.504, 0.518, 0.546, 0.560);

      // FEATURE 04 — GLASS / CABIN (0.584 .. 0.638)
      animateBand(feat4Ref.current, p, 0.584, 0.598, 0.624, 0.638);

      // FEATURE 05 — SIDE BODY / DOOR DESIGN (0.654 .. 0.710)
      animateBand(feat5Ref.current, p, 0.654, 0.668, 0.696, 0.710);

      // FEATURE 06 — REAR LIGHT BAR (0.734 .. 0.788)
      animateBand(feat6Ref.current, p, 0.734, 0.748, 0.772, 0.788);

      // FEATURE 07 — UNDERBODY / ENERGY (0.802 .. 0.850)
      animateBand(feat7Ref.current, p, 0.802, 0.814, 0.836, 0.850);

      // FEATURE 08 — FULL VEHICLE REVEAL (0.856 .. 0.900)
      animateBand(feat8Ref.current, p, 0.856, 0.870, 0.888, 0.900);

      // FINAL HORIZON FADE (0.976 .. 1.000)
      const hIn = smoothstep(0.976, 0.992, p);
      applyLayerStyle(
        horizonRef.current,
        hIn,
        (1 - hIn) * 26,
        0.97 + hIn * 0.03,
        (1 - hIn) * 5,
        true
      );

      rafId = requestAnimationFrame(update);
    };

    rafId = requestAnimationFrame(update);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return (
    <div className="stage-text-root">
      {/* Phase 1 & 2: Stages 01–06 */}
      <div ref={stage1Ref} className="stage-layer stage-layer-center">
        <div className="hero-copy">
          <h1 className="hero-headline">
            <span className="line">
              <span className="line-inner">ELECTRIC,</span>
            </span>
            <span className="line">
              <span className="line-inner">REIMAGINED.</span>
            </span>
          </h1>
        </div>
      </div>

      <div ref={stage2Ref} className="stage-layer stage-layer-upper">
        <div className="editorial-block">
          <div className="stage-eyebrow">DESIGN / 02</div>
          <h2 className="stage-headline">
            <span>FORM</span>
            <span>FOLLOWS</span>
            <span>MOTION.</span>
          </h2>
        </div>
      </div>

      <div className="stage-layer stage-layer-upper">
        <div className="performance-wrap">
          <div ref={stage3HeaderRef} className="stage-eyebrow perf-eyebrow">
            PERFORMANCE / 03
          </div>
          <div className="perf-metrics-slot">
            <div ref={metric1Ref} className="perf-metric">
              <div className="perf-value">520 KM</div>
              <div className="perf-label">RANGE</div>
            </div>
            <div ref={metric2Ref} className="perf-metric">
              <div className="perf-value">3.2 SEC</div>
              <div className="perf-label">0—100 KM/H</div>
            </div>
            <div ref={metric3Ref} className="perf-metric">
              <div className="perf-value">800V</div>
              <div className="perf-label">ARCHITECTURE</div>
            </div>
          </div>
        </div>
      </div>

      <div ref={stage4Ref} className="stage-layer stage-layer-upper">
        <div className="editorial-block">
          <div className="stage-eyebrow accent">POWER / 04</div>
          <h2 className="stage-headline">
            <span>ENERGY</span>
            <span>REENGINEERED.</span>
          </h2>
        </div>
      </div>

      <div ref={stage5Ref} className="stage-layer stage-layer-center">
        <div className="editorial-block">
          <div className="stage-eyebrow">MOTION / 05</div>
          <h2 className="stage-headline">
            <span>SILENCE.</span>
            <span>THEN</span>
            <span>SPEED.</span>
          </h2>
        </div>
      </div>

      <div ref={stage6Ref} className="stage-layer stage-layer-upper">
        <div className="final-block">
          <div className="stage-eyebrow">VOLT</div>
          <h2 className="stage-headline final-headline">
            <span>ELECTRIC,</span>
            <span>REIMAGINED.</span>
          </h2>
          <div className="final-specs">
            <span>520 KM RANGE</span>
            <span className="spec-dot" aria-hidden="true" />
            <span>3.2 SEC 0—100</span>
          </div>
          <button
            type="button"
            className="explore-cta"
            onClick={() => scrollToProgress(0.292)}
          >
            <span>EXPLORE VOLT</span>
            <span className="cta-arrow" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Phase 3: Night Drive & Feature Demonstrations */}
      <div ref={nightIntroRef} className="stage-layer stage-layer-center">
        <div className="editorial-block">
          <div className="stage-eyebrow accent">07 / NIGHT DRIVE</div>
          <h2 className="stage-headline">
            <span>THE CITY</span>
            <span>IS WAITING.</span>
          </h2>
        </div>
      </div>

      <div ref={feat1Ref} className="stage-layer stage-layer-upper">
        <div className="editorial-block">
          <div className="stage-eyebrow accent">LIGHT / 01</div>
          <h2 className="stage-headline">
            <span>ADAPTIVE</span>
            <span>ILLUMINATION.</span>
          </h2>
        </div>
      </div>

      <div ref={feat2Ref} className="stage-layer stage-layer-upper">
        <div className="editorial-block">
          <div className="stage-eyebrow accent">AERODYNAMICS / 02</div>
          <h2 className="stage-headline">
            <span>BUILT TO</span>
            <span>MOVE THROUGH AIR.</span>
          </h2>
        </div>
      </div>

      <div ref={feat3Ref} className="stage-layer stage-layer-upper">
        <div className="editorial-block">
          <div className="stage-eyebrow accent">PERFORMANCE / 03</div>
          <h2 className="stage-headline">
            <span>AERODYNAMIC</span>
            <span>WHEELS.</span>
          </h2>
        </div>
      </div>

      <div ref={feat4Ref} className="stage-layer stage-layer-upper">
        <div className="editorial-block">
          <div className="stage-eyebrow accent">CABIN / 04</div>
          <h2 className="stage-headline">
            <span>DESIGNED AROUND</span>
            <span>THE DRIVER.</span>
          </h2>
        </div>
      </div>

      <div ref={feat5Ref} className="stage-layer stage-layer-upper">
        <div className="editorial-block">
          <div className="stage-eyebrow accent">FORM / 05</div>
          <h2 className="stage-headline">
            <span>EVERY LINE</span>
            <span>HAS PURPOSE.</span>
          </h2>
        </div>
      </div>

      <div ref={feat6Ref} className="stage-layer stage-layer-upper">
        <div className="editorial-block">
          <div className="stage-eyebrow accent">SIGNATURE / 06</div>
          <h2 className="stage-headline">
            <span>RECOGNIZED</span>
            <span>FROM ANY ANGLE.</span>
          </h2>
        </div>
      </div>

      <div ref={feat7Ref} className="stage-layer stage-layer-upper">
        <div className="editorial-block">
          <div className="stage-eyebrow accent">ENERGY / 07</div>
          <h2 className="stage-headline">
            <span>POWER</span>
            <span>BENEATH.</span>
          </h2>
        </div>
      </div>

      <div ref={feat8Ref} className="stage-layer stage-layer-upper">
        <div className="editorial-block">
          <div className="stage-eyebrow">VOLT</div>
          <h2 className="stage-headline">
            <span>ENGINEERED</span>
            <span>FOR THE NIGHT.</span>
          </h2>
        </div>
      </div>

      <div ref={horizonRef} className="stage-layer stage-layer-upper">
        <div className="final-block">
          <div className="stage-eyebrow">VOLT</div>
          <h2 className="stage-headline final-headline">
            <span>ELECTRIC,</span>
            <span>REIMAGINED.</span>
          </h2>
          <button
            type="button"
            className="explore-cta"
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
