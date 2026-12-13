import { useEffect, useRef } from 'react';
import type { ThemeMode } from '../types/app';

interface Particle {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  driftPhase: number;
  driftAmp: number;
  alpha: number;
}

interface ParticleBackgroundProps {
  theme: ThemeMode;
}

export function ParticleBackground({ theme }: ParticleBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef<ThemeMode>(theme);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const count = width < 640 ? 48 : 88;
    const particles: Particle[] = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: 1.0 + Math.random() * 2.1,
      speedY: 0.16 + Math.random() * 0.42,
      driftPhase: Math.random() * Math.PI * 2,
      driftAmp: 0.12 + Math.random() * 0.25,
      alpha: 0.18 + Math.random() * 0.56,
    }));

    let rafId = 0;
    let paused = document.hidden;

    const drawFrame = (time: number, animate: boolean) => {
      ctx.clearRect(0, 0, width, height);
      const isDark = themeRef.current === 'dark';
      const rgb = isDark ? '255, 255, 255' : '12, 14, 18';

      for (const p of particles) {
        if (animate) {
          p.y -= p.speedY;
          p.x += Math.sin(time * 0.0007 + p.driftPhase) * p.driftAmp;
          if (p.y < -12) {
            p.y = height + 12;
            p.x = Math.random() * width;
          }
          if (p.x < -12) p.x = width + 12;
          if (p.x > width + 12) p.x = -12;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb}, ${p.alpha.toFixed(2)})`;
        ctx.fill();
      }
    };

    const tick = (time: number) => {
      if (!paused) {
        drawFrame(time, !prefersReduced);
      }
      if (!prefersReduced) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    if (prefersReduced) {
      drawFrame(0, false);
    } else {
      rafId = window.requestAnimationFrame(tick);
    }

    const onVisibility = () => {
      paused = document.hidden;
    };

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Sync theme ref and attribute on theme switch
  useEffect(() => {
    themeRef.current = theme;
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setAttribute('data-particle-color', theme === 'dark' ? 'white' : 'black');
  }, [theme]);

  return <canvas ref={canvasRef} id="particle-background-canvas" className="particle-canvas" aria-hidden="true" />;
}
