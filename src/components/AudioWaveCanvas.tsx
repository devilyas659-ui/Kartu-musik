import { useEffect, useRef } from 'react';
import type { WaveStyle } from '../types/card';

interface AudioWaveCanvasProps {
  style: WaveStyle;
  intensity: number; // 15..100
  isPlaying: boolean;
  speed?: number;
  getAudioEnergy?: () => number;
  getWaveformSamples?: (count?: number) => number[];
  className?: string;
  compact?: boolean;
}

/**
 * Pure canvas helper shared with PNG / WebM export so the wave animation
 * on the live 9:16 card matches exported visuals seamlessly.
 */
export function drawWaveLayer(params: {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  style: WaveStyle;
  intensity: number;
  phase: number;
  energy: number;
  samples?: number[];
}) {
  const { ctx, width, height, style, intensity, phase, energy, samples } = params;
  if (style === 'off' || width <= 0 || height <= 0) return;

  const strength = Math.max(0.18, Math.min(1, intensity / 100));
  const boost = 0.55 + energy * 0.95;
  const centerY = style === 'horizon' ? height * 0.7 : height * 0.52;

  ctx.save();

  if (style === 'ribbon' || style === 'horizon') {
    const layers =
      style === 'horizon'
        ? [
            { amp: 0.24, freq: 1.85, speed: 0.85, offset: 0.0, alpha: 0.82, lineW: 1.8, fillAlpha: 0.28 },
            { amp: 0.19, freq: 2.6, speed: -0.62, offset: 1.7, alpha: 0.44, lineW: 1.2, fillAlpha: 0.14 },
            { amp: 0.13, freq: 3.4, speed: 1.15, offset: 3.1, alpha: 0.24, lineW: 1.0, fillAlpha: 0.08 },
          ]
        : [
            { amp: 0.34, freq: 2.1, speed: 1.0, offset: 0.0, alpha: 0.78, lineW: 1.6, fillAlpha: 0.16 },
            { amp: 0.26, freq: 2.9, speed: -0.78, offset: 2.1, alpha: 0.42, lineW: 1.2, fillAlpha: 0.09 },
            { amp: 0.18, freq: 4.1, speed: 1.32, offset: 4.2, alpha: 0.24, lineW: 1.0, fillAlpha: 0.05 },
          ];

    const steps = 64;

    layers.forEach((layer) => {
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = t * width;
        // Smooth edge taper so wave dissolves cleanly into both sides of the card
        const envelope = Math.sin(Math.PI * t);
        const softEnv = Math.pow(envelope, 1.35);

        const baseSine =
          Math.sin(t * Math.PI * 2 * layer.freq + phase * layer.speed + layer.offset) * 0.65 +
          Math.sin(t * Math.PI * 2 * (layer.freq * 0.52) - phase * layer.speed * 0.65 + layer.offset) * 0.35;

        let sampleMod = 0;
        if (samples && samples.length > 0) {
          const sIdx = Math.min(samples.length - 1, Math.floor(t * samples.length));
          sampleMod = (samples[sIdx] ?? 0) * 0.42;
        }

        const ampPx = height * layer.amp * strength * boost * softEnv;
        const y = centerY + (baseSine + sampleMod) * ampPx;

        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
      }

      // Soft translucent mist fill below the wave curve
      if (layer.fillAlpha > 0) {
        ctx.save();
        ctx.lineTo(width, height);
        ctx.lineTo(0, height);
        ctx.closePath();
        const fillGrad = ctx.createLinearGradient(0, centerY - height * 0.3, 0, height);
        if (style === 'horizon') {
          fillGrad.addColorStop(0, `rgba(255, 255, 255, ${layer.fillAlpha})`);
          fillGrad.addColorStop(0.55, `rgba(18, 20, 26, ${layer.fillAlpha * 0.6})`);
          fillGrad.addColorStop(1, 'rgba(7, 7, 9, 0.92)');
        } else {
          fillGrad.addColorStop(0, `rgba(255, 255, 255, ${layer.fillAlpha})`);
          fillGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
        }
        ctx.fillStyle = fillGrad;
        ctx.fill();
        ctx.restore();
      }

      // Crisp white line crest
      ctx.save();
      const strokeGrad = ctx.createLinearGradient(0, 0, width, 0);
      strokeGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      strokeGrad.addColorStop(0.18, `rgba(255, 255, 255, ${layer.alpha})`);
      strokeGrad.addColorStop(0.5, `rgba(255, 255, 255, ${Math.min(1, layer.alpha + 0.14)})`);
      strokeGrad.addColorStop(0.82, `rgba(255, 255, 255, ${layer.alpha})`);
      strokeGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.strokeStyle = strokeGrad;
      ctx.lineWidth = Math.max(1, layer.lineW * (height > 60 ? 1.5 : 1));
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
      ctx.restore();
    });
  } else if (style === 'bars') {
    const barCount = Math.max(20, Math.min(44, Math.floor(width / 10)));
    const gapRatio = 0.45;
    const totalStep = width / barCount;
    const barW = Math.max(2, totalStep * (1 - gapRatio));
    const midY = height * 0.5;
    const maxBarH = height * 0.82 * strength;

    for (let i = 0; i < barCount; i++) {
      const t = i / (barCount - 1);
      const env = Math.pow(Math.sin(Math.PI * t), 0.9);
      const waveA = Math.sin(t * Math.PI * 3.5 - phase * 1.4) * 0.5 + 0.5;
      const waveB = Math.sin(t * Math.PI * 6.2 + phase * 0.95) * 0.5 + 0.5;
      let sampleAbs = 0;
      if (samples && samples.length > 0) {
        const sIdx = Math.min(samples.length - 1, Math.floor(t * samples.length));
        sampleAbs = Math.abs(samples[sIdx] ?? 0);
      }

      const level = Math.max(
        0.1,
        Math.min(1, (waveA * 0.5 + waveB * 0.32 + sampleAbs * 0.55) * boost * env)
      );
      const barH = Math.max(barW, maxBarH * level);
      const x = i * totalStep + (totalStep - barW) / 2;
      const y = midY - barH / 2;

      const alpha = 0.25 + level * 0.72;
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(3)})`;
      const radius = barW / 2;
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.arcTo(x + barW, y, x + barW, y + barH, radius);
      ctx.arcTo(x + barW, y + barH, x, y + barH, radius);
      ctx.arcTo(x, y + barH, x, y, radius);
      ctx.arcTo(x, y, x + barW, y, radius);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.restore();
}

export function AudioWaveCanvas({
  style,
  intensity,
  isPlaying,
  speed = 0.82,
  getAudioEnergy,
  getWaveformSamples,
  className = '',
  compact = false,
}: AudioWaveCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef(0.6);
  const smoothEnergyRef = useRef(0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || style === 'off') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTs = performance.now();

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(1, Math.round(rect.width * dpr));
      const targetH = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { width: rect.width, height: rect.height };
    };

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      const { width, height } = resize();
      ctx.clearRect(0, 0, width, height);

      if (!prefersReducedMotion) {
        const pace = isPlaying ? 1.65 * Math.max(0.6, speed) : 0.48;
        phaseRef.current += dt * pace;
      }

      const rawEnergy = isPlaying && getAudioEnergy ? getAudioEnergy() : 0;
      const targetEnergy = isPlaying ? Math.max(0.18, rawEnergy) : 0.05;
      smoothEnergyRef.current += (targetEnergy - smoothEnergyRef.current) * 0.14;

      const samples =
        isPlaying && getWaveformSamples ? getWaveformSamples(48) : undefined;

      drawWaveLayer({
        ctx,
        width,
        height,
        style,
        intensity,
        phase: phaseRef.current,
        energy: smoothEnergyRef.current,
        samples,
      });

      if (!compact && !prefersReducedMotion) {
        rafId = requestAnimationFrame(drawFrame);
      }
    };

    rafId = requestAnimationFrame(drawFrame);
    return () => cancelAnimationFrame(rafId);
  }, [style, intensity, isPlaying, speed, compact, getAudioEnergy, getWaveformSamples]);

  if (style === 'off') return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none block w-full ${className}`}
    />
  );
}
