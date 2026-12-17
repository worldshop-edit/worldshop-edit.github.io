(() => {
  'use strict';
  const root = document.querySelector('.framework');
  if (!root) return;
  const q = selector => root.querySelector(selector);
  const tabs = [...root.querySelectorAll('.fw-tab')];
  const panels = [...root.querySelectorAll('.fw-panel')];
  const play = q('.fw-play');
  const timeline = q('.fw-timeline');
  const camera = q('.fw-camera input');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const names = ['Panorama construction', 'Panorama editing', 'Memory write-back', 'Resumed rollout'];
  const duration = 6500;
  const total = duration * 4;
  let position = 0;
  let active = -1;
  let playing = false;
  let visible = false;
  let introduced = false;
  let limit = total;
  let raf = 0;
  let lastTime = 0;
  let cameraOverride = null;
  const clamp = value => Math.max(0, Math.min(1, value));
  const ease = value => { const x = clamp(value); return x * x * (3 - 2 * x); };
  const phase = (p, start, end) => ease((p - start) / (end - start));
  const attr = (selector, name, value) => q(selector).setAttribute(name, value);
  const opacity = (selector, value) => { q(selector).style.opacity = value; };

  function updateButton() {
    q('.fw-play-label').textContent = playing ? 'Pause' : position >= total ? 'Replay' : 'Play';
    play.setAttribute('aria-label', playing ? 'Pause walkthrough' : position >= total ? 'Replay walkthrough' : 'Play walkthrough');
    q('.fw-play-icon').setAttribute('d', playing ? 'M2 1h3v10H2zM8 1h3v10H8z' : 'M3 1l8 5-8 5z');
  }

  function render() {
    const step = Math.min(3, Math.floor(position / duration));
    const p = Math.min(1, (position - step * duration) / duration);
    if (step !== active) {
      active = step;
      tabs.forEach((tab, i) => {
        tab.setAttribute('aria-selected', String(i === step));
        tab.tabIndex = i === step ? 0 : -1;
        panels[i].hidden = i !== step;
      });
      q('.fw-count').textContent = `${step + 1} / 4`;
    }
    timeline.value = Math.round(position / total * 1000);
    timeline.setAttribute('aria-valuetext', `${names[step]}, ${Math.round(p * 100)} percent`);
    root.querySelectorAll('.fw-packet').forEach(path => path.setAttribute('stroke-dashoffset', -(p * 2.2 % 1)));

    if (step === 0) {
      const merge = phase(p, .12, .8);
      root.querySelectorAll('[data-build-frame]').forEach((frame, i) => {
        const f = phase(p, .08 + i * .12, .5 + i * .12);
        frame.setAttribute('transform', `translate(${f * 88},${(1 - f) * (i - 1) * 17}) rotate(${(1 - f) * (i - 1) * 5},105,172)`);
        frame.style.opacity = 1 - f * .65;
      });
      attr('#fw-build-clip rect', 'width', 380 * merge);
      opacity('.fw-build-placeholder', 1 - merge);
      opacity('.fw-build-check', phase(p, .78, .94));
    } else if (step === 1) {
      const edit = phase(p, .15, .78);
      attr('#fw-edit-clip rect', 'width', 380 * edit);
      attr('.fw-edit-scan', 'x1', 160 + 380 * edit);
      attr('.fw-edit-scan', 'x2', 160 + 380 * edit);
      opacity('.fw-edit-scan', p > .12 && p < .85 ? .8 : 0);
      opacity('.fw-soft-mask', phase(p, .63, .92));
      opacity('.fw-crystal-ring', phase(p, .6, .83) * .8);
    } else if (step === 2) {
      root.querySelectorAll('[data-memory-edit]').forEach((frame, i) => { frame.style.opacity = phase(p, .08 + i * .13, .32 + i * .13); });
      root.querySelectorAll('[data-latent]').forEach((cell, i) => {
        const changed = p > .58 + i * .09;
        cell.setAttribute('fill', changed ? '#d9f1ee' : '#edf0f3');
        cell.setAttribute('stroke', changed ? '#07868a' : '#a4aeb8');
      });
      opacity('.fw-delta-label', phase(p, .42, .68));
      opacity('.fw-memory-check', phase(p, .78, .96));
    } else {
      const view = cameraOverride === null ? phase(p, .08, .9) : cameraOverride;
      opacity('.fw-rollout-second', view);
      attr('.fw-camera-window', 'x', 87 + view * 83);
      camera.value = Math.round(view * 100);
      q('.fw-camera output').value = `${Math.round(view * 100)}%`;
    }
  }

  function cancelFrame() { cancelAnimationFrame(raf); raf = 0; lastTime = 0; }
  function tick(now) {
    raf = 0;
    if (!playing || !visible || document.hidden) { lastTime = 0; return; }
    if (lastTime) position = Math.min(limit, position + Math.min(now - lastTime, 100));
    lastTime = now;
    render();
    if (position >= limit) { playing = false; lastTime = 0; updateButton(); return; }
    raf = requestAnimationFrame(tick);
  }
  function schedule() {
    if (playing && visible && !document.hidden && !raf) { lastTime = 0; raf = requestAnimationFrame(tick); }
  }
  function pause() { playing = false; cancelFrame(); updateButton(); }
  function start(end = total) { limit = end; playing = true; cameraOverride = null; introduced = true; updateButton(); schedule(); }
  function selectStep(index) {
    pause();
    introduced = true;
    cameraOverride = null;
    position = index * duration + (motion.matches ? duration - 1 : 0);
    render();
    q('.fw-announcement').textContent = `${names[index]}. ${motion.matches ? 'Animation paused.' : 'Playing selected stage.'}`;
    if (!motion.matches) start(index === 3 ? total : (index + 1) * duration - 1);
  }

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => selectStep(i));
    tab.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowRight') next = (i + 1) % 4;
      else if (event.key === 'ArrowLeft') next = (i + 3) % 4;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = 3;
      else return;
      event.preventDefault();
      tabs[next].focus();
      selectStep(next);
    });
  });
  play.addEventListener('click', () => {
    if (playing) pause();
    else { if (position >= total) position = 0; render(); start(); }
  });
  q('.fw-reset').addEventListener('click', () => {
    pause(); position = 0; cameraOverride = null; introduced = true; render();
    if (!motion.matches) start();
  });
  timeline.addEventListener('input', () => {
    pause(); introduced = true; cameraOverride = null; position = Number(timeline.value) / 1000 * total; render(); updateButton();
  });
  camera.addEventListener('input', () => {
    pause(); introduced = true; cameraOverride = Number(camera.value) / 100; render();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelFrame(); else schedule(); });
  motion.addEventListener('change', () => { if (motion.matches) { pause(); introduced = true; } });

  render(); updateButton();
  root.hidden = false;
  document.querySelector('.fw-original').open = false;
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      visible = entries[0].isIntersecting;
      if (visible) {
        if (!introduced) { introduced = true; if (!motion.matches) start(); }
        schedule();
      } else cancelFrame();
    }, { threshold: .15 });
    observer.observe(root);
  } else { visible = true; }
})();
