/** Hold the still image until a frame is ready. */
export function mountDecorativeLoop(container, { button, formats, preloadAhead = 0, afterImage } = {}) {
  const video = container.querySelector('video');
  if (!video) return () => {};

  const doc = container.ownerDocument;
  const win = doc.defaultView;
  const motion = win.matchMedia('(prefers-reduced-motion: reduce)');
  const connection = win.navigator.connection;
  const sources = (formats ?? [
    { src: video.dataset.webm, type: 'video/webm; codecs="vp9"' },
    { src: video.dataset.mp4, type: 'video/mp4' },
  ]).filter(({ src, type }) => src && video.canPlayType(type));

  let inView = false;
  let nearby = false;
  let userPaused = false;
  let sourceIndex = 0;
  let loadedIndex = -1;
  let generation = 0;
  let playPending = false;
  let blocked = false;
  let failed = sources.length === 0;
  let suspended = false;
  let destroyed = false;

  // Set the property too: some mobile browsers only use the live muted value.
  video.muted = true;
  video.defaultMuted = true;

  const staticOnly = () => motion.matches || connection?.saveData === true;
  const available = () => !staticOnly() && !blocked && !failed;
  const canLoad = () => !destroyed && !suspended && !doc.hidden && available() && !userPaused
    && (!afterImage || afterImage.complete);
  const canRun = () => inView && canLoad();
  const setState = (state) => { container.dataset.state = state; };

  function pause() {
    generation += 1;
    playPending = false;
    video.pause();
  }

  function releaseSource() {
    pause();
    if (video.hasAttribute('src')) {
      video.removeAttribute('src');
      video.load();
    }
    loadedIndex = -1;
  }

  function nextSource() {
    releaseSource();
    sourceIndex += 1;
    failed = sourceIndex >= sources.length;
    setState(failed ? 'error' : 'poster');
    sync();
  }

  function play() {
    if (playPending || !video.paused) return;
    const attempt = ++generation;
    playPending = true;

    Promise.resolve().then(() => {
      if (attempt !== generation || !canRun()) return;
      return video.play();
    }).then(() => {
      if (attempt !== generation) return;
      playPending = false;
      if (!canRun()) { pause(); return; }
    }).catch((error) => {
      if (attempt !== generation) return;
      playPending = false;
      if (!canRun()) return;
      if (error.name === 'NotSupportedError') { nextSource(); return; }
      // AbortError follows pause/load. A denied autoplay must never hide the
      // poster or trigger speculative loading of the other format.
      if (error.name === 'AbortError') return;
      blocked = true;
      sync();
    });
  }

  function sync() {
    if (destroyed) return;
    if (button) button.hidden = !available() || (loadedIndex < 0 && !inView);
    if (!available()) {
      releaseSource();
      setState(blocked ? 'blocked' : failed ? 'error' : 'poster');
      return;
    }
    if (!canRun()) {
      if (playPending || !video.paused) pause();
      if (container.dataset.state === 'playing') setState('paused');
    }
    if (loadedIndex !== sourceIndex && (inView || nearby) && canLoad()) {
      loadedIndex = sourceIndex;
      setState('loading');
      video.preload = 'auto';
      // Only one src is ever assigned. MP4 is loaded only if WebM is unsupported
      // or fails, never as a second preloaded <source>.
      video.src = sources[sourceIndex].src;
      video.load();
    }
    if (canRun()) play();
  }

  function onError() {
    if (loadedIndex >= 0 && video.error) nextSource();
  }

  function onPlaying() {
    if (!canRun()) { pause(); return; }
    const attempt = generation;
    const reveal = () => {
      if (attempt === generation && canRun() && !video.paused) setState('playing');
    };
    if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(reveal);
    else reveal();
  }

  function onToggle() {
    userPaused = !userPaused;
    button.toggleAttribute('data-paused', userPaused);
    const label = userPaused ? 'Продолжить анимацию' : 'Приостановить анимацию';
    button.setAttribute('aria-label', label);
    button.title = label;
    sync();
  }

  function measureVisibility() {
    const rect = container.getBoundingClientRect();
    inView = rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < win.innerHeight && rect.right > 0 && rect.left < win.innerWidth;
    nearby = preloadAhead > 0 && rect.width > 0 && rect.height > 0
      && rect.bottom > -preloadAhead && rect.top < win.innerHeight + preloadAhead;
    sync();
  }

  function onPageHide() { suspended = true; sync(); }
  function onPageShow() { suspended = false; sync(); }

  const intersection = win.IntersectionObserver ? new win.IntersectionObserver((entries) => {
    inView = entries.some((entry) => entry.isIntersecting && entry.intersectionRatio > 0);
    sync();
  }, { threshold: 0 }) : null;
  const preloader = intersection && preloadAhead ? new win.IntersectionObserver(([entry]) => {
    nearby = entry.isIntersecting;
    sync();
  }, { rootMargin: `${preloadAhead}px 0px` }) : null;

  video.addEventListener('error', onError);
  video.addEventListener('playing', onPlaying);
  doc.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
  connection?.addEventListener('change', sync);
  win.addEventListener('pagehide', onPageHide);
  win.addEventListener('pageshow', onPageShow);
  afterImage?.addEventListener('load', sync);
  afterImage?.addEventListener('error', sync);
  button?.addEventListener('click', onToggle);

  if (intersection) intersection.observe(container);
  else {
    win.addEventListener('scroll', measureVisibility, { passive: true });
    win.addEventListener('resize', measureVisibility);
    measureVisibility();
  }
  preloader?.observe(container);

  return () => {
    destroyed = true;
    releaseSource();
    setState('poster');
    intersection?.disconnect();
    preloader?.disconnect();
    video.removeEventListener('error', onError);
    video.removeEventListener('playing', onPlaying);
    doc.removeEventListener('visibilitychange', sync);
    motion.removeEventListener('change', sync);
    connection?.removeEventListener('change', sync);
    win.removeEventListener('pagehide', onPageHide);
    win.removeEventListener('pageshow', onPageShow);
    afterImage?.removeEventListener('load', sync);
    afterImage?.removeEventListener('error', sync);
    button?.removeEventListener('click', onToggle);
    win.removeEventListener('scroll', measureVisibility);
    win.removeEventListener('resize', measureVisibility);
  };
}
