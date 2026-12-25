import { getProxiedImageUrl } from './api.js';

/**
 * HD Broadcast Video Compositor & MediaRecorder Exporter
 * Renders India news storyboards at 30fps with Ken Burns motion, kinetic typography,
 * 4 broadcast themes, lower-third scrolling ticker, and synchronized Web Audio export.
 */

export const ASPECT_SPECS = {
  '9:16': {
    label: '1080 × 1920 · 30 FPS',
    exportW: 1080,
    exportH: 1920,
    previewW: 540,
    previewH: 960
  },
  '16:9': {
    label: '1920 × 1080 · 30 FPS',
    exportW: 1920,
    exportH: 1080,
    previewW: 960,
    previewH: 540
  },
  '1:1': {
    label: '1080 × 1080 · 30 FPS',
    exportW: 1080,
    exportH: 1080,
    previewW: 720,
    previewH: 720
  }
};

export const THEMES = {
  crimson: {
    name: 'Prime Time Crimson',
    bg: '#121215',
    bgGradTop: '#1d1c22',
    bgGradBottom: '#0b0b0d',
    cardBg: 'rgba(18, 18, 22, 0.88)',
    ink: '#f8f7f4',
    inkSub: '#d4cfc7',
    accent: '#d63322',
    accentSecondary: '#f59e0b',
    tickerBg: '#c72c1c',
    tickerInk: '#ffffff',
    badgeBg: '#d63322',
    badgeInk: '#ffffff',
    rule: 'rgba(255,255,255,0.14)',
    light: false
  },
  editorial: {
    name: 'Morning Editorial',
    bg: '#f5f1e8',
    bgGradTop: '#fbf8f2',
    bgGradBottom: '#ebe4d6',
    cardBg: 'rgba(248, 244, 236, 0.94)',
    ink: '#171614',
    inkSub: '#4a463f',
    accent: '#c84b1f',
    accentSecondary: '#166534',
    tickerBg: '#171614',
    tickerInk: '#f8f5ef',
    badgeBg: '#c84b1f',
    badgeInk: '#ffffff',
    rule: 'rgba(23,22,20,0.14)',
    light: true
  },
  bharat: {
    name: 'Bharat Express',
    bg: '#0e1628',
    bgGradTop: '#16233f',
    bgGradBottom: '#090f1d',
    cardBg: 'rgba(14, 22, 40, 0.90)',
    ink: '#f8fafc',
    inkSub: '#cbd5e1',
    accent: '#ea6a1f',
    accentSecondary: '#16a34a',
    tickerBg: '#0a1020',
    tickerInk: '#f8fafc',
    badgeBg: '#ea6a1f',
    badgeInk: '#ffffff',
    rule: 'rgba(255,255,255,0.16)',
    light: false
  },
  markets: {
    name: 'Tech & Markets',
    bg: '#11161d',
    bgGradTop: '#18212b',
    bgGradBottom: '#0b0e13',
    cardBg: 'rgba(17, 22, 29, 0.90)',
    ink: '#f1f5f9',
    inkSub: '#cbd5e1',
    accent: '#10b981',
    accentSecondary: '#f59e0b',
    tickerBg: '#0c2720',
    tickerInk: '#d1fae5',
    badgeBg: '#10b981',
    badgeInk: '#062016',
    rule: 'rgba(255,255,255,0.14)',
    light: false
  }
};

const INTRO_DUR = 2.6;
const OUTRO_DUR = 2.4;

function easeOutCubic(t) {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutQuad(t) {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

function formatIstStamp() {
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).format(new Date()) + ' IST';
  } catch {
    return 'INDIA DESK · IST';
  }
}

