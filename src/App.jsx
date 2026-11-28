import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Scene from './components/Scene';
import UI from './components/UI';
import { scrollState } from './state/scrollState';

gsap.registerPlugin(ScrollTrigger);

export default function App() {
  const trackRef = useRef(null);

  useEffect(() => {
    const trigger = ScrollTrigger.create({
      trigger: trackRef.current,
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      onUpdate: (self) => {
        scrollState.rawProgress = self.progress;
      },
    });

    const handleResize = () => ScrollTrigger.refresh();
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      trigger.kill();
    };
  }, []);

  return (
    <div ref={trackRef} className="scroll-track">
      <div className="app-root">
        <Scene />
        <div className="vignette-overlay" aria-hidden="true" />
        <UI />
      </div>
    </div>
  );
}
