import React, { useEffect, useRef, useState } from 'react';
import TextController from './TextController';
import {
  MENU_CHAPTERS,
  STAGES,
  clamp01,
  scrollState,
  scrollToProgress,
  smoothstep,
  subscribeStageChange,
} from '../state/scrollState';

export default function UI() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeStage, setActiveStage] = useState(1);
  const headerBrandRef = useRef(null);
  const scrollCueRef = useRef(null);
  const progressFillRef = useRef(null);
  const hudActRef = useRef(null);

  useEffect(() => {
    const unsubscribe = subscribeStageChange((stage) => {
      setActiveStage(stage);
    });

    let rafId = 0;
    const syncChrome = () => {
      const p = scrollState.progress;

      // Top-left VOLT header mark stays hidden during Act 00 fullscreen brand opening
      if (headerBrandRef.current) {
        const headerIn = smoothstep(0.108, 0.134, p) * (1 - smoothstep(0.968, 0.988, p));
        headerBrandRef.current.style.opacity = headerIn.toFixed(3);
        headerBrandRef.current.style.transform = `translate3d(0, ${(1 - headerIn) * -8}px, 0)`;
        headerBrandRef.current.style.pointerEvents = headerIn > 0.3 ? 'auto' : 'none';
      }

      if (scrollCueRef.current) {
        const cueFadeOut = clamp01(1 - smoothstep(0.002, 0.018, p));
        const endHide = 1 - smoothstep(0.955, 0.980, p);
        const cueOp = p < 0.025 ? cueFadeOut : 0.34 * endHide;
        scrollCueRef.current.style.opacity = cueOp.toFixed(3);
        scrollCueRef.current.style.transform = `translate3d(0, ${(1 - Math.max(cueFadeOut, 0.5)) * 8}px, 0)`;
      }

      if (progressFillRef.current) {
        progressFillRef.current.style.transform = `scaleX(${Math.max(0.025, p).toFixed(4)})`;
      }

      if (hudActRef.current) {
        const stageObj = STAGES[Math.max(0, Math.min(STAGES.length - 1, scrollState.stage - 1))];
        hudActRef.current.textContent = `${stageObj.act} — ${stageObj.title}`;
      }

      rafId = requestAnimationFrame(syncChrome);
    };

    rafId = requestAnimationFrame(syncChrome);

    return () => {
      unsubscribe();
      cancelAnimationFrame(rafId);
    };
  }, []);

  const paddedStage = String(activeStage).padStart(2, '0');
  const totalStages = String(STAGES.length).padStart(2, '0');

  return (
    <>
      <div className="ui-overlay">
        <header className="ui-top">
          <a
            ref={headerBrandRef}
            href="#top"
            className="brand-wordmark"
            style={{ opacity: 0 }}
            onClick={(e) => {
              e.preventDefault();
              scrollToProgress(0);
            }}
          >
            VOLT
          </a>

          <button
            type="button"
            className="menu-trigger"
            onClick={() => setMenuOpen(true)}
            aria-label="Open menu"
          >
            <span>MENU</span>
            <span className="menu-lines" aria-hidden="true">
              <span />
              <span />
            </span>
          </button>
        </header>

        <main className="ui-center">
          <TextController />
        </main>

        <footer className="ui-bottom">
          <div ref={scrollCueRef} className="scroll-cue-wrap">
            <div className="scroll-cue">
              <span className="scroll-line" aria-hidden="true" />
              <span>{activeStage === 1 ? 'SCROLL TO BEGIN' : 'CONTINUE'}</span>
            </div>
          </div>

          <div className="chapter-hud">
            <span ref={hudActRef} className="chapter-act-label">
              ACT 00 — THE BRAND
            </span>
            <div className="chapter-progress-track" aria-hidden="true">
              <span ref={progressFillRef} className="chapter-progress-fill" />
            </div>
            <div
              className="chapter-index"
              aria-label={`Stage ${activeStage} of ${STAGES.length}`}
            >
              <span className="current">{paddedStage}</span>
              <span className="divider">/</span>
              <span>{totalStages}</span>
            </div>
          </div>
        </footer>
      </div>

      <div
        className={`menu-drawer ${menuOpen ? 'is-open' : ''}`}
        aria-hidden={!menuOpen}
      >
        <div className="menu-drawer-header">
          <span className="brand-wordmark menu-brand-visible">VOLT</span>
          <button
            type="button"
            className="menu-close"
            onClick={() => setMenuOpen(false)}
          >
            CLOSE
          </button>
        </div>

        <nav className="menu-nav menu-nav-grid" aria-label="Story chapters">
          {MENU_CHAPTERS.map((item) => {
            const isCurrent = item.matchStages.includes(activeStage);
            return (
              <button
                key={item.num}
                type="button"
                className={`menu-nav-item ${isCurrent ? 'active' : ''}`}
                onClick={() => {
                  setMenuOpen(false);
                  scrollToProgress(item.targetProgress);
                }}
              >
                <span className="num">{item.num}</span>
                <span className="sep">/</span>
                <span className="menu-label-group">
                  <span className="menu-title">{item.title}</span>
                  <span className="menu-act">{item.act}</span>
                </span>
              </button>
            );
          })}
        </nav>

        <div className="menu-drawer-footer">
          <span>VOLT AUTOMOTIVE</span>
          <span>ELECTRIC, REIMAGINED.</span>
        </div>
      </div>
    </>
  );
}