function wrapText(ctx, text, maxWidth, maxLines) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = current + ' ' + words[i];
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length === maxLines - 1) {
        // Fit remaining words into final line with ellipsis if needed
        let tail = current;
        for (let j = i + 1; j < words.length; j++) {
          const nextTail = tail + ' ' + words[j];
          if (ctx.measureText(nextTail + '…').width <= maxWidth) {
            tail = nextTail;
          } else {
            tail = tail.replace(/[.,;:\-–]+$/, '') + '…';
            break;
          }
        }
        lines.push(tail);
        return lines;
      }
    }
  }
  lines.push(current);
  return lines;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export class VideoEngine {
  constructor() {
    this.imageCache = new Map(); // rawUrl -> HTMLImageElement | null
    this.activeExportAbort = null;
  }

  buildTimeline(project) {
    const segments = [];
    let cursor = 0;

    if (project.showIntro && project.scenes.length > 0) {
      segments.push({
        type: 'intro',
        label: 'Intro',
        start: cursor,
        end: cursor + INTRO_DUR,
        duration: INTRO_DUR
      });
      cursor += INTRO_DUR;
    }

    project.scenes.forEach((scene, idx) => {
      const dur = Math.max(3, Math.min(12, Number(scene.duration) || 6));
      segments.push({
        type: 'story',
        index: idx,
        sceneId: scene.id,
        label: `Story ${idx + 1}`,
        scene,
        start: cursor,
        end: cursor + dur,
        duration: dur
      });
      cursor += dur;
    });

    if (project.showOutro && project.scenes.length > 0) {
      segments.push({
        type: 'outro',
        label: 'Outro',
        start: cursor,
        end: cursor + OUTRO_DUR,
        duration: OUTRO_DUR
      });
      cursor += OUTRO_DUR;
    }

    return { segments, totalDuration: cursor };
  }

  loadImage(rawUrl) {
    if (!rawUrl) return Promise.resolve(null);
    if (this.imageCache.has(rawUrl)) {
      return Promise.resolve(this.imageCache.get(rawUrl));
    }

    const proxied = getProxiedImageUrl(rawUrl);
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      const timer = setTimeout(() => {
        this.imageCache.set(rawUrl, null);
        resolve(null);
      }, 6500);

      img.onload = () => {
        clearTimeout(timer);
        if (img.naturalWidth > 20 && img.naturalHeight > 20) {
          this.imageCache.set(rawUrl, img);
          resolve(img);
        } else {
          this.imageCache.set(rawUrl, null);
          resolve(null);
        }
      };
      img.onerror = () => {
        clearTimeout(timer);
        this.imageCache.set(rawUrl, null);
        resolve(null);
      };
      img.src = proxied;
    });
  }

  async preloadProjectImages(project, onStep) {
    const urls = [...new Set(project.scenes.map((s) => s.imageUrl).filter(Boolean))];
    let done = 0;
    await Promise.all(
      urls.map(async (u) => {
        await this.loadImage(u);
        done++;
        if (onStep) onStep(done, urls.length);
      })
    );
  }

  drawStudioFallbackGraphic(ctx, x, y, w, h, theme, seedText, localProgress) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    const grad = ctx.createLinearGradient(x, y, x + w, y + h);
    if (theme.light) {
      grad.addColorStop(0, '#e5dccb');
      grad.addColorStop(1, '#cfc2aa');
    } else {
      grad.addColorStop(0, theme.bgGradTop);
      grad.addColorStop(1, theme.bgGradBottom);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);

    // Subtle broadcast meridian globe arcs
    const cx = x + w * (0.68 - localProgress * 0.06);
    const cy = y + h * 0.45;
    const baseR = Math.min(w, h) * 0.48;
    ctx.strokeStyle = theme.light ? 'rgba(23,22,20,0.08)' : 'rgba(255,255,255,0.08)';
    ctx.lineWidth = Math.max(1.5, w * 0.002);

    for (let i = 1; i <= 4; i++) {
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * (i * 0.34), 0, Math.PI * 2);
      ctx.stroke();
    }

    // Accent diagonal broadcast beam
    ctx.fillStyle = theme.accent;
    ctx.globalAlpha = theme.light ? 0.12 : 0.16;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.55, y);
    ctx.lineTo(x + w * 0.85, y);
    ctx.lineTo(x + w * 0.42, y + h);
    ctx.lineTo(x + w * 0.18, y + h);
    ctx.closePath();
    ctx.fill();

    // Subtle watermark label
    ctx.globalAlpha = theme.light ? 0.12 : 0.1;
    ctx.fillStyle = theme.ink;
    ctx.font = `800 ${Math.round(Math.min(w, h) * 0.13)}px "Newsreader", Georgia, serif`;
    ctx.fillText(String(seedText || 'INDIA').toUpperCase().slice(0, 14), x + w * 0.06, y + h * 0.55);

    ctx.restore();
  }

  drawKenBurnsImage(ctx, img, x, y, w, h, motion, progress) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();

    const imgRatio = img.naturalWidth / img.naturalHeight;
    const boxRatio = w / h;
    let drawW, drawH;
    if (imgRatio > boxRatio) {
      drawH = h;
      drawW = h * imgRatio;
    } else {
      drawW = w;
      drawH = w / imgRatio;
    }

    let scale = 1.06;
    let panX = 0;
    let panY = 0;
    const p = easeInOutQuad(progress);

    if (motion === 'zoom-out') {
      scale = 1.15 - p * 0.11;
    } else if (motion === 'pan-left') {
      scale = 1.12;
      panX = (0.04 - p * 0.08) * w;
    } else if (motion === 'pan-right') {
      scale = 1.12;
      panX = (-0.04 + p * 0.08) * w;
    } else {
      // zoom-in default
      scale = 1.02 + p * 0.12;
      panY = -p * 0.015 * h;
    }

    const scaledW = drawW * scale;
    const scaledH = drawH * scale;
    const dx = x + (w - scaledW) / 2 + panX;
    const dy = y + (h - scaledH) / 2 + panY;

    ctx.drawImage(img, dx, dy, scaledW, scaledH);
    ctx.restore();
  }

  drawAccentRule(ctx, x, y, w, h, theme) {
    const primaryW = Math.round(w * 0.65);
    ctx.fillStyle = theme.accent;
    ctx.fillRect(x, y, primaryW, h);
    ctx.fillStyle = theme.accentSecondary;
    ctx.fillRect(x + primaryW, y, w - primaryW, h);
  }

  getEditionLabel(project) {
    const regions = new Set((project.scenes || []).map((s) => s.region).filter(Boolean));
    if (regions.has('us') && regions.has('india')) return 'US & INDIA EDITION';
    if (regions.has('us')) return 'US NEWS EDITION';
    if (regions.has('india')) return 'INDIA NEWS EDITION';
    return 'US & INDIA EDITION';
  }

  drawTicker(ctx, W, H, scale, theme, tickerText, timeSec) {
    const barH = Math.round(58 * scale);
    const y = H - barH;
    const padX = Math.round(24 * scale);

    ctx.fillStyle = theme.tickerBg;
    ctx.fillRect(0, y, W, barH);

    // Subtle top accent hairline
    ctx.fillStyle = theme.accentSecondary;
    ctx.fillRect(0, y, W, Math.max(2, Math.round(3 * scale)));

    // Left "LIVE WIRE" pill
    const tagText = 'LIVE WIRE';
    const tagFont = `700 ${Math.round(20 * scale)}px "Plus Jakarta Sans", sans-serif`;
    ctx.font = tagFont;
    const tagW = Math.round(ctx.measureText(tagText).width + 36 * scale);

    // Scrolling ticker copy
    const cleanCopy = (tickerText || 'INDIA AMERICA TIMES · LIVE US & INDIA NEWS BULLETIN').trim();
    const loopStr = `${cleanCopy}   ◆   ${cleanCopy}   ◆   `;
    ctx.font = `600 ${Math.round(22 * scale)}px "Plus Jakarta Sans", sans-serif`;
    const singleW = ctx.measureText(`${cleanCopy}   ◆   `).width;
    const speedPxPerSec = 115 * scale;
    const offset = singleW > 0 ? (timeSec * speedPxPerSec) % singleW : 0;

    ctx.save();
    ctx.beginPath();
    ctx.rect(tagW, y, W - tagW, barH);
    ctx.clip();

    ctx.fillStyle = theme.tickerInk;
    ctx.textBaseline = 'middle';
    const textY = y + barH / 2 + 1 * scale;
    let cursorX = tagW + padX - offset;
    while (cursorX < W + singleW) {
      ctx.fillText(loopStr, cursorX, textY);
      cursorX += singleW * 2;
    }
    ctx.restore();

    // Draw fixed left tag box above scrolling text
    ctx.fillStyle = theme.accent;
    ctx.fillRect(0, y, tagW, barH);
    ctx.fillStyle = '#ffffff';
    ctx.font = tagFont;
    ctx.textBaseline = 'middle';
    ctx.fillText(tagText, Math.round(18 * scale), y + barH / 2 + 1 * scale);
  }

  drawIntro(ctx, W, H, scale, theme, project, progress) {
    const enter = easeOutCubic(Math.min(1, progress / 0.45));
    const exit = progress > 0.8 ? 1 - easeOutCubic((progress - 0.8) / 0.2) : 1;

    // Background gradient
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, theme.bgGradTop);
    bgGrad.addColorStop(1, theme.bgGradBottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Decorative studio rings
    ctx.save();
    ctx.strokeStyle = theme.rule;
    ctx.lineWidth = Math.max(1.5, 2 * scale);
    ctx.beginPath();
    ctx.arc(W * 0.5, H * 0.48, Math.min(W, H) * (0.34 + progress * 0.04), 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(W * 0.5, H * 0.48, Math.min(W, H) * (0.44 - progress * 0.02), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = enter * exit;
    const slideY = (1 - enter) * 34 * scale;
    const centerX = W / 2;
    const centerY = H * 0.48 + slideY;

    // Animated broadcast accent bar
    const barW = Math.round(160 * scale * enter);
    this.drawAccentRule(ctx, centerX - barW / 2, centerY - 125 * scale, barW, Math.round(7 * scale), theme);

    // Edition label
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = theme.accent;
    ctx.font = `700 ${Math.round(24 * scale)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(this.getEditionLabel(project), centerX, centerY - 82 * scale);

    // Channel Name
    const channel = (project.channelName || 'INDIA AMERICA TIMES').toUpperCase();
    ctx.fillStyle = theme.ink;
    ctx.font = `800 ${Math.round(70 * scale)}px "Newsreader", Georgia, serif`;
    const titleLines = wrapText(ctx, channel, W * 0.84, 2);
    titleLines.forEach((line, idx) => {
      ctx.fillText(line, centerX, centerY + idx * 80 * scale);
    });

    // Bulletin subtitle & count
    const subY = centerY + titleLines.length * 80 * scale + 24 * scale;
    ctx.fillStyle = theme.inkSub;
    ctx.font = `500 ${Math.round(25 * scale)}px "Plus Jakarta Sans", sans-serif`;
    const countLabel = `${project.scenes.length} ${project.scenes.length === 1 ? 'TOP STORY' : 'TOP STORIES'} · ${formatIstStamp()}`;
    ctx.fillText(countLabel, centerX, subY);

    ctx.restore();
    ctx.textAlign = 'left';
  }

  drawOutro(ctx, W, H, scale, theme, project, progress) {
    const enter = easeOutCubic(Math.min(1, progress / 0.4));

    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, theme.bgGradTop);
    bgGrad.addColorStop(1, theme.bgGradBottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.globalAlpha = enter;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const cx = W / 2;
    const cy = H * 0.46 + (1 - enter) * 26 * scale;

    this.drawAccentRule(ctx, cx - 75 * scale, cy - 100 * scale, 150 * scale, Math.round(6 * scale), theme);

    ctx.fillStyle = theme.ink;
    ctx.font = `800 ${Math.round(60 * scale)}px "Newsreader", Georgia, serif`;
    ctx.fillText((project.channelName || 'INDIA AMERICA TIMES').toUpperCase(), cx, cy - 22 * scale);

    ctx.fillStyle = theme.accent;
    ctx.font = `700 ${Math.round(24 * scale)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText('STAY INFORMED · US & INDIA DAILY COVERAGE', cx, cy + 52 * scale);

    const sources = [...new Set(project.scenes.map((s) => s.source).filter(Boolean))].slice(0, 4);
    if (sources.length > 0) {
      ctx.fillStyle = theme.inkSub;
      ctx.font = `500 ${Math.round(20 * scale)}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText(`Reporting credits: ${sources.join(' · ')}`, cx, cy + 114 * scale);
    }

    ctx.restore();
    ctx.textAlign = 'left';
  }

  drawStoryScene(ctx, W, H, scale, theme, project, seg, localProgress, timeSec) {
    const { scene, index } = seg;
    const isPortrait = H > W;
    const isSquare = W === H;
    const tickerH = project.showTicker ? Math.round(58 * scale) : 0;
    const usableH = H - tickerH;

    // Base fill
    ctx.fillStyle = theme.bg;
    ctx.fillRect(0, 0, W, H);

    const img = scene.imageUrl ? this.imageCache.get(scene.imageUrl) : null;
    const enter = easeOutCubic(Math.min(1, localProgress / 0.08));
    const exit = localProgress > 0.93 ? 1 - (localProgress - 0.93) / 0.07 : 1;
    const alpha = Math.max(0.25, Math.min(1, (0.35 + 0.65 * enter) * exit));

    // Layout geometry per aspect ratio
    if (isPortrait || isSquare) {
      const mediaH = Math.round(usableH * (isPortrait ? 0.50 : 0.52));
      if (img) {
        this.drawKenBurnsImage(ctx, img, 0, 0, W, mediaH, scene.motion || 'zoom-in', localProgress);
      } else {
        this.drawStudioFallbackGraphic(ctx, 0, 0, W, mediaH, theme, scene.category || 'INDIA', localProgress);
      }

      // Smooth fade from photo into lower editorial surface
      const fadeGrad = ctx.createLinearGradient(0, mediaH - 160 * scale, 0, mediaH + 4);
      fadeGrad.addColorStop(0, 'rgba(0,0,0,0)');
      fadeGrad.addColorStop(1, theme.bg);
      ctx.fillStyle = fadeGrad;
      ctx.fillRect(0, mediaH - 160 * scale, W, 166 * scale);

      // Top dark scrim for broadcast bug readability
      const topScrim = ctx.createLinearGradient(0, 0, 0, 140 * scale);
      topScrim.addColorStop(0, 'rgba(0,0,0,0.68)');
      topScrim.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = topScrim;
      ctx.fillRect(0, 0, W, 140 * scale);

      // Content block
      const padX = Math.round(56 * scale);
      const contentTop = mediaH - Math.round(16 * scale);
      const contentW = W - padX * 2;

      ctx.save();
      ctx.globalAlpha = alpha;
      const slideY = (1 - enter) * 28 * scale;

      // Category pill + source
      const catLabel = (scene.category || 'INDIA').toUpperCase();
      ctx.font = `700 ${Math.round(21 * scale)}px "Plus Jakarta Sans", sans-serif`;
      const catW = Math.round(ctx.measureText(catLabel).width + 30 * scale);
      const catH = Math.round(38 * scale);

      ctx.fillStyle = theme.badgeBg;
      drawRoundedRect(ctx, padX, contentTop + slideY, catW, catH, 6 * scale);
      ctx.fill();

      ctx.fillStyle = theme.badgeInk;
      ctx.textBaseline = 'middle';
      ctx.fillText(catLabel, padX + 15 * scale, contentTop + slideY + catH / 2 + 1 * scale);

      if (scene.source) {
        ctx.fillStyle = theme.inkSub;
        ctx.font = `600 ${Math.round(21 * scale)}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillText(`VIA ${scene.source.toUpperCase()}`, padX + catW + 18 * scale, contentTop + slideY + catH / 2 + 1 * scale);
      }

      // Headline
      const headSize = isPortrait ? Math.round(54 * scale) : Math.round(46 * scale);
      const headLineH = Math.round(headSize * 1.2);
      ctx.fillStyle = theme.ink;
      ctx.font = `800 ${headSize}px "Newsreader", Georgia, serif`;
      ctx.textBaseline = 'top';
      const headlineLines = wrapText(ctx, scene.title, contentW, isPortrait ? 4 : 3);
      let cursorY = contentTop + catH + Math.round(28 * scale) + slideY;

      headlineLines.forEach((line) => {
        ctx.fillText(line, padX, cursorY);
        cursorY += headLineH;
      });

      // Accent rule
      cursorY += Math.round(14 * scale);
      this.drawAccentRule(ctx, padX, cursorY, Math.round(110 * scale), Math.round(5 * scale), theme);
      cursorY += Math.round(26 * scale);

      // Summary / Narration
      const sumSize = isPortrait ? Math.round(29 * scale) : Math.round(24 * scale);
      const sumLineH = Math.round(sumSize * 1.44);
      ctx.fillStyle = theme.inkSub;
      ctx.font = `500 ${sumSize}px "Plus Jakarta Sans", sans-serif`;
      const availLines = Math.max(2, Math.floor((usableH - cursorY - 40 * scale) / sumLineH));
      const summaryLines = wrapText(ctx, scene.summary, contentW, Math.min(isPortrait ? 5 : 3, availLines));

      summaryLines.forEach((line) => {
        ctx.fillText(line, padX, cursorY);
        cursorY += sumLineH;
      });

      ctx.restore();
    } else {
      // 16:9 WIDESCREEN BROADCAST LAYOUT
      // Full-bleed background visual with crisp broadcast lower-left editorial card
      if (img) {
        this.drawKenBurnsImage(ctx, img, 0, 0, W, usableH, scene.motion || 'zoom-in', localProgress);
      } else {
        this.drawStudioFallbackGraphic(ctx, 0, 0, W, usableH, theme, scene.category || 'WORLD', localProgress);
      }

      // Dramatic side & bottom studio vignette for crystal-clear broadcast legibility
      const scrim = ctx.createLinearGradient(0, 0, W, 0);
      if (theme.light) {
        scrim.addColorStop(0, 'rgba(245, 241, 232, 0.95)');
        scrim.addColorStop(0.56, 'rgba(245, 241, 232, 0.82)');
        scrim.addColorStop(1, 'rgba(245, 241, 232, 0.14)');
      } else {
        scrim.addColorStop(0, 'rgba(12, 13, 18, 0.94)');
        scrim.addColorStop(0.58, 'rgba(12, 13, 18, 0.78)');
        scrim.addColorStop(1, 'rgba(12, 13, 18, 0.18)');
      }
      ctx.fillStyle = scrim;
      ctx.fillRect(0, 0, W, usableH);

      const padX = Math.round(78 * scale);
      const colW = Math.round(W * 0.56);
      const topY = Math.round(160 * scale);

      ctx.save();
      ctx.globalAlpha = alpha;
      const slideX = (1 - enter) * -32 * scale;

      // Category badge + source
      const catLabel = (scene.category || 'NEWS').toUpperCase();
      ctx.font = `700 ${Math.round(20 * scale)}px "Plus Jakarta Sans", sans-serif`;
      const catW = Math.round(ctx.measureText(catLabel).width + 28 * scale);
      const catH = Math.round(36 * scale);

      ctx.fillStyle = theme.badgeBg;
      drawRoundedRect(ctx, padX + slideX, topY, catW, catH, 5 * scale);
      ctx.fill();

      ctx.fillStyle = theme.badgeInk;
      ctx.textBaseline = 'middle';
      ctx.fillText(catLabel, padX + slideX + 14 * scale, topY + catH / 2 + 1 * scale);

      if (scene.source) {
        ctx.fillStyle = theme.inkSub;
        ctx.font = `600 ${Math.round(20 * scale)}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillText(`VIA ${scene.source.toUpperCase()}`, padX + slideX + catW + 16 * scale, topY + catH / 2 + 1 * scale);
      }

      // Headline
      const headSize = Math.round(56 * scale);
      const headLineH = Math.round(headSize * 1.18);
      ctx.fillStyle = theme.ink;
      ctx.font = `800 ${headSize}px "Newsreader", Georgia, serif`;
      ctx.textBaseline = 'top';
      const headlineLines = wrapText(ctx, scene.title, colW, 3);
      let cursorY = topY + catH + Math.round(26 * scale);

      headlineLines.forEach((line) => {
        ctx.fillText(line, padX + slideX, cursorY);
        cursorY += headLineH;
      });

      cursorY += Math.round(18 * scale);
      this.drawAccentRule(ctx, padX + slideX, cursorY, Math.round(120 * scale), Math.round(5 * scale), theme);
      cursorY += Math.round(28 * scale);

      // Summary
      const sumSize = Math.round(26 * scale);
      const sumLineH = Math.round(sumSize * 1.45);
      ctx.fillStyle = theme.inkSub;
      ctx.font = `500 ${sumSize}px "Plus Jakarta Sans", sans-serif`;
      const summaryLines = wrapText(ctx, scene.summary, colW, 4);
      summaryLines.forEach((line) => {
        ctx.fillText(line, padX + slideX, cursorY);
        cursorY += sumLineH;
      });

      ctx.restore();
    }

    // TOP BROADCAST BUG & STORY PROGRESS BAR
    const topPad = Math.round(32 * scale);
    const leftPad = Math.round((isPortrait ? 44 : 64) * scale);

    // Channel pill
    const chLabel = (project.channelName || 'INDIA AMERICA TIMES').toUpperCase();
    ctx.font = `800 ${Math.round(20 * scale)}px "Plus Jakarta Sans", sans-serif`;
    const chW = Math.round(ctx.measureText(chLabel).width + 34 * scale);
    const chH = Math.round(40 * scale);

    ctx.fillStyle = 'rgba(15, 15, 18, 0.78)';
    drawRoundedRect(ctx, leftPad, topPad, chW, chH, 6 * scale);
    ctx.fill();

    // Accent bar on left of channel pill
    ctx.fillStyle = theme.accent;
    ctx.fillRect(leftPad, topPad, Math.round(6 * scale), chH);

    ctx.fillStyle = '#ffffff';
    ctx.textBaseline = 'middle';
    ctx.fillText(chLabel, leftPad + 16 * scale, topPad + chH / 2 + 1 * scale);

    // Story counter on top right
    const counterText = `STORY ${index + 1} / ${project.scenes.length}`;
    ctx.font = `600 ${Math.round(18 * scale)}px "JetBrains Mono", monospace`;
    const counterW = Math.round(ctx.measureText(counterText).width + 26 * scale);
    ctx.fillStyle = 'rgba(15, 15, 18, 0.72)';
    drawRoundedRect(ctx, W - leftPad - counterW, topPad, counterW, chH, 6 * scale);
    ctx.fill();

    ctx.fillStyle = '#f8f7f4';
    ctx.fillText(counterText, W - leftPad - counterW + 13 * scale, topPad + chH / 2 + 1 * scale);

    // Scene segmented progress bar right at very top edge
    const segCount = project.scenes.length;
    const gap = Math.round(6 * scale);
    const barW = (W - leftPad * 2 - gap * (segCount - 1)) / segCount;
    const barY = Math.round(14 * scale);
    const barH = Math.max(3, Math.round(5 * scale));

    for (let i = 0; i < segCount; i++) {
      const bx = leftPad + i * (barW + gap);
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      ctx.fillRect(bx, barY, barW, barH);
      let fillFrac = 0;
      if (i < index) fillFrac = 1;
      else if (i === index) fillFrac = localProgress;
      if (fillFrac > 0) {
        ctx.fillStyle = theme.accent;
        ctx.fillRect(bx, barY, barW * fillFrac, barH);
      }
    }

    // Lower-third scrolling ticker
    if (project.showTicker) {
      this.drawTicker(ctx, W, H, scale, theme, project.tickerText, timeSec);
    }
  }

  renderFrame(canvas, project, timeSec) {
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    const baseRef = W < H ? 1080 : W === H ? 1080 : 1920;
    const scale = W / baseRef;
    const theme = THEMES[project.theme] || THEMES.crimson;

    const { segments, totalDuration } = this.buildTimeline(project);
    if (segments.length === 0 || totalDuration <= 0) {
      ctx.fillStyle = theme.bg;
      ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = theme.inkSub;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${Math.round(34 * scale)}px "Newsreader", Georgia, serif`;
      ctx.fillText('Select US or India news stories to preview your video', W / 2, H / 2);
      ctx.textAlign = 'left';
      return { segment: null, totalDuration: 0 };
    }

    const clampedTime = Math.max(0, Math.min(totalDuration - 0.001, timeSec));
    const seg =
      segments.find((s) => clampedTime >= s.start && clampedTime < s.end) ||
      segments[segments.length - 1];
    const localProgress = Math.max(0, Math.min(1, (clampedTime - seg.start) / seg.duration));

    if (seg.type === 'intro') {
      this.drawIntro(ctx, W, H, scale, theme, project, localProgress);
    } else if (seg.type === 'outro') {
      this.drawOutro(ctx, W, H, scale, theme, project, localProgress);
    } else {
      this.drawStoryScene(ctx, W, H, scale, theme, project, seg, localProgress, clampedTime);
    }

    return { segment: seg, totalDuration };
  }

  pickRecorderMimeType() {
    const candidates = [
      { mime: 'video/mp4;codecs=avc1.42E01E,mp4a.40.2', ext: 'mp4' },
      { mime: 'video/mp4', ext: 'mp4' },
      { mime: 'video/webm;codecs=vp9,opus', ext: 'webm' },
      { mime: 'video/webm;codecs=vp8,opus', ext: 'webm' },
      { mime: 'video/webm', ext: 'webm' }
    ];
    for (const c of candidates) {
      if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(c.mime)) {
        return c;
      }
    }
    return { mime: '', ext: 'webm' };
  }

  cancelExport() {
    if (this.activeExportAbort) {
      this.activeExportAbort();
      this.activeExportAbort = null;
    }
  }

  async exportVideo(project, audioEngine, onProgress) {
    if (typeof MediaRecorder === 'undefined') {
      throw new Error('This browser does not support video recording (MediaRecorder).');
    }

    const { segments, totalDuration } = this.buildTimeline(project);
    if (segments.length === 0 || totalDuration <= 0) {
      throw new Error('Add at least one news scene before exporting.');
    }

    let cancelled = false;
    let rafId = null;
    let recorder = null;
    let exportAudio = null;

    this.activeExportAbort = () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (recorder && recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          // ignore
        }
      }
      if (exportAudio) exportAudio.stop();
    };

    onProgress?.({ phase: 'assets', percent: 4, text: 'Loading HD news imagery…' });
    await this.preloadProjectImages(project, (done, total) => {
      const pct = total > 0 ? Math.round(4 + (done / total) * 10) : 14;
      onProgress?.({ phase: 'assets', percent: pct, text: `Loading imagery (${done}/${total})…` });
    });

    if (cancelled) throw new Error('Render cancelled');

    const spec = ASPECT_SPECS[project.aspectRatio] || ASPECT_SPECS['9:16'];
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = spec.exportW;
    exportCanvas.height = spec.exportH;

    // Render initial frame before capturing stream
    this.renderFrame(exportCanvas, project, 0);

    const videoStream = exportCanvas.captureStream(30);
    const transitionTimes = segments.filter((s) => s.type === 'story').map((s) => s.start);
    exportAudio = audioEngine.createExportAudioStream(
      project.musicTrack,
      totalDuration,
      transitionTimes
    );

    const combinedStream = new MediaStream();
    videoStream.getVideoTracks().forEach((t) => combinedStream.addTrack(t));
    if (exportAudio.stream) {
      exportAudio.stream.getAudioTracks().forEach((t) => combinedStream.addTrack(t));
    }

    const { mime, ext } = this.pickRecorderMimeType();
    const options = {
      videoBitsPerSecond: 6000000,
      audioBitsPerSecond: 128000
    };
    if (mime) options.mimeType = mime;

    const chunks = [];
    recorder = new MediaRecorder(combinedStream, options);

    const recordingDone = new Promise((resolve, reject) => {
      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };
      recorder.onerror = (e) => reject(e.error || new Error('Video encoder error'));
      recorder.onstop = () => {
        if (cancelled) {
          reject(new Error('Render cancelled'));
          return;
        }
        const blob = new Blob(chunks, { type: recorder.mimeType || mime || 'video/webm' });
        resolve(blob);
      };
    });

    recorder.start(250);
    const startWall = performance.now();

    await new Promise((resolve) => {
      const loop = (now) => {
        if (cancelled) {
          resolve();
          return;
        }
        const elapsedSec = (now - startWall) / 1000;
        const t = Math.min(totalDuration, elapsedSec);
        const { segment } = this.renderFrame(exportCanvas, project, t);

        const pct = Math.min(99, Math.round(14 + (t / totalDuration) * 85));
        const segName = segment ? segment.label : 'Finishing';
        onProgress?.({
          phase: 'recording',
          percent: pct,
          elapsedSec: t,
          totalSec: totalDuration,
          text: `Recording ${spec.exportW}×${spec.exportH} · ${segName}…`
        });

        if (elapsedSec >= totalDuration) {
          resolve();
          return;
        }
        rafId = requestAnimationFrame(loop);
      };
      rafId = requestAnimationFrame(loop);
    });

    if (!cancelled && recorder.state !== 'inactive') {
      onProgress?.({ phase: 'finalizing', percent: 99, text: 'Finalizing video file…' });
      recorder.stop();
    }

    const blob = await recordingDone;
    exportAudio.stop();
    videoStream.getTracks().forEach((t) => t.stop());
    this.activeExportAbort = null;

    return {
      blob,
      url: URL.createObjectURL(blob),
      mimeType: blob.type || mime || 'video/webm',
      extension: ext,
      sizeBytes: blob.size,
      durationSec: totalDuration,
      width: spec.exportW,
      height: spec.exportH
    };
  }
}
