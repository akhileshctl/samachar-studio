import {
  fetchNews,
  fetchFeeds,
  addCustomFeed,
  deleteCustomFeed,
  fetchProjects,
  saveProject,
  deleteProject,
  getProxiedImageUrl
} from './api.js';
import { AudioEngine } from './audioEngine.js';
import { VideoEngine, ASPECT_SPECS } from './videoEngine.js';

const audioEngine = new AudioEngine();
const videoEngine = new VideoEngine();

const state = {
  region: 'all',
  category: 'all',
  searchQuery: '',
  articles: [],
  customFeeds: [],
  savedProjects: [],
  selectedSceneId: null,
  isPlaying: false,
  currentTime: 0,
  lastFrameWall: 0,
  lastSpokenSceneId: null,
  speechPreview: false,
  isRecordingVo: false,
  lastExportUrl: null,
  project: {
    id: null,
    title: 'US & India Daily News Bulletin',
    channelName: 'INDIA AMERICA TIMES',
    aspectRatio: '9:16',
    theme: 'crimson',
    musicTrack: 'breaking',
    musicVolume: 0.45,
    tickerText: '',
    showIntro: true,
    showOutro: true,
    showTicker: true,
    scenes: []
  }
};

// DOM References
const el = {
  istClock: document.getElementById('istClock'),
  liveSourceSummary: document.getElementById('liveSourceSummary'),
  projectCountChip: document.getElementById('projectCountChip'),
  newsList: document.getElementById('newsList'),
  regionStrip: document.getElementById('regionStrip'),
  newsSearchInput: document.getElementById('newsSearchInput'),
  categoryStrip: document.getElementById('categoryStrip'),
  btnRefreshFeed: document.getElementById('btnRefreshFeed'),
  btnAddFeed: document.getElementById('btnAddFeed'),
  btnAutoBulletin: document.getElementById('btnAutoBulletin'),
  previewCanvas: document.getElementById('previewCanvas'),
  monitorFrame: document.getElementById('monitorFrame'),
  resolutionBadge: document.getElementById('resolutionBadge'),
  aspectSegmented: document.getElementById('aspectSegmented'),
  themeSwatches: document.getElementById('themeSwatches'),
  btnRestart: document.getElementById('btnRestart'),
  btnPlayPause: document.getElementById('btnPlayPause'),
  iconPlay: document.getElementById('iconPlay'),
  iconPause: document.getElementById('iconPause'),
  btnToggleMute: document.getElementById('btnToggleMute'),
  iconVolOn: document.getElementById('iconVolOn'),
  iconVolOff: document.getElementById('iconVolOff'),
  chkSpeechPreview: document.getElementById('chkSpeechPreview'),
  timecodeDisplay: document.getElementById('timecodeDisplay'),
  timelineScrubber: document.getElementById('timelineScrubber'),
  timelineSegments: document.getElementById('timelineSegments'),
  btnExportScript: document.getElementById('btnExportScript'),
  btnExportVideo: document.getElementById('btnExportVideo'),
  btnSaveProject: document.getElementById('btnSaveProject'),
  btnOpenProjects: document.getElementById('btnOpenProjects'),
  tabStoryboard: document.getElementById('tabStoryboard'),
  tabSettings: document.getElementById('tabSettings'),
  paneStoryboard: document.getElementById('paneStoryboard'),
  paneSettings: document.getElementById('paneSettings'),
  sceneCountBadge: document.getElementById('sceneCountBadge'),
  sceneQueue: document.getElementById('sceneQueue'),
  sceneEditor: document.getElementById('sceneEditor'),
  editorSceneHeading: document.getElementById('editorSceneHeading'),
  editorSceneDurationLabel: document.getElementById('editorSceneDurationLabel'),
  editHeadline: document.getElementById('editHeadline'),
  editSummary: document.getElementById('editSummary'),
  editCategory: document.getElementById('editCategory'),
  editSource: document.getElementById('editSource'),
  editDuration: document.getElementById('editDuration'),
  editDurationVal: document.getElementById('editDurationVal'),
  editMotion: document.getElementById('editMotion'),
  editImageUrl: document.getElementById('editImageUrl'),
  editImageFile: document.getElementById('editImageFile'),
  btnAddCustomScene: document.getElementById('btnAddCustomScene'),
  btnClearStoryboard: document.getElementById('btnClearStoryboard'),
  settingProjectTitle: document.getElementById('settingProjectTitle'),
  settingChannelName: document.getElementById('settingChannelName'),
  settingShowIntro: document.getElementById('settingShowIntro'),
  settingShowOutro: document.getElementById('settingShowOutro'),
  settingShowTicker: document.getElementById('settingShowTicker'),
  settingTickerText: document.getElementById('settingTickerText'),
  btnFillTicker: document.getElementById('btnFillTicker'),
  settingMusicTrack: document.getElementById('settingMusicTrack'),
  settingMusicVolume: document.getElementById('settingMusicVolume'),
  musicVolumeVal: document.getElementById('musicVolumeVal'),
  btnRecordVoiceover: document.getElementById('btnRecordVoiceover'),
  recDot: document.getElementById('recDot'),
  recLabel: document.getElementById('recLabel'),
  btnClearVoiceover: document.getElementById('btnClearVoiceover'),
  voiceoverStatus: document.getElementById('voiceoverStatus'),
  exportModal: document.getElementById('exportModal'),
  btnCloseExportModal: document.getElementById('btnCloseExportModal'),
  exportProgressView: document.getElementById('exportProgressView'),
  exportStatusText: document.getElementById('exportStatusText'),
  exportProgressBar: document.getElementById('exportProgressBar'),
  exportPercentLabel: document.getElementById('exportPercentLabel'),
  exportTimeLabel: document.getElementById('exportTimeLabel'),
  btnCancelExport: document.getElementById('btnCancelExport'),
  exportResultView: document.getElementById('exportResultView'),
  exportedVideoPlayer: document.getElementById('exportedVideoPlayer'),
  exportMetaRow: document.getElementById('exportMetaRow'),
  btnReExport: document.getElementById('btnReExport'),
  btnDownloadVideo: document.getElementById('btnDownloadVideo'),
  feedModal: document.getElementById('feedModal'),
  btnCloseFeedModal: document.getElementById('btnCloseFeedModal'),
  btnCancelFeedModal: document.getElementById('btnCancelFeedModal'),
  addFeedForm: document.getElementById('addFeedForm'),
  feedNameInput: document.getElementById('feedNameInput'),
  feedUrlInput: document.getElementById('feedUrlInput'),
  feedRegionInput: document.getElementById('feedRegionInput'),
  feedCategoryInput: document.getElementById('feedCategoryInput'),
  feedFormError: document.getElementById('feedFormError'),
  customFeedManageList: document.getElementById('customFeedManageList'),
  btnSubmitFeed: document.getElementById('btnSubmitFeed'),
  projectsDrawer: document.getElementById('projectsDrawer'),
  btnCloseProjects: document.getElementById('btnCloseProjects'),
  projectsList: document.getElementById('projectsList'),
  toastContainer: document.getElementById('toastContainer')
};

