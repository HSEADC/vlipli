/** One explicit-play video, with bounded format fallback and cancellable play. */
export function createMotionTransport(video, { canPlay = () => true, onState = () => {} } = {}) {
  let sources = [];
  let sourceIndex = 0;
  let loaded = false;
  let requested = false;
  let pending = false;
  let generation = 0;
  let position = 0;
  let destroyed = false;
  let state = 'idle';

  video.muted = true;
  video.defaultMuted = true;
  video.preload = 'none';
  const emit = (next) => { state = next; onState(next); };

  function pause() {
    generation += 1;
    requested = false;
    pending = false;
    video.pause();
    if (loaded && Number.isFinite(video.currentTime)) position = video.currentTime;
    if (!destroyed && ['loading', 'playing', 'paused'].includes(state)) emit('paused');
  }

  function unload() {
    if (video.hasAttribute('src')) {
      video.removeAttribute('src');
      video.load();
    }
    loaded = false;
  }

  function applyPosition() {
    if (!loaded || !Number.isFinite(video.duration)) return;
    video.currentTime = Math.max(0, Math.min(position, Math.max(0, video.duration - 0.001)));
  }

  function fallback() {
    if (!loaded || destroyed) return;
    const resume = requested && canPlay();
    pause();
    unload();
    sourceIndex += 1;
    if (sourceIndex >= sources.length) { emit('error'); return; }
    if (resume) play();
    else emit('idle');
  }

  function play() {
    if (destroyed || pending || (state === 'playing' && !video.paused)) return;
    if (!canPlay()) { pause(); emit('static'); return; }
    if (sourceIndex >= sources.length) sourceIndex = 0;
    if (!sources[sourceIndex]) { emit('error'); return; }
    requested = true;
    pending = true;
    const token = ++generation;
    emit('loading');
    if (!loaded) {
      video.src = sources[sourceIndex];
      loaded = true;
      video.load();
    }
    if (video.ended) position = 0;
    applyPosition();
    Promise.resolve().then(() => {
      if (token !== generation || !requested || !canPlay()) return;
      return video.play();
    }).then(() => {
      if (token !== generation || destroyed) return;
      pending = false;
      if (!requested || !canPlay()) { pause(); return; }
      if (!video.paused) emit('playing');
      else { requested = false; emit('paused'); }
    }).catch((error) => {
      if (token !== generation || destroyed) return;
      pending = false;
      if (!requested || !canPlay()) { pause(); return; }
      if (error.name === 'NotSupportedError') { fallback(); return; }
      pause();
      if (error.name === 'AbortError') return;
      unload();
      emit('blocked');
    });
  }

  function setSources(next) {
    pause();
    unload();
    sources = [...next];
    sourceIndex = 0;
    position = 0;
    emit('idle');
  }

  function seek(seconds) {
    pause();
    position = Math.max(0, seconds);
    applyPosition();
    emit('paused');
  }

  function onError() { if (video.error) fallback(); }
  function onPlaying() {
    if (!requested || !canPlay() || destroyed) { video.pause(); return; }
    pending = false;
    emit('playing');
  }
  function onEnded() {
    if (video.loop) return;
    requested = false;
    pending = false;
    position = 0;
    emit('ended');
  }
  video.addEventListener('loadedmetadata', applyPosition);
  video.addEventListener('error', onError);
  video.addEventListener('playing', onPlaying);
  video.addEventListener('ended', onEnded);

  return {
    play, pause, seek, setSources,
    get state() { return state; },
    destroy() {
      pause();
      destroyed = true;
      unload();
      video.removeEventListener('loadedmetadata', applyPosition);
      video.removeEventListener('error', onError);
      video.removeEventListener('playing', onPlaying);
      video.removeEventListener('ended', onEnded);
    },
  };
}
