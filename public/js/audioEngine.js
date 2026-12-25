/**
 * Procedural Broadcast Newsroom Audio Engine + Voiceover Mixer
 * Synthesizes clean newsroom music beds via Web Audio API and mixes optional
 * recorded voiceover tracks for both live preview and MediaRecorder video export.
 */

const TRACK_CONFIGS = {
  breaking: {
    bpm: 124,
    rootHz: 146.83, // D3
    bassPattern: [0, 0, 7, 0, 5, 0, 3, 2],
    arpNotes: [12, 19, 15, 19, 12, 17, 15, 14],
    padIntervals: [0, 7, 15],
    bright: true
  },
  primetime: {
    bpm: 102,
    rootHz: 130.81, // C3
    bassPattern: [0, -1, 0, 7, 5, -1, 3, 7],
    arpNotes: [12, 16, 19, 24, 19, 16, 14, 19],
    padIntervals: [0, 7, 12, 16],
    bright: false
  },
  morning: {
    bpm: 96,
    rootHz: 146.83, // D3 (Raga-inspired Bhupali pentatonic: 0, 2, 4, 7, 9, 12)
    bassPattern: [0, -1, 7, -1, 0, -1, 7, 4],
    arpNotes: [12, 14, 16, 19, 21, 19, 16, 14],
    padIntervals: [0, 7, 14],
    bright: false
  },
  tech: {
    bpm: 112,
    rootHz: 164.81, // E3
    bassPattern: [0, 0, 12, 0, 7, 0, 10, 7],
    arpNotes: [12, 15, 19, 22, 19, 15, 14, 19],
    padIntervals: [0, 7, 10],
    bright: true
  }
};

function semitoneToHz(rootHz, semitones) {
  return rootHz * Math.pow(2, semitones / 12);
}

function scheduleBeat(ctx, dest, time, stepIndex, cfg) {
  const stepDur = 60 / cfg.bpm / 2; // 8th-note steps

  // Soft muted bass pulse
  const bassSemi = cfg.bassPattern[stepIndex % cfg.bassPattern.length];
  if (bassSemi >= 0) {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(semitoneToHz(cfg.rootHz, bassSemi), time);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cfg.bright ? 480 : 340, time);

    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(0.24, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + stepDur * 0.9);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(dest);
    osc.start(time);
    osc.stop(time + stepDur);
  }

  // Newsroom arpeggio / marimba motif
  const arpSemi = cfg.arpNotes[stepIndex % cfg.arpNotes.length];
  if (stepIndex % 2 === 0 || cfg.bright) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = cfg.bright ? 'sine' : 'triangle';
    const freq = semitoneToHz(cfg.rootHz, arpSemi);
    osc.frequency.setValueAtTime(freq, time);

    const amp = stepIndex % 4 === 0 ? 0.11 : 0.065;
    gain.gain.setValueAtTime(0.0001, time);
    gain.gain.linearRampToValueAtTime(amp, time + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + stepDur * 1.15);

    osc.connect(gain);
    gain.connect(dest);
    osc.start(time);
    osc.stop(time + stepDur * 1.2);
  }

  // Subtle tick percussion (newsroom clock feel)
  if (cfg.bright || stepIndex % 2 === 0) {
    const bufferSize = Math.floor(ctx.sampleRate * 0.025);
    const noiseBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(stepIndex % 4 === 0 ? 3200 : 5800, time);
    const g = ctx.createGain();
    g.gain.setValueAtTime(stepIndex % 4 === 0 ? 0.045 : 0.022, time);

    noise.connect(hp);
    hp.connect(g);
    g.connect(dest);
    noise.start(time);
  }

  // Warm chord pad every 8 steps (1 bar)
  if (stepIndex % 8 === 0) {
    const barDur = stepDur * 8;
    for (const interval of cfg.padIntervals) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(semitoneToHz(cfg.rootHz, interval + 12), time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, time);

      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(0.04, time + 0.25);
      gain.gain.setValueAtTime(0.036, time + barDur - 0.3);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + barDur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(dest);
      osc.start(time);
      osc.stop(time + barDur + 0.05);
    }
  }
}

