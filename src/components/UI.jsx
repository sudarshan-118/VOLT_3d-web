import React, { useEffect, useRef, useState } from 'react';
import TextController from './TextController';
import {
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
  const scrollCueRef = useRef(null);
  const progressFillRef = useRef(null);

  useEffect(() => {
    const unsubscribe = subscribeStageChange((stage) => {
      setActiveStage(stage);
    });

    let rafId = 0;
    const syncChrome = () => {
      const p = scrollState.progress;

      if (scrollCueRef.current) {
        const cueOpacity = clamp01(1 - smoothstep(0.005, 0.025, p));
        scrollCueRef.current.style.opacity = cueOpacity.toFixed(3);
        scrollCueRef.current.style.transform = `translate3d(0, ${(1 - cueOpacity) * 10}px, 0)`;
      }

      if (progressFillRef.current) {
        progressFillRef.current.style.transform = `scaleX(${Math.max(0.03, p).toFixed(4)})`;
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
            href="#top"
            className="brand-wordmark"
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
              <span>SCROLL TO EXPLORE</span>
            </div>
          </div>

          <div className="chapter-hud">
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
          <span className="brand-wordmark">VOLT</span>
          <button
            type="button"
            className="menu-close"
            onClick={() => setMenuOpen(false)}
          >
            CLOSE
          </button>
        </div>

        <nav className="menu-nav menu-nav-grid" aria-label="Experience stages">
          {STAGES.map((item, idx) => {
            const isCurrent = activeStage === idx + 1;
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
                <span>{item.title}</span>
              </button>
            );
          })}
        </nav>

        <div className="menu-drawer-footer">
          <span>VOLT STUDIO PROTOTYPE</span>
          <span>PHASE 03 — NIGHT DRIVE</span>
        </div>
      </div>
    </>
  );
}