function showToast(message, isError = false) {
  const div = document.createElement('div');
  div.className = isError ? 'toast error' : 'toast';
  div.textContent = message;
  el.toastContainer.appendChild(div);
  setTimeout(() => {
    div.remove();
  }, 3400);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatTimecode(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${rem.toFixed(1).padStart(4, '0')}`;
}

function relativeTime(iso) {
  const diffMs = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.round(diffMs / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.round(hrs / 24)}d ago`;
}

function startDualClock() {
  const update = () => {
    try {
      const now = new Date();
      const et = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/New_York',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).format(now);
      const ist = new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      }).format(now);
      el.istClock.textContent = `${et} ET · ${ist} IST`;
    } catch {
      el.istClock.textContent = 'ET · IST LIVE';
    }
  };
  update();
  setInterval(update, 1000);
}

// Convert a news article into a storyboard scene
const MOTION_CYCLE = ['zoom-in', 'pan-left', 'zoom-out', 'pan-right'];
function articleToScene(article, indexHint = 0) {
  return {
    id: `scene-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    articleId: article.id || null,
    region: article.region || 'us',
    title: article.title,
    summary: article.summary || '',
    category: (article.category || 'news').toUpperCase(),
    source: article.source || 'India America Times',
    imageUrl: article.imageUrl || '',
    duration: 6,
    motion: MOTION_CYCLE[indexHint % MOTION_CYCLE.length]
  };
}

function applyCanvasResolution() {
  const spec = ASPECT_SPECS[state.project.aspectRatio] || ASPECT_SPECS['9:16'];
  el.previewCanvas.width = spec.previewW;
  el.previewCanvas.height = spec.previewH;
  el.monitorFrame.dataset.aspect = state.project.aspectRatio;
  el.resolutionBadge.textContent = spec.label;
}

function renderCanvasAtCurrentTime() {
  const { segment, totalDuration } = videoEngine.renderFrame(
    el.previewCanvas,
    state.project,
    state.currentTime
  );
  el.timecodeDisplay.textContent = `${formatTimecode(state.currentTime)} / ${formatTimecode(totalDuration)}`;
  if (totalDuration > 0) {
    el.timelineScrubber.value = String(Math.round((state.currentTime / totalDuration) * 1000));
  } else {
    el.timelineScrubber.value = '0';
  }

  // Highlight active timeline pill
  const pills = el.timelineSegments.querySelectorAll('.timeline-seg-pill');
  pills.forEach((p) => {
    const start = Number(p.dataset.start);
    const end = Number(p.dataset.end);
    const active = state.currentTime >= start && state.currentTime < end;
    p.classList.toggle('active', active);
  });

  // Trigger optional browser Web Speech preview when entering a new story scene
  if (state.isPlaying && state.speechPreview && segment && segment.type === 'story') {
    if (state.lastSpokenSceneId !== segment.sceneId) {
      state.lastSpokenSceneId = segment.sceneId;
      speakScene(segment.scene);
    }
  }
}

function speakScene(scene) {
  if (!('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(`${scene.title}. ${scene.summary}`);
    utter.lang = 'en-IN';
    utter.rate = 1.05;
    window.speechSynthesis.speak(utter);
  } catch {
    // ignore speech errors
  }
}

function stopPlayback() {
  state.isPlaying = false;
  state.lastSpokenSceneId = null;
  audioEngine.stopPreview();
  if ('speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  el.iconPlay.style.display = '';
  el.iconPause.style.display = 'none';
}

function startPlayback() {
  const { totalDuration } = videoEngine.buildTimeline(state.project);
  if (totalDuration <= 0) {
    showToast('Add at least one India news story to preview.');
    return;
  }
  if (state.currentTime >= totalDuration - 0.08) {
    state.currentTime = 0;
  }
  state.isPlaying = true;
  state.lastSpokenSceneId = null;
  state.lastFrameWall = performance.now();
  el.iconPlay.style.display = 'none';
  el.iconPause.style.display = '';

  audioEngine.setVolume(state.project.musicVolume);
  audioEngine.startPreview(state.project.musicTrack, state.currentTime);
  requestAnimationFrame(playbackLoop);
}

function playbackLoop(now) {
  if (!state.isPlaying) return;
  const dt = Math.min(0.1, (now - state.lastFrameWall) / 1000);
  state.lastFrameWall = now;

  const { totalDuration } = videoEngine.buildTimeline(state.project);
  state.currentTime += dt;

  if (state.currentTime >= totalDuration) {
    state.currentTime = totalDuration;
    renderCanvasAtCurrentTime();
    stopPlayback();
    return;
  }

  renderCanvasAtCurrentTime();
  requestAnimationFrame(playbackLoop);
}

function updateTimelineSegments() {
  const { segments, totalDuration } = videoEngine.buildTimeline(state.project);
  el.timelineSegments.innerHTML = '';
  if (segments.length === 0 || totalDuration <= 0) return;

  segments.forEach((seg) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'timeline-seg-pill';
    btn.style.flex = String(seg.duration);
    btn.dataset.start = String(seg.start);
    btn.dataset.end = String(seg.end);
    btn.textContent = seg.label;
    btn.title = `${seg.label} (${seg.duration.toFixed(1)}s)`;
    btn.addEventListener('click', () => {
      state.currentTime = seg.start + Math.min(0.85, seg.duration * 0.25);
      if (seg.sceneId) selectScene(seg.sceneId, false);
      if (state.isPlaying) {
        audioEngine.startPreview(state.project.musicTrack, state.currentTime);
        state.lastSpokenSceneId = null;
      }
      renderCanvasAtCurrentTime();
    });
    el.timelineSegments.appendChild(btn);
  });
}

function syncSettingsUI() {
  el.settingProjectTitle.value = state.project.title;
  el.settingChannelName.value = state.project.channelName;
  el.settingShowIntro.checked = state.project.showIntro;
  el.settingShowOutro.checked = state.project.showOutro;
  el.settingShowTicker.checked = state.project.showTicker;
  el.settingTickerText.value = state.project.tickerText;
  el.settingMusicTrack.value = state.project.musicTrack;
  const pct = Math.round((state.project.musicVolume ?? 0.45) * 100);
  el.settingMusicVolume.value = String(pct);
  el.musicVolumeVal.textContent = String(pct);

  el.aspectSegmented.querySelectorAll('.seg-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.aspect === state.project.aspectRatio);
  });
  el.themeSwatches.querySelectorAll('.swatch-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.theme === state.project.theme);
  });
}

function renderStoryboardQueue() {
  const scenes = state.project.scenes;
  el.sceneCountBadge.textContent = String(scenes.length);

  if (scenes.length === 0) {
    el.sceneQueue.innerHTML =
      '<div class="empty-state compact">Select stories from the India Wire to assemble your video.</div>';
    el.sceneEditor.hidden = true;
    updateTimelineSegments();
    renderCanvasAtCurrentTime();
    return;
  }

  if (!state.selectedSceneId || !scenes.some((s) => s.id === state.selectedSceneId)) {
    state.selectedSceneId = scenes[0].id;
  }

  el.sceneQueue.innerHTML = scenes
    .map(
      (scene, idx) => `
      <div class="scene-item ${scene.id === state.selectedSceneId ? 'selected' : ''}" data-id="${escapeHtml(scene.id)}" role="listitem">
        <span class="scene-num">${idx + 1}</span>
        <div class="scene-item-info">
          <div class="scene-item-title">${escapeHtml(scene.title)}</div>
          <div class="scene-item-meta">
            <span>${escapeHtml(scene.source)}</span>
            <span>${Number(scene.duration).toFixed(1)}s</span>
          </div>
        </div>
        <div class="scene-item-controls">
          <button type="button" class="mini-btn" data-action="up" title="Move earlier" ${idx === 0 ? 'disabled' : ''}>↑</button>
          <button type="button" class="mini-btn" data-action="down" title="Move later" ${idx === scenes.length - 1 ? 'disabled' : ''}>↓</button>
          <button type="button" class="mini-btn danger" data-action="delete" title="Remove scene">×</button>
        </div>
      </div>`
    )
    .join('');

  el.sceneQueue.querySelectorAll('.scene-item').forEach((row) => {
    const id = row.dataset.id;
    row.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (btn) {
        e.stopPropagation();
        const action = btn.dataset.action;
        const idx = state.project.scenes.findIndex((s) => s.id === id);
        if (idx < 0) return;
        if (action === 'up' && idx > 0) {
          const [moved] = state.project.scenes.splice(idx, 1);
          state.project.scenes.splice(idx - 1, 0, moved);
          renderStoryboardQueue();
        } else if (action === 'down' && idx < state.project.scenes.length - 1) {
          const [moved] = state.project.scenes.splice(idx, 1);
          state.project.scenes.splice(idx + 1, 0, moved);
          renderStoryboardQueue();
        } else if (action === 'delete') {
          state.project.scenes.splice(idx, 1);
          renderNewsList();
          renderStoryboardQueue();
        }
        return;
      }
      selectScene(id, true);
    });
  });

  populateSceneEditor();
  updateTimelineSegments();
  renderCanvasAtCurrentTime();
}

function selectScene(sceneId, seekToScene = true) {
  state.selectedSceneId = sceneId;
  el.sceneQueue.querySelectorAll('.scene-item').forEach((row) => {
    row.classList.toggle('selected', row.dataset.id === sceneId);
  });
  populateSceneEditor();

  if (seekToScene) {
    const { segments } = videoEngine.buildTimeline(state.project);
    const seg = segments.find((s) => s.sceneId === sceneId);
    if (seg) {
      state.currentTime = seg.start + Math.min(0.6, seg.duration * 0.2);
      renderCanvasAtCurrentTime();
    }
  }
}

function populateSceneEditor() {
  const idx = state.project.scenes.findIndex((s) => s.id === state.selectedSceneId);
  if (idx < 0) {
    el.sceneEditor.hidden = true;
    return;
  }
  const scene = state.project.scenes[idx];
  el.sceneEditor.hidden = false;
  el.editorSceneHeading.textContent = `Scene ${idx + 1} Editor`;
  el.editorSceneDurationLabel.textContent = `${Number(scene.duration).toFixed(1)}s`;
  el.editHeadline.value = scene.title || '';
  el.editSummary.value = scene.summary || '';
  el.editCategory.value = scene.category || '';
  el.editSource.value = scene.source || '';
  el.editDuration.value = String(scene.duration || 6);
  el.editDurationVal.textContent = String(scene.duration || 6);
  el.editMotion.value = scene.motion || 'zoom-in';
  el.editImageUrl.value = scene.imageUrl && !scene.imageUrl.startsWith('data:') ? scene.imageUrl : '';
}

function renderNewsList() {
  const queuedIds = new Set(state.project.scenes.map((s) => s.articleId).filter(Boolean));
  if (state.articles.length === 0) {
    el.newsList.innerHTML =
      '<div class="empty-state">No US or India headlines matched your filter. Try another region, category, or refresh.</div>';
    return;
  }

  el.newsList.innerHTML = state.articles
    .map((article) => {
      const isQueued = queuedIds.has(article.id);
      const initials = (article.source || 'US').slice(0, 2).toUpperCase();
      const regionKey = article.region === 'us' ? 'us' : article.region === 'india' ? 'india' : 'custom';
      const regionText = regionKey === 'us' ? 'US' : regionKey === 'india' ? 'INDIA' : 'WIRE';
      const thumbHtml = article.imageUrl
        ? `<img class="news-thumb" src="${escapeHtml(getProxiedImageUrl(article.imageUrl))}" alt="" loading="lazy" onerror="this.style.display='none'" />`
        : `<div class="news-thumb-fallback" aria-hidden="true">${escapeHtml(initials)}</div>`;

      return `
        <article class="news-card ${isQueued ? 'in-queue' : ''}" role="listitem" data-article-id="${escapeHtml(article.id)}">
          <div class="news-card-top">
            ${thumbHtml}
            <div class="news-card-body">
              <div class="news-meta-line">
                <span class="region-pill ${regionKey}">${regionText}</span>
                <span class="news-source-tag">${escapeHtml(article.source)}</span>
                <span>·</span>
                <span>${relativeTime(article.publishedAt)}</span>
              </div>
              <h3 class="news-headline">${escapeHtml(article.title)}</h3>
            </div>
          </div>
          <p class="news-summary">${escapeHtml(article.summary)}</p>
          <div class="news-card-actions">
            <div class="news-action-group">
              <button type="button" class="btn ${isQueued ? 'btn-secondary' : 'btn-primary'} btn-sm" data-news-action="toggle">
                ${isQueued ? '✓ In Video' : '+ Add Scene'}
              </button>
              <button type="button" class="btn btn-subtle btn-sm" data-news-action="quick" title="Create a focused 1-story breaking reel">
                Quick Reel
              </button>
            </div>
            ${article.link ? `<a class="news-link" href="${escapeHtml(article.link)}" target="_blank" rel="noopener noreferrer">Source ↗</a>` : ''}
          </div>
        </article>`;
    })
    .join('');

  el.newsList.querySelectorAll('.news-card').forEach((card) => {
    const articleId = card.dataset.articleId;
    const article = state.articles.find((a) => a.id === articleId);
    if (!article) return;

    card.querySelector('[data-news-action="toggle"]').addEventListener('click', async () => {
      const existingIdx = state.project.scenes.findIndex((s) => s.articleId === article.id);
      if (existingIdx >= 0) {
        state.project.scenes.splice(existingIdx, 1);
        showToast('Removed story from video storyboard');
      } else {
        const scene = articleToScene(article, state.project.scenes.length);
        state.project.scenes.push(scene);
        state.selectedSceneId = scene.id;
        if (scene.imageUrl) {
          videoEngine.loadImage(scene.imageUrl).then(() => renderCanvasAtCurrentTime());
        }
        showToast('Added story to video storyboard');
      }
      renderNewsList();
      renderStoryboardQueue();
    });

    card.querySelector('[data-news-action="quick"]').addEventListener('click', async () => {
      stopPlayback();
      const scene = articleToScene(article, 0);
      scene.duration = 7;
      state.project.id = null;
      state.project.title = article.title.slice(0, 72);
      state.project.scenes = [scene];
      state.selectedSceneId = scene.id;
      state.currentTime = 0;
      if (!state.project.tickerText) {
        fillTickerFromWire();
      }
      syncSettingsUI();
      renderNewsList();
      renderStoryboardQueue();
      if (scene.imageUrl) {
        await videoEngine.loadImage(scene.imageUrl);
      }
      renderCanvasAtCurrentTime();
      startPlayback();
      showToast('Quick breaking reel ready!');
    });
  });
}

function fillTickerFromWire() {
  const headlines = state.articles.slice(0, 8).map((a) => `${a.source.toUpperCase()}: ${a.title}`);
  if (headlines.length > 0) {
    state.project.tickerText = headlines.join('   •   ').slice(0, 495);
    el.settingTickerText.value = state.project.tickerText;
    renderCanvasAtCurrentTime();
  }
}

async function autoBuildBulletin(silent = false) {
  if (state.articles.length === 0) return;
  stopPlayback();

  const withImg = state.articles.filter((a) => a.imageUrl);
  const withoutImg = state.articles.filter((a) => !a.imageUrl);
  const pool = [...withImg, ...withoutImg];

  const picked = [];
  const usedSources = new Set();

  if (state.region === 'all') {
    // Balance 2 US + 2 India visual stories when viewing All Channels
    const usPool = pool.filter((a) => a.region === 'us');
    const inPool = pool.filter((a) => a.region === 'india');
    const pickFrom = (list, limit) => {
      const out = [];
      for (const art of list) {
        if (out.length >= limit) break;
        if (!usedSources.has(art.source) || out.length >= limit - 1) {
          out.push(art);
          usedSources.add(art.source);
        }
      }
      return out;
    };
    const usPicked = pickFrom(usPool, 2);
    const inPicked = pickFrom(inPool, 2);
    for (let i = 0; i < 2; i++) {
      if (usPicked[i]) picked.push(usPicked[i]);
      if (inPicked[i]) picked.push(inPicked[i]);
    }
  }

  for (const art of pool) {
    if (picked.length >= 4) break;
    if (picked.some((p) => p.id === art.id)) continue;
    if (!usedSources.has(art.source) || picked.length >= 2) {
      picked.push(art);
      usedSources.add(art.source);
    }
  }

  const regionTitle =
    state.region === 'us' ? 'US News Bulletin' : state.region === 'india' ? 'India News Bulletin' : 'US & India News Bulletin';
  state.project.id = null;
  state.project.title = `${regionTitle} (${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })})`;
  state.project.scenes = picked.map((art, i) => articleToScene(art, i));
  state.selectedSceneId = state.project.scenes[0]?.id || null;
  state.currentTime = state.project.showIntro ? 3.5 : 0.8;
  fillTickerFromWire();
  syncSettingsUI();
  renderNewsList();
  renderStoryboardQueue();

  await videoEngine.preloadProjectImages(state.project);
  renderCanvasAtCurrentTime();
  if (!silent) {
    showToast(`Built ${state.project.scenes.length}-story ${regionTitle}`);
  }
}

async function loadLiveNews(forceRefresh = false) {
  el.newsList.innerHTML = '<div class="empty-state">Fetching live US &amp; India news channels…</div>';
  try {
    const data = await fetchNews({
      region: state.region,
      category: state.category,
      q: state.searchQuery,
      refresh: forceRefresh
    });
    state.articles = data.articles || [];
    const activeFeeds = (data.feeds || []).filter((f) => f.ok && f.count > 0);
    const usCount = activeFeeds.filter((f) => f.region === 'us').length;
    const inCount = activeFeeds.filter((f) => f.region === 'india').length;
    let channelSummary = `${activeFeeds.length} live channels`;
    if (usCount > 0 && inCount > 0) {
      channelSummary = `${usCount} US & ${inCount} India channels`;
    } else if (usCount > 0) {
      channelSummary = `${usCount} US channels`;
    } else if (inCount > 0) {
      channelSummary = `${inCount} India channels`;
    }
    el.liveSourceSummary.textContent = `${state.articles.length} live stories · ${channelSummary}`;

    renderNewsList();

    // Auto-build initial ready-to-preview bulletin on first load
    if (state.project.scenes.length === 0 && state.articles.length > 0) {
      await autoBuildBulletin(true);
    }
  } catch (err) {
    el.liveSourceSummary.textContent = 'Feed refresh error';
    el.newsList.innerHTML = `<div class="empty-state">Could not load news channels: ${escapeHtml(err.message)}</div>`;
  }
}

async function refreshCustomFeedsList() {
  try {
    const data = await fetchFeeds();
    state.customFeeds = data.custom || [];
    if (state.customFeeds.length === 0) {
      el.customFeedManageList.innerHTML = '';
      return;
    }
    el.customFeedManageList.innerHTML = state.customFeeds
      .map(
        (f) => `
      <div class="custom-feed-row">
        <div>
          <strong>${escapeHtml(f.name)}</strong>
          <div style="color:var(--ink-muted);font-size:11px;word-break:break-all;">${escapeHtml(f.url)}</div>
        </div>
        <button type="button" class="mini-btn danger" data-del-feed="${escapeHtml(f.id)}" title="Remove feed">×</button>
      </div>`
      )
      .join('');

    el.customFeedManageList.querySelectorAll('[data-del-feed]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await deleteCustomFeed(btn.dataset.delFeed);
          await refreshCustomFeedsList();
          loadLiveNews(true);
          showToast('Removed custom RSS feed');
        } catch (err) {
          showToast(err.message, true);
        }
      });
    });
  } catch {
    // ignore
  }
}

async function refreshSavedProjects() {
  try {
    const data = await fetchProjects();
    state.savedProjects = data.projects || [];
    el.projectCountChip.textContent = String(state.savedProjects.length);
    renderProjectsDrawer();
  } catch {
    // ignore
  }
}

function renderProjectsDrawer() {
  if (state.savedProjects.length === 0) {
    el.projectsList.innerHTML =
      '<div class="empty-state">No saved bulletins yet. Click <strong>Save</strong> to store your current video storyboard.</div>';
    return;
  }

  el.projectsList.innerHTML = state.savedProjects
    .map(
      (proj) => `
      <div class="project-card">
        <div class="project-card-title">${escapeHtml(proj.title)}</div>
        <div class="project-card-meta">
          <span>${proj.scenes?.length || 0} scenes</span>
          <span>${escapeHtml(proj.aspectRatio)}</span>
          <span>${escapeHtml(proj.theme)}</span>
        </div>
        <div class="project-card-actions">
          <button type="button" class="btn btn-primary btn-sm" data-load-proj="${escapeHtml(proj.id)}">Load Bulletin</button>
          <button type="button" class="btn btn-ghost btn-sm" data-del-proj="${escapeHtml(proj.id)}">Delete</button>
        </div>
      </div>`
    )
    .join('');

  el.projectsList.querySelectorAll('[data-load-proj]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const found = state.savedProjects.find((p) => p.id === btn.dataset.loadProj);
      if (!found) return;
      stopPlayback();
      state.project = JSON.parse(JSON.stringify(found));
      state.selectedSceneId = state.project.scenes[0]?.id || null;
      state.currentTime = 0;
      applyCanvasResolution();
      syncSettingsUI();
      renderNewsList();
      renderStoryboardQueue();
      el.projectsDrawer.hidden = true;
      await videoEngine.preloadProjectImages(state.project);
      renderCanvasAtCurrentTime();
      showToast(`Loaded "${found.title}"`);
    });
  });

  el.projectsList.querySelectorAll('[data-del-proj]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      try {
        await deleteProject(btn.dataset.delProj);
        await refreshSavedProjects();
        showToast('Deleted saved bulletin');
      } catch (err) {
        showToast(err.message, true);
      }
    });
  });
}

function downloadBroadcastScript() {
  if (state.project.scenes.length === 0) {
    showToast('Add scenes first to export a broadcast script.');
    return;
  }
  const lines = [
    `${state.project.channelName} — ${state.project.title}`,
    `Generated: ${new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST`,
    `Format: ${state.project.aspectRatio} | Theme: ${state.project.theme}`,
    '============================================================',
    ''
  ];
  state.project.scenes.forEach((s, i) => {
    lines.push(`[SCENE ${i + 1} · ${Number(s.duration).toFixed(1)}s · ${s.category} · Source: ${s.source}]`);
    lines.push(`HEADLINE: ${s.title}`);
    lines.push(`NARRATION: ${s.summary}`);
    lines.push('');
  });
  if (state.project.tickerText) {
    lines.push('LOWER-THIRD TICKER:');
    lines.push(state.project.tickerText);
  }
  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${state.project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'india-news'}-script.txt`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  showToast('Downloaded broadcast script (.txt)');
}

