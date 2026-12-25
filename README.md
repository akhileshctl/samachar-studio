# India America Times — Live India & US News Video Studio

Turn live US and Indian news channels into broadcast-ready vertical reels (`9:16`), widescreen YouTube bulletins (`16:9`), and square social videos (`1:1`) directly in the browser.

## Features

- **Live US & India News Wire**: Aggregates real-time RSS feeds from major US channels (**New York Times**, **NBC News**, **CBS News**, **NPR News**, **Google News US**) and Indian channels (**NDTV India**, **Times of India**, **The Hindu**, **Google News India**) with **All / US / India** region switching, topic filters (*Top*, *National*, *Business*, *Tech*, *Sports*, *Entertainment*, *Custom*), search, and custom RSS/Atom feed support.
- **HD Broadcast Video Compositor (`30 FPS`)**: Renders `1080×1920`, `1920×1080`, and `1080×1080` videos using HTML5 Canvas 2D and `MediaRecorder` (`6 Mbps`) with:
  - 4 broadcast themes (*Prime Time Crimson*, *Morning Editorial*, *Bharat Express*, *Tech & Markets*)
  - Dynamic region-aware intro & outro slates (`INDIA AMERICA TIMES`)
  - Ken Burns camera motion (*Zoom In*, *Zoom Out*, *Pan Left*, *Pan Right*)
  - Studio graphic fallbacks for articles without photos
  - Scrolling lower-third `LIVE WIRE` breaking ticker & dual ET / IST broadcast clock
- **Procedural Broadcast Audio & Voiceover**: Synthesizes 4 Web Audio API newsroom music beds plus transition stingers, and supports recording a custom microphone voiceover with automatic music ducking baked into the exported video.
- **Storyboard Editor & Local Persistence**: Auto-build a balanced 4-story US & India bulletin or 1-click single-story Quick Reel, reorder scenes, edit headlines/summaries/durations, upload local images, export broadcast scripts (`.txt`), and save/reload bulletins locally.

## Getting Started

```bash
# Install dependencies (using npm or bun)
npm install

# Start the studio server (default port 8080)
npm start
```

Open `http://localhost:8080` in your browser.

## Project Structure

- `server.js` — Express server providing live US & India RSS feed aggregation, SSRF-safe CORS image proxying (`/api/image-proxy`), and local JSON persistence (`/api/projects`, `/api/feeds`).
- `public/index.html` & `public/css/styles.css` — Responsive 3-column newsroom studio interface.
- `public/js/videoEngine.js` — Canvas 2D broadcast compositor and `MediaRecorder` HD exporter.
- `public/js/audioEngine.js` — Procedural Web Audio broadcast soundtrack and microphone voiceover mixer.
- `public/js/app.js` & `public/js/api.js` — Studio state, storyboard editor, timeline scrubber, and API client.
- `vercel.json` — Vercel native Express framework configuration (`public/` served via CDN, `server.js` as a Vercel Function).

## Deploy on Vercel

1. Open [Clone & Deploy on Vercel](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fakhileshctl%2Fsamachar-studio) (or import `akhileshctl/samachar-studio` at [vercel.com/new](https://vercel.com/new)).
2. Keep the default **Express** settings (no build command or output directory needed) and click **Deploy**.
