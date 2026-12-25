# Samachar Studio — India News Feed to Broadcast Video Maker

Turn live Indian news RSS feeds into broadcast-ready vertical reels (`9:16`), widescreen YouTube bulletins (`16:9`), and square social videos (`1:1`) directly in the browser.

## Features

- **Live India News Wire**: Aggregates real-time RSS feeds from major Indian publications (NDTV India, Times of India, The Hindu, Google News India) across *All India*, *Top*, *National*, *Business*, *Tech*, *Sports*, and *Entertainment*, plus custom RSS/Atom feed support.
- **HD Broadcast Video Compositor (`30 FPS`)**: Renders `1080×1920`, `1920×1080`, and `1080×1080` videos using HTML5 Canvas 2D and `MediaRecorder` (`6 Mbps`) with:
  - 4 broadcast themes (*Prime Time Crimson*, *Morning Editorial*, *Bharat Express*, *Tech & Markets*)
  - Animated intro & outro slates
  - Ken Burns camera motion (*Zoom In*, *Zoom Out*, *Pan Left*, *Pan Right*)
  - Studio graphic fallbacks for articles without photos
  - Scrolling lower-third breaking news ticker & live IST timestamps
- **Procedural Broadcast Audio & Voiceover**: Synthesizes 4 Web Audio API newsroom music beds plus transition stingers, and supports recording a custom microphone voiceover with automatic music ducking baked into the exported video.
- **Storyboard Editor & Local Persistence**: Auto-build a 4-story India bulletin or 1-click single-story Quick Reel, reorder scenes, edit headlines/summaries/durations, upload local images, export broadcast scripts (`.txt`), and save/reload bulletins locally.

## Getting Started

```bash
# Install dependencies (using npm or bun)
npm install

# Start the studio server (default port 8080)
npm start
```

Open `http://localhost:8080` in your browser.

## Project Structure

- `server.js` — Express server providing live India RSS feed aggregation, SSRF-safe CORS image proxying (`/api/image-proxy`), and local JSON persistence (`/api/projects`, `/api/feeds`).
- `public/index.html` & `public/css/styles.css` — Responsive 3-column newsroom studio interface.
- `public/js/videoEngine.js` — Canvas 2D broadcast compositor and `MediaRecorder` HD exporter.
- `public/js/audioEngine.js` — Procedural Web Audio broadcast soundtrack and microphone voiceover mixer.
- `public/js/app.js` & `public/js/api.js` — Studio state, storyboard editor, timeline scrubber, and API client.
- `vercel.json` — Vercel native Express framework configuration (`public/` served via CDN, `server.js` as a Vercel Function).

## Deploy on Vercel

1. Open [Import on Vercel](https://vercel.com/new/import?s=https%3A%2F%2Fgithub.com%2Fakhileshctl%2Fsamachar-studio) (or go to [vercel.com/new](https://vercel.com/new) and import `akhileshctl/samachar-studio`).
2. Keep the default **Express** settings (no build command or output directory needed) and click **Deploy**.

> Note: On Vercel serverless functions, saved projects and custom feeds are stored in ephemeral `/tmp` storage. For permanent cloud persistence across serverless cold starts, connect a managed database.