async function runVideoExport() {
  if (state.project.scenes.length === 0) {
    showToast('Add at least one news story before exporting a video.', true);
    return;
  }

  stopPlayback();
  el.exportModal.hidden = false;
  el.exportProgressView.hidden = false;
  el.exportResultView.hidden = true;
  el.exportProgressBar.style.width = '2%';
  el.exportPercentLabel.textContent = '2%';
  el.exportTimeLabel.textContent = 'Preparing…';
  el.exportStatusText.textContent = 'Preparing HD studio render…';

  if (state.lastExportUrl) {
    URL.revokeObjectURL(state.lastExportUrl);
    state.lastExportUrl = null;
  }

  try {
    audioEngine.setVolume(state.project.musicVolume);
    const result = await videoEngine.exportVideo(state.project, audioEngine, (prog) => {
      el.exportProgressBar.style.width = `${prog.percent}%`;
      el.exportPercentLabel.textContent = `${prog.percent}%`;
      el.exportStatusText.textContent = prog.text || 'Rendering…';
      if (typeof prog.elapsedSec === 'number' && typeof prog.totalSec === 'number') {
        el.exportTimeLabel.textContent = `${formatTimecode(prog.elapsedSec)} / ${formatTimecode(prog.totalSec)}`;
      }
    });

    state.lastExportUrl = result.url;
    el.exportProgressView.hidden = true;
    el.exportResultView.hidden = false;
    el.exportedVideoPlayer.src = result.url;

    const safeSlug =
      state.project.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 42) || 'india-america-times-video';
    el.btnDownloadVideo.href = result.url;
    el.btnDownloadVideo.download = `${safeSlug}.${result.extension}`;

    const sizeMb = (result.sizeBytes / (1024 * 1024)).toFixed(2);
    el.exportMetaRow.innerHTML = `
      <span>Resolution: ${result.width}×${result.height}</span>
      <span>Duration: ${result.durationSec.toFixed(1)}s</span>
      <span>Size: ${sizeMb} MB</span>
      <span>Format: .${result.extension.toUpperCase()}</span>
    `;
    showToast('HD broadcast video rendered successfully!');
  } catch (err) {
    if (err.message !== 'Render cancelled') {
      showToast(`Export failed: ${err.message}`, true);
    }
    el.exportModal.hidden = true;
  }
}