function scheduleStinger(ctx, dest, time) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(523.25, time); // C5
  osc.frequency.exponentialRampToValueAtTime(783.99, time + 0.14); // G5
  gain.gain.setValueAtTime(0.0001, time);
  gain.gain.linearRampToValueAtTime(0.11, time + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.35);

  osc.connect(gain);
  gain.connect(dest);
  osc.start(time);
  osc.stop(time + 0.38);
}

export class AudioEngine {
  constructor() {
    this.previewCtx = null;
    this.previewTimer = null;
    this.previewMaster = null;
    this.previewVoiceNode = null;
    this.muted = false;
    this.volume = 0.45;

    // Voiceover recording state
    this.mediaRecorder = null;
    this.recordedChunks = [];
    this.voiceoverBuffer = null;
    this.voiceoverDuration = 0;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.previewMaster && this.previewCtx) {
      const target = muted ? 0 : this.getEffectiveMusicGain();
      this.previewMaster.gain.setTargetAtTime(target, this.previewCtx.currentTime, 0.04);
    }
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.previewMaster && this.previewCtx && !this.muted) {
      this.previewMaster.gain.setTargetAtTime(this.getEffectiveMusicGain(), this.previewCtx.currentTime, 0.04);
    }
  }

  getEffectiveMusicGain() {
    // Duck music slightly when custom voiceover is present
    const duck = this.voiceoverBuffer ? 0.45 : 1.0;
    return this.volume * duck;
  }

  startPreview(trackId, startOffsetSec = 0) {
    this.stopPreview();
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.previewCtx = ctx;

    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : this.getEffectiveMusicGain();
    master.connect(ctx.destination);
    this.previewMaster = master;

    // Play voiceover if recorded
    if (this.voiceoverBuffer && startOffsetSec < this.voiceoverBuffer.duration) {
      const voSrc = ctx.createBufferSource();
      voSrc.buffer = this.voiceoverBuffer;
      const voGain = ctx.createGain();
      voGain.gain.value = this.muted ? 0 : 0.95;
      voSrc.connect(voGain);
      voGain.connect(ctx.destination);
      voSrc.start(ctx.currentTime, Math.max(0, startOffsetSec));
      this.previewVoiceNode = voSrc;
    }

    const cfg = TRACK_CONFIGS[trackId];
    if (!cfg) return;

    const stepDur = 60 / cfg.bpm / 2;
    let stepIndex = Math.floor(startOffsetSec / stepDur);
    let nextNoteTime = ctx.currentTime + 0.05;

    const scheduleAhead = () => {
      if (!this.previewCtx) return;
      while (nextNoteTime < ctx.currentTime + 0.35) {
        scheduleBeat(ctx, master, nextNoteTime, stepIndex, cfg);
        nextNoteTime += stepDur;
        stepIndex++;
      }
    };

    scheduleAhead();
    this.previewTimer = window.setInterval(scheduleAhead, 100);
  }

  stopPreview() {
    if (this.previewTimer) {
      clearInterval(this.previewTimer);
      this.previewTimer = null;
    }
    if (this.previewVoiceNode) {
      try {
        this.previewVoiceNode.stop();
      } catch {
        // ignore
      }
      this.previewVoiceNode = null;
    }
    if (this.previewCtx) {
      try {
        this.previewCtx.close();
      } catch {
        // ignore
      }
      this.previewCtx = null;
      this.previewMaster = null;
    }
  }

  /**
   * Creates a live MediaStream containing the synthesized newsroom soundtrack,
   * scene transition stingers, and optional recorded voiceover for MediaRecorder.
   */
  createExportAudioStream(trackId, durationSec, sceneTransitionTimes = []) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return { stream: null, stop: () => {} };

    const ctx = new AudioCtx();
    const dest = ctx.createMediaStreamDestination();
    const musicGain = ctx.createGain();
    musicGain.gain.setValueAtTime(this.getEffectiveMusicGain(), ctx.currentTime);

    // Smooth fade out at the very end
    const endTime = ctx.currentTime + Math.max(0.5, durationSec);
    musicGain.gain.setValueAtTime(this.getEffectiveMusicGain(), Math.max(ctx.currentTime, endTime - 0.6));
    musicGain.gain.linearRampToValueAtTime(0.0001, endTime);
    musicGain.connect(dest);

    // Silent keep-alive oscillator so the MediaStream always has active audio frames
    const keepAlive = ctx.createOscillator();
    const keepGain = ctx.createGain();
    keepGain.gain.value = 0.00001;
    keepAlive.connect(keepGain);
    keepGain.connect(dest);
    keepAlive.start(ctx.currentTime);
    keepAlive.stop(endTime + 0.2);

    // Schedule voiceover if available
    if (this.voiceoverBuffer) {
      const voSrc = ctx.createBufferSource();
      voSrc.buffer = this.voiceoverBuffer;
      const voGain = ctx.createGain();
      voGain.gain.value = 0.95;
      voSrc.connect(voGain);
      voGain.connect(dest);
      voSrc.start(ctx.currentTime + 0.05);
    }

    const cfg = TRACK_CONFIGS[trackId];
    let schedulerTimer = null;

    if (cfg && this.volume > 0) {
      const startTime = ctx.currentTime + 0.05;
      for (const t of sceneTransitionTimes) {
        if (t > 0.2 && t < durationSec - 0.3) {
          scheduleStinger(ctx, musicGain, startTime + t);
        }
      }

      const stepDur = 60 / cfg.bpm / 2;
      let stepIndex = 0;
      let nextTime = startTime;

      const tick = () => {
        while (nextTime < ctx.currentTime + 0.5 && nextTime < endTime) {
          scheduleBeat(ctx, musicGain, nextTime, stepIndex, cfg);
          nextTime += stepDur;
          stepIndex++;
        }
      };
      tick();
      schedulerTimer = window.setInterval(tick, 120);
    }

    return {
      stream: dest.stream,
      stop: () => {
        if (schedulerTimer) clearInterval(schedulerTimer);
        try {
          ctx.close();
        } catch {
          // ignore
        }
      }
    };
  }

  async startVoiceoverRecording() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Microphone recording is not available in this browser.');
    }
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    this.recordedChunks = [];
    const mr = new MediaRecorder(stream);
    this.mediaRecorder = mr;

    return new Promise((resolve, reject) => {
      mr.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) this.recordedChunks.push(e.data);
      };
      mr.onerror = (e) => reject(e.error || new Error('Voiceover recording error'));
      mr.onstart = () => resolve(stream);
      mr.start(200);
    });
  }

  async stopVoiceoverRecording() {
    if (!this.mediaRecorder) return null;
    const mr = this.mediaRecorder;
    const stream = mr.stream;

    const blob = await new Promise((resolve) => {
      mr.onstop = () => {
        resolve(new Blob(this.recordedChunks, { type: mr.mimeType || 'audio/webm' }));
      };
      mr.stop();
    });

    stream.getTracks().forEach((t) => t.stop());
    this.mediaRecorder = null;

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    const ctx = new AudioCtx();
    const arrayBuf = await blob.arrayBuffer();
    const decoded = await ctx.decodeAudioData(arrayBuf);
    await ctx.close();

    this.voiceoverBuffer = decoded;
    this.voiceoverDuration = decoded.duration;
    return { duration: decoded.duration };
  }

  clearVoiceover() {
    this.voiceoverBuffer = null;
    this.voiceoverDuration = 0;
  }
}
