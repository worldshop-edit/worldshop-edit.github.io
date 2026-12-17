/*
 * Each .group plays its videos frame-synchronized against the first video
 * (the master). A follower with data-fps f plays at rate masterFps / f so all
 * videos advance one generated frame at the same moment; data-offset skips
 * leading frames. Groups play only while on screen and loop together.
 */
const groups = [];

function fmt(t) { return t.toFixed(2) + " s"; }

function makeGroup(el) {
  const masterFps = +el.dataset.masterFps;
  const vids = [...el.querySelectorAll("video")].map(v => ({
    v, fps: +v.dataset.fps, off: +(v.dataset.offset || 0),
  }));
  const master = vids[0].v;
  const ctl = el.nextElementSibling;
  const edits = ctl.nextElementSibling && ctl.nextElementSibling.classList.contains("edits")
    ? ctl.nextElementSibling : null;
  const g = { el, vids, master, masterFps, visible: false, userPaused: false };

  // Keep sources detached until this group approaches the viewport.
  // preload="none" alone is only a browser hint, so data-src is intentional.
  g.load = () => {
    for (const x of vids) {
      if (x.v.dataset.poster && !x.v.getAttribute("poster")) x.v.poster = x.v.dataset.poster;
      if (!x.v.getAttribute("src") && x.v.dataset.src) {
        x.v.preload = "metadata";
        x.v.src = x.v.dataset.src;
        x.v.load();
      }
    }
  };

  ctl.innerHTML = '<button type="button">Play</button>' +
    '<input type="range" min="0" max="1000" value="0" step="1" aria-label="Seek">' +
    '<span class="clock">0.00 s</span>';
  const [btn, slider, clock] = ctl.children;

  const targetTime = (x, frame) => (frame + x.off + 0.5) / x.fps;

  const seek = (x, frame) => {
    const end = Math.max(0, x.v.duration - 0.5 / x.fps);
    x.v.currentTime = Math.min(targetTime(x, frame), end);
  };
  for (const x of vids) {
    x.pendingFrame = null;
    x.v.addEventListener("loadedmetadata", () => {
      if (x.pendingFrame !== null) { seek(x, x.pendingFrame); x.pendingFrame = null; }
      else if (x.off) seek(x, 0);
    });
  }
  g.seekFrame = frame => {
    g.load();
    for (const x of vids) {
      if (x.v.readyState >= 1) seek(x, frame);
      else x.pendingFrame = frame;
    }
  };
  g.play = () => {
    g.load();
    for (const x of vids) {
      x.v.playbackRate = masterFps / x.fps;
      x.v.play().catch(() => {});
    }
    btn.textContent = "Pause";
  };
  g.pause = () => { for (const x of vids) x.v.pause(); btn.textContent = "Play"; };

  btn.onclick = () => {
    if (master.paused) { g.userPaused = false; g.play(); } else { g.userPaused = true; g.pause(); }
  };

  let scrubbing = false;
  slider.oninput = () => {
    scrubbing = true;
    if (!isFinite(master.duration)) return;
    g.seekFrame(Math.floor(slider.value / 1000 * master.duration * masterFps));
  };
  slider.onchange = () => { scrubbing = false; };

  master.addEventListener("ended", () => {
    g.seekFrame(0);
    if (!g.userPaused && g.visible) g.play();
  });
  for (const x of vids.slice(1)) {
    x.v.addEventListener("ended", () => x.v.pause());
  }

  if (edits) {
    const fps = +edits.dataset.fps;
    edits.querySelectorAll("button").forEach(b => {
      const f = +b.dataset.frame;
      b.querySelector(".t").textContent = fmt(f / fps);
      b.onclick = () => {
        g.seekFrame(Math.max(0, f - 12));
        g.userPaused = false;
        g.play();
      };
    });
  }

  g.tick = () => {
    if (!isFinite(master.duration)) return;
    const t = master.currentTime;
    if (!scrubbing) slider.value = Math.round(t / master.duration * 1000);
    clock.textContent = fmt(t);
    if (edits) {
      edits.querySelectorAll("button").forEach(b => {
        b.classList.toggle("done", t * masterFps >= +b.dataset.frame);
      });
    }
    if (master.paused || master.seeking) return;
    const frame = t * masterFps;
    for (const x of vids.slice(1)) {
      if (x.v.seeking || x.v.ended) continue;
      const base = masterFps / x.fps;
      const drift = x.v.currentTime - targetTime(x, frame);
      if (Math.abs(drift) > 0.25) {
        x.v.currentTime = targetTime(x, frame);
      } else {
        // Gentle rate correction avoids visible seeks for small drift.
        x.v.playbackRate = base * (1 - Math.max(-0.1, Math.min(0.1, drift * 2)));
      }
    }
  };
  return g;
}

document.querySelectorAll(".group").forEach(el => groups.push(makeGroup(el)));

const io = new IntersectionObserver(entries => {
  for (const e of entries) {
    const g = groups.find(g => g.el === e.target);
    g.visible = e.isIntersecting;
    if (g.visible && !g.userPaused) g.play(); else g.pause();
  }
}, { threshold: 0.25 });
groups.forEach(g => io.observe(g.el));

// Warm only nearby groups; fast-start MP4s expose metadata at the file start.
const warmup = new IntersectionObserver(entries => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    groups.find(g => g.el === e.target).load();
    warmup.unobserve(e.target);
  }
}, { rootMargin: "250px 0px", threshold: 0 });
groups.forEach(g => warmup.observe(g.el));

(function loop() { groups.forEach(g => g.tick()); requestAnimationFrame(loop); })();

// Gallery: swap the sources of one synced pair.
document.querySelectorAll('.gallery').forEach(gal => {
  const gEl = gal.querySelector('.group');
  const g = groups.find(x => x.el === gEl);
  const vids = gEl.querySelectorAll('video');
  const now = gal.querySelector('.gal-now');
  const items = gal.querySelectorAll('.gal-item');
  let selection = 0;
  function select(btn) {
    const request = ++selection;
    items.forEach(b => b.classList.toggle('on', b === btn));
    now.innerHTML = '<b>' + btn.dataset.scene + '</b> <span class="q">' + btn.dataset.q + '</span>';
    g.pause();
    const sources = [btn.dataset.a, btn.dataset.b];
    let n = 0;
    vids.forEach((v, i) => {
      v.dataset.src = sources[i];
      v.dataset.poster = sources[i].replace('media/', 'media/posters/').replace(/\.mp4$/, '.jpg');
      v.poster = v.dataset.poster;
      v.preload = 'metadata';
      v.src = sources[i];
      v.addEventListener('loadedmetadata', () => {
        if (request !== selection) return;
        if (++n === vids.length) { g.seekFrame(0); g.userPaused = false; if (g.visible) g.play(); }
      }, { once: true });
      v.load();
    });
  }
  items.forEach(b => b.addEventListener('click', () => select(b)));
  items[0].classList.add('on');
  gal.querySelectorAll('.gal-tabs button').forEach(t => t.addEventListener('click', () => {
    gal.querySelectorAll('.gal-tabs button').forEach(x => x.classList.toggle('on', x === t));
    gal.querySelectorAll('.gal-strip').forEach(st => st.hidden = st.dataset.kind !== t.dataset.kind);
    select(gal.querySelector('.gal-strip[data-kind="' + t.dataset.kind + '"] .gal-item'));
  }));
});