function wireEvents() {
  // Region switcher (All / US / India)
  el.regionStrip.querySelectorAll('.region-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      el.regionStrip.querySelectorAll('.region-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.region = btn.dataset.region;
      loadLiveNews(false);
    });
  });

  // Category tabs
  el.categoryStrip.querySelectorAll('.cat-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      el.categoryStrip.querySelectorAll('.cat-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.category = btn.dataset.category;
      loadLiveNews(false);
    });
  });

  // Search with debounce
  let searchTimer = null;
  el.newsSearchInput.addEventListener('input', () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.searchQuery = el.newsSearchInput.value.trim();
      loadLiveNews(false);
    }, 280);
  });

  el.btnRefreshFeed.addEventListener('click', () => loadLiveNews(true));
  el.btnAutoBulletin.addEventListener('click', () => autoBuildBulletin(false));

  // Aspect Ratio
  el.aspectSegmented.querySelectorAll('.seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.project.aspectRatio = btn.dataset.aspect;
      applyCanvasResolution();
      syncSettingsUI();
      renderCanvasAtCurrentTime();
    });
  });

  // Broadcast Theme
  el.themeSwatches.querySelectorAll('.swatch-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.project.theme = btn.dataset.theme;
      syncSettingsUI();
      renderCanvasAtCurrentTime();
    });
  });

  // Transport Controls
  el.btnPlayPause.addEventListener('click', () => {
    if (state.isPlaying) stopPlayback();
    else startPlayback();
  });

  el.btnRestart.addEventListener('click', () => {
    state.currentTime = 0;
    state.lastSpokenSceneId = null;
    if (state.isPlaying) {
      audioEngine.startPreview(state.project.musicTrack, 0);
    }
    renderCanvasAtCurrentTime();
  });

  el.btnToggleMute.addEventListener('click', () => {
    const nextMuted = !audioEngine.muted;
    audioEngine.setMuted(nextMuted);
    el.iconVolOn.style.display = nextMuted ? 'none' : '';
    el.iconVolOff.style.display = nextMuted ? '' : 'none';
  });

  el.chkSpeechPreview.addEventListener('change', () => {
    state.speechPreview = el.chkSpeechPreview.checked;
    if (!state.speechPreview && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  });

  el.timelineScrubber.addEventListener('input', () => {
    const { totalDuration } = videoEngine.buildTimeline(state.project);
    if (totalDuration <= 0) return;
    state.currentTime = (Number(el.timelineScrubber.value) / 1000) * totalDuration;
    renderCanvasAtCurrentTime();
  });

  // Inspector Tabs
  [el.tabStoryboard, el.tabSettings].forEach((tab) => {
    tab.addEventListener('click', () => {
      const target = tab.dataset.tab;
      el.tabStoryboard.classList.toggle('active', target === 'storyboard');
      el.tabSettings.classList.toggle('active', target === 'settings');
      el.paneStoryboard.classList.toggle('active', target === 'storyboard');
      el.paneSettings.classList.toggle('active', target === 'settings');
    });
  });

  // Add Custom Story Card
  el.btnAddCustomScene.addEventListener('click', () => {
    const custom = {
      id: `scene-${Date.now()}`,
      articleId: null,
      region: state.region === 'india' ? 'india' : 'us',
      title: 'Breaking Update — India America Times',
      summary: 'Customize this headline, summary, and image to include your own editorial segment.',
      category: 'BREAKING',
      source: state.project.channelName || 'INDIA AMERICA TIMES',
      imageUrl: '',
      duration: 6,
      motion: 'zoom-in'
    };
    state.project.scenes.push(custom);
    state.selectedSceneId = custom.id;
    renderStoryboardQueue();
    selectScene(custom.id, true);
  });

  el.btnClearStoryboard.addEventListener('click', () => {
    stopPlayback();
    state.project.scenes = [];
    state.selectedSceneId = null;
    state.currentTime = 0;
    renderNewsList();
    renderStoryboardQueue();
  });

  // Scene Editor live bindings
  const updateSelectedScene = (updater) => {
    const scene = state.project.scenes.find((s) => s.id === state.selectedSceneId);
    if (!scene) return;
    updater(scene);
    renderStoryboardQueue();
  };

  el.editHeadline.addEventListener('input', () =>
    updateSelectedScene((s) => {
      s.title = el.editHeadline.value;
    })
  );
  el.editSummary.addEventListener('input', () =>
    updateSelectedScene((s) => {
      s.summary = el.editSummary.value;
    })
  );
  el.editCategory.addEventListener('input', () =>
    updateSelectedScene((s) => {
      s.category = el.editCategory.value.toUpperCase();
    })
  );
  el.editSource.addEventListener('input', () =>
    updateSelectedScene((s) => {
      s.source = el.editSource.value;
    })
  );
  el.editDuration.addEventListener('input', () => {
    const val = Number(el.editDuration.value);
    el.editDurationVal.textContent = String(val);
    el.editorSceneDurationLabel.textContent = `${val.toFixed(1)}s`;
    updateSelectedScene((s) => {
      s.duration = val;
    });
  });
  el.editMotion.addEventListener('change', () =>
    updateSelectedScene((s) => {
      s.motion = el.editMotion.value;
    })
  );
  el.editImageUrl.addEventListener('change', async () => {
    const url = el.editImageUrl.value.trim();
    updateSelectedScene((s) => {
      s.imageUrl = url;
    });
    if (url) {
      await videoEngine.loadImage(url);
      renderCanvasAtCurrentTime();
    }
  });
  el.editImageFile.addEventListener('change', () => {
    const file = el.editImageFile.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = String(reader.result || '');
      updateSelectedScene((s) => {
        s.imageUrl = dataUrl;
      });
      await videoEngine.loadImage(dataUrl);
      renderCanvasAtCurrentTime();
      showToast('Scene image uploaded');
    };
    reader.readAsDataURL(file);
    el.editImageFile.value = '';
  });

  // Broadcast & Audio Settings
  el.settingProjectTitle.addEventListener('input', () => {
    state.project.title = el.settingProjectTitle.value;
  });
  el.settingChannelName.addEventListener('input', () => {
    state.project.channelName = el.settingChannelName.value;
    renderCanvasAtCurrentTime();
  });
  el.settingShowIntro.addEventListener('change', () => {
    state.project.showIntro = el.settingShowIntro.checked;
    updateTimelineSegments();
    renderCanvasAtCurrentTime();
  });
  el.settingShowOutro.addEventListener('change', () => {
    state.project.showOutro = el.settingShowOutro.checked;
    updateTimelineSegments();
    renderCanvasAtCurrentTime();
  });
  el.settingShowTicker.addEventListener('change', () => {
    state.project.showTicker = el.settingShowTicker.checked;
    renderCanvasAtCurrentTime();
  });
  el.settingTickerText.addEventListener('input', () => {
    state.project.tickerText = el.settingTickerText.value;
    renderCanvasAtCurrentTime();
  });
  el.btnFillTicker.addEventListener('click', () => {
    fillTickerFromWire();
    showToast('Updated ticker with live US & India headlines');
  });
  el.settingMusicTrack.addEventListener('change', () => {
    state.project.musicTrack = el.settingMusicTrack.value;
    if (state.isPlaying) {
      audioEngine.startPreview(state.project.musicTrack, state.currentTime);
    }
  });
  el.settingMusicVolume.addEventListener('input', () => {
    const pct = Number(el.settingMusicVolume.value);
    el.musicVolumeVal.textContent = String(pct);
    state.project.musicVolume = pct / 100;
    audioEngine.setVolume(state.project.musicVolume);
  });

  // Voiceover Recording
  el.btnRecordVoiceover.addEventListener('click', async () => {
    if (!state.isRecordingVo) {
      try {
        await audioEngine.startVoiceoverRecording();
        state.isRecordingVo = true;
        el.recDot.classList.add('recording');
        el.recLabel.textContent = 'Stop Recording';
        el.voiceoverStatus.textContent = 'Recording microphone…';
      } catch (err) {
        showToast(err.message || 'Microphone permission denied', true);
      }
    } else {
      try {
        const res = await audioEngine.stopVoiceoverRecording();
        state.isRecordingVo = false;
        el.recDot.classList.remove('recording');
        el.recLabel.textContent = 'Re-Record Voiceover';
        el.btnClearVoiceover.hidden = false;
        el.voiceoverStatus.textContent = `Voiceover ready (${res.duration.toFixed(1)}s)`;
        showToast('Voiceover recorded & attached to export');
      } catch (err) {
        state.isRecordingVo = false;
        el.recDot.classList.remove('recording');
        el.recLabel.textContent = 'Record Voiceover';
        showToast('Could not save voiceover', true);
      }
    }
  });

  el.btnClearVoiceover.addEventListener('click', () => {
    audioEngine.clearVoiceover();
    el.btnClearVoiceover.hidden = true;
    el.recLabel.textContent = 'Record Voiceover';
    el.voiceoverStatus.textContent = 'No voiceover recorded';
  });

  // Script & Video Export
  el.btnExportScript.addEventListener('click', downloadBroadcastScript);
  el.btnExportVideo.addEventListener('click', runVideoExport);
  el.btnReExport.addEventListener('click', runVideoExport);
  el.btnCancelExport.addEventListener('click', () => {
    videoEngine.cancelExport();
    el.exportModal.hidden = true;
  });
  el.btnCloseExportModal.addEventListener('click', () => {
    videoEngine.cancelExport();
    el.exportModal.hidden = true;
  });

  // Save & Load Projects
  el.btnSaveProject.addEventListener('click', async () => {
    try {
      const res = await saveProject(state.project);
      state.project.id = res.project.id;
      await refreshSavedProjects();
      showToast(`Saved "${res.project.title}"`);
    } catch (err) {
      showToast(err.message, true);
    }
  });

  el.btnOpenProjects.addEventListener('click', () => {
    el.projectsDrawer.hidden = false;
  });
  el.btnCloseProjects.addEventListener('click', () => {
    el.projectsDrawer.hidden = true;
  });
  el.projectsDrawer.addEventListener('click', (e) => {
    if (e.target === el.projectsDrawer) el.projectsDrawer.hidden = true;
  });

  // Custom RSS Feed Modal
  el.btnAddFeed.addEventListener('click', () => {
    el.feedFormError.hidden = true;
    el.feedModal.hidden = false;
    refreshCustomFeedsList();
  });
  const closeFeedModal = () => {
    el.feedModal.hidden = true;
  };
  el.btnCloseFeedModal.addEventListener('click', closeFeedModal);
  el.btnCancelFeedModal.addEventListener('click', closeFeedModal);
  el.feedModal.addEventListener('click', (e) => {
    if (e.target === el.feedModal) closeFeedModal();
  });

  el.addFeedForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    el.feedFormError.hidden = true;
    el.btnSubmitFeed.disabled = true;
    el.btnSubmitFeed.textContent = 'Verifying RSS…';
    try {
      const res = await addCustomFeed({
        name: el.feedNameInput.value.trim(),
        url: el.feedUrlInput.value.trim(),
        region: el.feedRegionInput.value,
        category: el.feedCategoryInput.value
      });
      el.feedNameInput.value = '';
      el.feedUrlInput.value = '';
      await refreshCustomFeedsList();
      await loadLiveNews(true);
      showToast(`Added "${res.feed.name}" (${res.sampleCount} live stories)`);
      closeFeedModal();
    } catch (err) {
      el.feedFormError.textContent = err.message;
      el.feedFormError.hidden = false;
    } finally {
      el.btnSubmitFeed.disabled = false;
      el.btnSubmitFeed.textContent = 'Verify & Add Feed';
    }
  });
}

// Initialize Studio
async function init() {
  startDualClock();
  applyCanvasResolution();
  syncSettingsUI();
  wireEvents();

  // Wait briefly for web fonts so Newsreader renders crisply on canvas
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => renderCanvasAtCurrentTime());
  }

  await Promise.all([loadLiveNews(false), refreshSavedProjects()]);
}

init();
