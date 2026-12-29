import { drawWaveLayer } from '../components/AudioWaveCanvas';
import { COLOR_GRADE_OPTIONS } from '../data/presets';
import type { CardConfig, CloudPreset, CharacterPreset } from '../types/card';
import { formatTime } from './formatTime';

export interface RenderFrameParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  config: CardConfig;
  character: CharacterPreset;
  cloud: CloudPreset;
  characterImg: HTMLImageElement | null;
  cloudImg: HTMLImageElement | null;
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  bars: number[];
  driftPhase: number;
  wavePhase?: number;
  energy?: number;
  waveformSamples?: number[];
  weatherLine?: string | null;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawTopRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawBottomRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h - radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.closePath();
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  focalY = 0.25
) {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const targetRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight;

  if (imgRatio > targetRatio) {
    sw = img.naturalHeight * targetRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    sh = img.naturalWidth / targetRatio;
    sy = (img.naturalHeight - sh) * focalY;
  }

  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function drawMusicNoteIcon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.translate(cx - size / 2, cy - size / 2);
  const s = size / 24;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 2 * s;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Beamed eighth notes matching clean minimal SVG icon
  ctx.beginPath();
  ctx.moveTo(9 * s, 17.5 * s);
  ctx.lineTo(9 * s, 5.5 * s);
  ctx.lineTo(20 * s, 3.5 * s);
  ctx.lineTo(20 * s, 15.5 * s);
  ctx.stroke();

  // Left note head
  ctx.beginPath();
  ctx.ellipse(6.5 * s, 17.8 * s, 2.8 * s, 2.2 * s, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // Right note head
  ctx.beginPath();
  ctx.ellipse(17.5 * s, 15.8 * s, 2.8 * s, 2.2 * s, -0.25, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function renderCardFrame(params: RenderFrameParams) {
  const {
    ctx,
    width,
    height,
    config,
    cloud,
    characterImg,
    cloudImg,
    currentTime,
    duration,
    isPlaying,
    bars,
    driftPhase,
    wavePhase = driftPhase * 3.2,
    energy = isPlaying ? 0.55 : 0.14,
    waveformSamples,
    weatherLine = null,
  } = params;

  ctx.save();

  const gradeCss =
    COLOR_GRADE_OPTIONS.find((g) => g.id === config.colorGrade)?.cssFilter ?? 'none';

  // 1. Soft Clouds Background
  if (cloudImg) {
    ctx.save();
    const filters: string[] = [];
    if (config.cloudSoftness > 0) {
      filters.push(`blur(${(config.cloudSoftness / 100) * 14}px)`);
    }
    if (gradeCss !== 'none') {
      filters.push(gradeCss);
    }
    if (filters.length > 0) {
      ctx.filter = filters.join(' ');
    }
    const scale = 1.08;
    const offsetX = Math.sin(driftPhase) * width * 0.015;
    const offsetY = Math.cos(driftPhase * 0.7) * height * 0.01;
    const bw = width * scale;
    const bh = height * scale;
    drawImageCover(
      ctx,
      cloudImg,
      (width - bw) / 2 + offsetX,
      (height - bh) / 2 + offsetY,
      bw,
      bh,
      0.5
    );
    ctx.restore();
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, '#5B6A88');
    grad.addColorStop(0.38, '#9595AF');
    grad.addColorStop(0.75, '#D9BCB5');
    grad.addColorStop(1, '#EED9C7');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Soft atmospheric clouds using radial gradients
    const puffs = [
      { x: 0.25, y: 0.24, r: 0.45, color: 'rgba(255,244,232,0.55)' },
      { x: 0.78, y: 0.42, r: 0.42, color: 'rgba(225,212,235,0.45)' },
      { x: 0.44, y: 0.76, r: 0.5, color: 'rgba(255,226,204,0.48)' },
    ];
    puffs.forEach((p) => {
      const rg = ctx.createRadialGradient(
        width * p.x,
        height * p.y,
        0,
        width * p.x,
        height * p.y,
        width * p.r
      );
      rg.addColorStop(0, p.color);
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, width, height);
    });
  }

  // Subtle atmospheric scrim for clean focal separation
  const scrim = ctx.createLinearGradient(0, 0, 0, height);
  scrim.addColorStop(0, 'rgba(10, 12, 18, 0.16)');
  scrim.addColorStop(0.45, 'rgba(10, 12, 18, 0.04)');
  scrim.addColorStop(1, 'rgba(8, 10, 15, 0.34)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, width, height);

  // 2. Optional Top Caption & Live Weather Line
  if (config.showTopCaption && config.topCaptionText.trim()) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    ctx.font = `500 ${Math.round(width * 0.025)}px "Outfit", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = 12;
    ctx.fillText(config.topCaptionText.trim().toLowerCase(), width / 2, height * 0.092);
    ctx.restore();
  }
  if (config.showWeatherOverlay && weatherLine) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.font = `400 ${Math.round(width * 0.02)}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 12;
    ctx.fillText(
      weatherLine,
      width / 2,
      config.showTopCaption && config.topCaptionText.trim()
        ? height * 0.116
        : height * 0.095,
      width * 0.82
    );
    ctx.restore();
  }

  // 3. Card Geometry
  const scaleFactor = config.cardScale / 100;
  const cardWidth = Math.round(width * 0.78 * scaleFactor);
  const cardX = Math.round((width - cardWidth) / 2);
  const cardRadius = Math.round(width * 0.038);

  const portraitHeight = Math.round(cardWidth * 1.08);
  const playerBaseHeight = Math.round(cardWidth * 0.52);
  const gap = config.overlayPlacement === 'split-caption' ? Math.round(height * 0.026) : 0;
  const totalHeight = portraitHeight + playerBaseHeight + gap;
  const floatY = Math.sin(driftPhase * 1.4) * (height * 0.004);
  const cardY = Math.round((height - totalHeight) / 2 + height * 0.012 + floatY);

  const frameBorderWidth =
    config.frameStyle === 'borderless' ? 0 : Math.round(width * 0.011);

  // Drop shadow behind card
  ctx.save();
  ctx.shadowColor = 'rgba(4, 6, 12, 0.42)';
  ctx.shadowBlur = Math.round(width * 0.075);
  ctx.shadowOffsetY = Math.round(width * 0.028);

  if (config.overlayPlacement === 'unified-card') {
    drawRoundedRect(ctx, cardX, cardY, cardWidth, totalHeight, cardRadius);
    ctx.fillStyle =
      config.frameStyle === 'minimal-white' ? '#F8F8FA' : '#08080A';
    ctx.fill();
  } else {
    drawRoundedRect(ctx, cardX, cardY, cardWidth, portraitHeight, cardRadius);
    ctx.fillStyle =
      config.frameStyle === 'minimal-white' ? '#F8F8FA' : '#08080A';
    ctx.fill();

    drawRoundedRect(
      ctx,
      cardX,
      cardY + portraitHeight + gap,
      cardWidth,
      playerBaseHeight,
      cardRadius
    );
    ctx.fillStyle = '#08080A';
    ctx.fill();
  }
  ctx.restore();

  // 4. Portrait Area inside Card
  const imgX = cardX + frameBorderWidth;
  const imgY = cardY + frameBorderWidth;
  const imgW = cardWidth - frameBorderWidth * 2;
  const imgH =
    config.overlayPlacement === 'unified-card'
      ? portraitHeight - frameBorderWidth
      : portraitHeight - frameBorderWidth * 2;
  const innerRadius = Math.max(8, cardRadius - frameBorderWidth);

  ctx.save();
  if (config.overlayPlacement === 'unified-card') {
    drawTopRoundedRect(ctx, imgX, imgY, imgW, imgH, innerRadius);
  } else {
    drawRoundedRect(ctx, imgX, imgY, imgW, imgH, innerRadius);
  }
  ctx.clip();

  if (characterImg) {
    ctx.save();
    if (gradeCss !== 'none') {
      ctx.filter = gradeCss;
    }
    drawImageCover(ctx, characterImg, imgX, imgY, imgW, imgH, 0.22);
    ctx.restore();
  } else {
    const fallbackGrad = ctx.createLinearGradient(imgX, imgY, imgX, imgY + imgH);
    fallbackGrad.addColorStop(0, '#272935');
    fallbackGrad.addColorStop(1, '#121318');
    ctx.fillStyle = fallbackGrad;
    ctx.fillRect(imgX, imgY, imgW, imgH);
  }

  // Subtle bottom fade into black base on unified card
  if (config.overlayPlacement === 'unified-card' && config.frameStyle !== 'minimal-white') {
    const fade = ctx.createLinearGradient(0, imgY + imgH * 0.72, 0, imgY + imgH);
    fade.addColorStop(0, 'rgba(8, 8, 10, 0)');
    fade.addColorStop(1, 'rgba(8, 8, 10, 0.55)');
    ctx.fillStyle = fade;
    ctx.fillRect(imgX, imgY + imgH * 0.72, imgW, imgH * 0.28);
  }

  // Optional Lyric / Mood Quote Overlay on bottom edge of portrait
  if (config.showLyric && config.lyricText.trim()) {
    const lyricFade = ctx.createLinearGradient(0, imgY + imgH * 0.7, 0, imgY + imgH);
    lyricFade.addColorStop(0, 'rgba(0,0,0,0)');
    lyricFade.addColorStop(1, 'rgba(0,0,0,0.68)');
    ctx.fillStyle = lyricFade;
    ctx.fillRect(imgX, imgY + imgH * 0.7, imgW, imgH * 0.3);

    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
    ctx.font = `italic 500 ${Math.round(imgW * 0.044)}px "Cormorant Garamond", Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 12;
    const lyricY =
      config.waveStyle === 'horizon'
        ? imgY + imgH - Math.round(imgH * 0.14)
        : imgY + imgH - Math.round(imgH * 0.055);
    ctx.fillText(config.lyricText.trim(), imgX + imgW / 2, lyricY, imgW * 0.88);
    ctx.restore();
  }

  // Horizon wave along bottom seam of portrait card
  if (config.waveStyle === 'horizon') {
    const waveH = Math.round(imgH * 0.16);
    ctx.save();
    ctx.translate(imgX, imgY + imgH - waveH);
    drawWaveLayer({
      ctx,
      width: imgW,
      height: waveH,
      style: 'horizon',
      intensity: config.waveIntensity,
      phase: wavePhase,
      energy,
      samples: waveformSamples,
    });
    ctx.restore();
  }
  ctx.restore();

  // 5. Matte Black Base with White Musical Note Icon & Music Player UI
  const baseY = cardY + portraitHeight + gap;
  ctx.save();
  if (config.overlayPlacement === 'unified-card') {
    drawBottomRoundedRect(ctx, cardX, baseY, cardWidth, playerBaseHeight, cardRadius);
  } else {
    drawRoundedRect(ctx, cardX, baseY, cardWidth, playerBaseHeight, cardRadius);
  }
  ctx.fillStyle = '#070709';
  ctx.fill();
  ctx.restore();

  // Subtle hairline border around the entire card
  ctx.save();
  ctx.strokeStyle =
    config.frameStyle === 'minimal-white'
      ? 'rgba(255, 255, 255, 0.4)'
      : 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = Math.max(1.5, width * 0.0018);
  if (config.overlayPlacement === 'unified-card') {
    drawRoundedRect(ctx, cardX, cardY, cardWidth, totalHeight, cardRadius);
    ctx.stroke();
  } else {
    drawRoundedRect(ctx, cardX, cardY, cardWidth, portraitHeight, cardRadius);
    ctx.stroke();
    drawRoundedRect(ctx, cardX, baseY, cardWidth, playerBaseHeight, cardRadius);
    ctx.stroke();
  }
  ctx.restore();

  // Inside Black Base Layout
  const padX = Math.round(cardWidth * 0.075);
  const padTop = Math.round(playerBaseHeight * 0.14);
  const contentX = cardX + padX;
  const contentW = cardWidth - padX * 2;

  // White Musical Note Badge on Left of Title Row
  const noteBoxSize = Math.round(cardWidth * 0.115);
  const noteBoxX = contentX;
  const noteBoxY = baseY + padTop;

  ctx.save();
  drawRoundedRect(ctx, noteBoxX, noteBoxY, noteBoxSize, noteBoxSize, Math.round(noteBoxSize * 0.28));
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = Math.max(1, width * 0.0015);
  ctx.stroke();
  drawMusicNoteIcon(
    ctx,
    noteBoxX + noteBoxSize / 2,
    noteBoxY + noteBoxSize / 2,
    noteBoxSize * 0.54,
    '#FFFFFF'
  );
  ctx.restore();

  // Song Title & Artist + Slowed/Reverb Text Overlay
  const textX = noteBoxX + noteBoxSize + Math.round(cardWidth * 0.042);
  const maxTextW = contentW - noteBoxSize - Math.round(cardWidth * 0.18);
  const titleFontFamily =
    config.titleFont === 'editorial'
      ? '"Cormorant Garamond", Georgia, serif'
      : '"Outfit", sans-serif';
  const titleSize = Math.round(
    cardWidth * (config.titleFont === 'editorial' ? 0.068 : 0.055)
  );

  ctx.save();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `${config.titleFont === 'editorial' ? '600' : '600'} ${titleSize}px ${titleFontFamily}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  const displayTitle = config.songTitle.trim() || 'Untitled Track';
  let truncatedTitle = displayTitle;
  while (
    ctx.measureText(truncatedTitle).width > maxTextW &&
    truncatedTitle.length > 3
  ) {
    truncatedTitle = truncatedTitle.slice(0, -1);
  }
  if (truncatedTitle !== displayTitle) truncatedTitle = `${truncatedTitle.trim()}…`;

  ctx.fillText(truncatedTitle, textX, noteBoxY + Math.round(noteBoxSize * 0.04));

  const subSize = Math.round(cardWidth * 0.032);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
  ctx.font = `400 ${subSize}px "Outfit", sans-serif`;
  const subtitleParts = [
    config.artistName.trim(),
    config.versionLabel.trim() ? `(${config.versionLabel.trim()})` : '',
  ].filter(Boolean);
  ctx.fillText(
    subtitleParts.join(' · '),
    textX,
    noteBoxY + Math.round(noteBoxSize * 0.62)
  );
  ctx.restore();

  // Subtle reactive white visualizer bars on right of title row
  if (config.showVisualizer) {
    const barCount = 5;
    const barW = Math.max(3, Math.round(cardWidth * 0.008));
    const barGap = Math.max(3, Math.round(cardWidth * 0.008));
    const maxBarH = Math.round(noteBoxSize * 0.52);
    const startX = cardX + cardWidth - padX - (barCount * barW + (barCount - 1) * barGap);
    const baseLineY = noteBoxY + Math.round(noteBoxSize * 0.78);

    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
    for (let i = 0; i < barCount; i++) {
      const sample = bars[Math.floor((i / barCount) * bars.length)] ?? 0.25;
      const h = Math.max(barW * 1.4, Math.round(maxBarH * sample));
      drawRoundedRect(
        ctx,
        startX + i * (barW + barGap),
        baseLineY - h,
        barW,
        h,
        barW / 2
      );
      ctx.fill();
    }
    ctx.restore();
  }

  const hasInlineWave =
    config.waveStyle === 'ribbon' || config.waveStyle === 'bars';
  if (hasInlineWave) {
    const waveY = noteBoxY + noteBoxSize + Math.round(playerBaseHeight * 0.045);
    const waveH = Math.round(playerBaseHeight * 0.165);
    ctx.save();
    ctx.translate(contentX, waveY);
    drawWaveLayer({
      ctx,
      width: contentW,
      height: waveH,
      style: config.waveStyle,
      intensity: config.waveIntensity,
      phase: wavePhase,
      energy,
      samples: waveformSamples,
    });
    ctx.restore();
  }

  // Progress Scrubber Bar
  const progressY = baseY + Math.round(playerBaseHeight * (hasInlineWave ? 0.62 : 0.53));
  const progressH = Math.max(3, Math.round(width * 0.004));
  const ratio = duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0.34;

  ctx.save();
  drawRoundedRect(ctx, contentX, progressY, contentW, progressH, progressH / 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fill();

  const fillW = Math.max(progressH, Math.round(contentW * ratio));
  drawRoundedRect(ctx, contentX, progressY, fillW, progressH, progressH / 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  // Knob
  ctx.beginPath();
  ctx.arc(contentX + fillW, progressY + progressH / 2, progressH * 1.65, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  // Timestamps
  const timeY = progressY + Math.round(playerBaseHeight * 0.065);
  const timeFontSize = Math.round(cardWidth * 0.027);
  ctx.save();
  ctx.font = `400 ${timeFontSize}px "JetBrains Mono", monospace`;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText(formatTime(currentTime), contentX, timeY);
  ctx.textAlign = 'right';
  ctx.fillText(formatTime(duration), contentX + contentW, timeY);
  ctx.restore();

  // Player Transport Controls (Prev, Play/Pause, Next)
  const controlsY = baseY + Math.round(playerBaseHeight * 0.8);
  const centerX = cardX + cardWidth / 2;
  const playR = Math.round(cardWidth * 0.056);

  // White Play/Pause Circle
  ctx.save();
  ctx.beginPath();
  ctx.arc(centerX, controlsY, playR, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  ctx.fillStyle = '#070709';
  if (isPlaying) {
    const pw = Math.round(playR * 0.22);
    const ph = Math.round(playR * 0.72);
    const pgap = Math.round(playR * 0.22);
    ctx.fillRect(centerX - pgap / 2 - pw, controlsY - ph / 2, pw, ph);
    ctx.fillRect(centerX + pgap / 2, controlsY - ph / 2, pw, ph);
  } else {
    const tri = playR * 0.42;
    ctx.beginPath();
    ctx.moveTo(centerX - tri * 0.65, controlsY - tri);
    ctx.lineTo(centerX + tri * 1.05, controlsY);
    ctx.lineTo(centerX - tri * 0.65, controlsY + tri);
    ctx.closePath();
    ctx.fill();
  }

  // Prev & Next minimal icons
  const skipOffset = Math.round(cardWidth * 0.16);
  const skipSize = Math.round(cardWidth * 0.025);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';

  // Previous
  const prevX = centerX - skipOffset;
  ctx.fillRect(prevX - skipSize * 1.1, controlsY - skipSize * 0.8, Math.max(2, skipSize * 0.24), skipSize * 1.6);
  ctx.beginPath();
  ctx.moveTo(prevX + skipSize * 0.8, controlsY - skipSize * 0.8);
  ctx.lineTo(prevX - skipSize * 0.75, controlsY);
  ctx.lineTo(prevX + skipSize * 0.8, controlsY + skipSize * 0.8);
  ctx.closePath();
  ctx.fill();

  // Next
  const nextX = centerX + skipOffset;
  ctx.fillRect(nextX + skipSize * 0.86, controlsY - skipSize * 0.8, Math.max(2, skipSize * 0.24), skipSize * 1.6);
  ctx.beginPath();
  ctx.moveTo(nextX - skipSize * 0.8, controlsY - skipSize * 0.8);
  ctx.lineTo(nextX + skipSize * 0.75, controlsY);
  ctx.lineTo(nextX - skipSize * 0.8, controlsY + skipSize * 0.8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Subtle film grain specks on canvas export
  if (config.filmGrain > 0) {
    ctx.save();
    ctx.globalAlpha = (config.filmGrain / 100) * 0.09;
    ctx.fillStyle = '#FFFFFF';
    const step = Math.max(12, Math.round(width / 80));
    for (let gx = 0; gx < width; gx += step) {
      for (let gy = 0; gy < height; gy += step) {
        if (((gx * 73 + gy * 37) % 11) === 0) {
          ctx.fillRect(gx, gy, 2, 2);
        }
      }
    }
    ctx.restore();
  }

  ctx.restore();
}

export async function exportCardAsPng(options: {
  config: CardConfig;
  character: CharacterPreset;
  cloud: CloudPreset;
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  bars: number[];
  weatherLine?: string | null;
}) {
  const width = 1080;
  const height = 1920;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const charSrc = options.config.customCharacterUrl || options.character.src;
  const cloudSrc = options.config.customCloudUrl || options.cloud.src;

  const [characterImg, cloudImg] = await Promise.all([
    charSrc ? loadImage(charSrc) : Promise.resolve(null),
    cloudSrc ? loadImage(cloudSrc) : Promise.resolve(null),
  ]);

  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }

  renderCardFrame({
    ctx,
    width,
    height,
    config: options.config,
    character: options.character,
    cloud: options.cloud,
    characterImg,
    cloudImg,
    currentTime: options.currentTime,
    duration: options.duration,
    isPlaying: options.isPlaying,
    bars: options.bars,
    driftPhase: 0.4,
    weatherLine: options.weatherLine,
  });

  const dataUrl = canvas.toDataURL('image/png', 1.0);
  const link = document.createElement('a');
  const safeName = (options.config.songTitle || 'kumo-tape-card')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  link.download = `${safeName || 'kumo-tape'}-9x16.png`;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function recordCardVideoClip(options: {
  config: CardConfig;
  character: CharacterPreset;
  cloud: CloudPreset;
  durationSec: number;
  getPlaybackState: () => {
    currentTime: number;
    duration: number;
    isPlaying: boolean;
    bars: number[];
    energy?: number;
    waveformSamples?: number[];
  };
  audioStream: MediaStream | null;
  weatherLine?: string | null;
  onProgress: (ratio: number) => void;
}): Promise<boolean> {
  if (typeof MediaRecorder === 'undefined') {
    return false;
  }

  const width = 720;
  const height = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;

  const charSrc = options.config.customCharacterUrl || options.character.src;
  const cloudSrc = options.config.customCloudUrl || options.cloud.src;
  const [characterImg, cloudImg] = await Promise.all([
    charSrc ? loadImage(charSrc) : Promise.resolve(null),
    cloudSrc ? loadImage(cloudSrc) : Promise.resolve(null),
  ]);

  const videoStream = canvas.captureStream(30);
  const combinedTracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
  if (options.audioStream) {
    options.audioStream.getAudioTracks().forEach((track) => combinedTracks.push(track));
  }
  const combinedStream = new MediaStream(combinedTracks);

  const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
    ? 'video/webm;codecs=vp9,opus'
    : MediaRecorder.isTypeSupported('video/webm')
      ? 'video/webm'
      : '';

  const recorder = mimeType
    ? new MediaRecorder(combinedStream, { mimeType, videoBitsPerSecond: 4_500_000 })
    : new MediaRecorder(combinedStream);

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  return new Promise<boolean>((resolve) => {
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType || 'video/webm' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const safeName = (options.config.songTitle || 'kumo-tape-reel')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      link.download = `${safeName || 'kumo-tape'}-slowed-9x16.webm`;
      link.href = url;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      options.onProgress(1);
      resolve(true);
    };

    const startTime = performance.now();
    const totalMs = options.durationSec * 1000;
    recorder.start(200);

    const tick = () => {
      const elapsed = performance.now() - startTime;
      const progress = Math.min(1, elapsed / totalMs);
      options.onProgress(progress);

      const state = options.getPlaybackState();
      renderCardFrame({
        ctx,
        width,
        height,
        config: options.config,
        character: options.character,
        cloud: options.cloud,
        characterImg,
        cloudImg,
        currentTime: state.currentTime,
        duration: state.duration,
        isPlaying: state.isPlaying,
        bars: state.bars,
        driftPhase: (elapsed / 1000) * 0.45,
        wavePhase: (elapsed / 1000) * 1.9,
        energy: state.energy ?? 0.58,
        waveformSamples: state.waveformSamples,
        weatherLine: options.weatherLine,
      });

      if (elapsed < totalMs) {
        requestAnimationFrame(tick);
      } else {
        recorder.stop();
      }
    };

    requestAnimationFrame(tick);
  });
}
