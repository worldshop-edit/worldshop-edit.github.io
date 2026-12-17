WorldShop — interactive framework and GEM Lab theme

Deploy the contents of this folder to your static host, keeping index.html
at the site root and preserving the media/ folder and CSS/JS files. Open
the resulting HTTPS URL. No build step, package install, or model service
is required.

For a local preview, serve this folder over HTTP and open that server URL.
Opening index.html directly from Downloads can trigger macOS's request
for Chrome to access the Downloads folder. That operating-system prompt
cannot be suppressed by webpage code. The deployed page loads its assets
from the web host and does not need access to a visitor's Downloads folder.

The Method section contains a four-stage animated explanation with
play/pause, restart, a scrubbable timeline, and a camera-view comparison.
Choose a tab to play one stage. Use Left/Right, Home, and End on the stage
tabs, or use the sliders with a keyboard. Narrow screens support horizontal
diagram scrolling. Reduced-motion preferences disable automatic playback.
The original framework figure remains available below the animation and
is the fallback when JavaScript is disabled.

Video loading:
- All 112 MP4 files are optimized: 152.4 MB reduced to 101.3 MB (33.5%).
- Original dimensions, frame rates, frame counts, and durations are retained.
- H.264 MP4s have their metadata at the start for progressive playback.
- Video sources are attached only when their sections approach the viewport
  or a visitor selects a video. Thumbnail posters provide a lightweight preview.
- The synchronized comparison controls and edit timestamps are preserved.

Files changed or added:
- index.html: integrated walkthrough, branding, and local paper link.
- framework.js / framework.css: animation and accessible controls.
- video-player.js / media/posters/: deferred video loading and preview images.
- theme.css: GEM Lab-inspired page styling.
- fonts.css / media/fonts/: local Newsreader and Inter fonts, with licenses.
- media/gemlab-logo.png: rendered from the supplied logo PDF.
- media/worldshop-paper.pdf: the supplied paper.

All original video and image files are included in media/. To use this
version on your existing static host, copy the contents of this folder.
The source folder in Downloads has not been modified.
