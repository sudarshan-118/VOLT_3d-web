import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Scene from './components/Scene';
import UI from './components/UI';
import { scrollState } from './state/scrollState';

gsap.registerPlugin(ScrollTrigger);

export default function App() {
  const trackRef = useRef(null);
  const rootRef = useRef(null);

  useEffect(() => {
    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: trackRef.current,
        start: 'top top',
        end: 'bottom bottom',
        scrub: true,
        onUpdate: (self) => {
          scrollState.rawProgress = self.progress;
        },
      },
    });

    const handlePointerMove = (e) => {
      if (!rootRef.current) return;
      const xPct = ((e.clientX / Math.max(1, window.innerWidth)) * 100).toFixed(2);
      const yPct = ((e.clientY / Math.max(1, window.innerHeight)) * 100).toFixed(2);
      rootRef.current.style.setProperty('--mx', `${xPct}%`);
      rootRef.current.style.setProperty('--my', `${yPct}%`);
    };

    let lastW = window.innerWidth;
    let lastH = window.innerHeight;
    const handleResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      // Ignore mobile URL bar height jitter so scrolling doesn't recreate WebGL FBOs
      if (w <= 768 && w === lastW && Math.abs(h - lastH) < 160) {
        return;
      }
      lastW = w;
      lastH = h;
      ScrollTrigger.refresh();
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('pointermove', handlePointerMove, { passive: true });

    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', handlePointerMove);
      tl.scrollTrigger?.kill();
      tl.kill();
    };
  }, []);

  return (
    <div ref={trackRef} className="scroll-track">
      <div ref={rootRef} className="app-root">
        <Scene />
        <div className="vignette-overlay" aria-hidden="true" />
        <div id="volt-warmup-curtain" className="warmup-curtain" aria-hidden="true" />
        <UI />
      </div>
    </div>
  );
}
