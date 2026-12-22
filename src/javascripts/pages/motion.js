import { createMotionTransport } from './motion-transport.js';
import { bindWords } from '../components/typography.js';

export async function mountMotionDemo(doc = document) {
  const win = doc.defaultView;
  const galleryTitle = doc.title;
  const get = (id) => doc.getElementById(id);
  const image = get('plant-image');
  const assets = new URL('../', image.src);
  const response = await win.fetch(new URL('manifest.json', assets));
  if (!response.ok) throw new Error('Motion manifest could not be loaded');
  const manifest = await response.json();
  const video = get('plant-video');
  const stage = doc.querySelector('.stage');
  const panel = doc.querySelector('.specimen');
  const motion = win.matchMedia('(prefers-reduced-motion: reduce)');
  const slider = get('frame');
  const play = get('play');
  const status = get('status');
  const links = [...doc.querySelectorAll('[data-plant]')];
  const formatTime = (n) => n.toFixed(2).replace('.', ',');
  const duration = manifest.sequence.length / manifest.fps;
  let selected = manifest.plants[0];
  let tick = 0;
  let inView = true;
  let imageGeneration = 0;
  let preview = null;
  let disposed = false;

  function updateTick(value) {
    tick = Math.max(0, Math.min(manifest.sequence.length - 1, value));
    slider.value = String(tick);
    slider.setAttribute('aria-valuetext', `Кадр ${tick + 1} из ${manifest.sequence.length}`);
    get('frame-label').textContent = `${tick + 1} / ${manifest.sequence.length}`;
    get('time').textContent = `${formatTime(tick / manifest.fps)} / ${formatTime(duration)} с`;
    get('previous').disabled = tick === 0;
    get('next').disabled = tick === manifest.sequence.length - 1;
  }

  function frameImage(value) {
    const pose = manifest.sequence[value];
    const src = new URL(`${selected.id}/frames/${String(pose).padStart(3, '0')}.jpg`, assets);
    const token = ++imageGeneration;
    preview = new win.Image();
    preview.onload = () => { if (token === imageGeneration && !disposed) image.src = src; };
    preview.onerror = () => { if (token === imageGeneration && !disposed) status.textContent = bindWords('Не удалось открыть этот кадр. Попробуй соседний или скачай видео.'); };
    preview.src = src;
  }

  function renderState(state) {
    panel.dataset.state = state;
    if (state === 'paused' && stage.dataset.mode === 'video') updateTick(Math.floor(video.currentTime * manifest.fps));
    const active = state === 'playing' || state === 'loading';
    get('play-label').textContent = active ? 'Пауза' : state === 'paused' && tick > 0 ? 'Продолжить' : 'Оживить';
    get('play-icon').textContent = active ? 'Ⅱ' : '▶';
    if (state === 'playing') stage.dataset.mode = 'video';
    if (['idle', 'blocked', 'error', 'static', 'ended'].includes(state)) stage.dataset.mode = 'image';
    const messages = {
      idle: 'Нажми «Оживить» или рассмотри кадры по одному.',
      loading: 'Загружается выбранная анимация…',
      playing: get('repeat').checked ? 'Цикл повторяется. Его можно остановить в любой момент.' : 'Один жест: собралось → расправилось.',
      paused: 'На паузе. Можно продолжить или рассмотреть кадры.',
      blocked: 'Браузер остановил запуск. Нажми «Оживить» ещё раз или скачай видео.',
      error: 'Видео не загрузилось. Кадры, описание и ссылки на скачивание остаются доступны.',
      static: 'Включено уменьшение движения. Можно рассмотреть кадры по одному.',
      ended: 'Жест завершён. Можно оживить растение ещё раз.',
    };
    status.textContent = bindWords(motion.matches ? messages.static : messages[state] || '');
    if (state === 'ended') { updateTick(0); frameImage(0); }
  }

  const transport = createMotionTransport(video, {
    canPlay: () => !disposed && !motion.matches && !doc.hidden && inView,
    onState: renderState,
  });

  function select(id, pushHistory = false) {
    selected = manifest.plants.find((plant) => plant.id === id) || manifest.plants[0];
    imageGeneration += 1;
    preview = null;
    const size = win.matchMedia('(max-width: 600px)').matches ? 512 : 768;
    const base = new URL(selected.id, assets).href;
    const candidates = [
      [`${base}/loop-${size}.webm`, 'video/webm; codecs="vp9"'],
      [`${base}/loop-${size}.mp4`, 'video/mp4'],
    ].filter(([, type]) => video.canPlayType(type)).map(([src]) => src);
    transport.setSources(candidates);
    stage.dataset.mode = 'image';
    image.src = `${base}/poster.jpg`;
    image.alt = `Пластилиновое растение ${selected.latin}. ${selected.gesture}.`;
    get('latin').textContent = selected.latin;
    get('gesture').textContent = bindWords(selected.gesture);
    get('description').textContent = bindWords(selected.description);
    get('sources').replaceChildren(...selected.sources.flatMap((source, i) => {
      const link = doc.createElement('a');
      link.href = source.url;
      link.textContent = source.title;
      return i ? [doc.createTextNode(' · '), link] : [link];
    }));
    links.forEach((link) => {
      if (link.dataset.plant === selected.id) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
    for (const format of ['mp4', 'webm']) {
      const link = get(`download-${format}`);
      link.href = `${base}/loop-768.${format}`;
      link.setAttribute('download', `${selected.id}-12fps.${format}`);
      link.setAttribute('aria-label', `Скачать видео «${selected.name}»: ${format.toUpperCase()}`);
    }
    doc.title = `${selected.name} · ${galleryTitle}`;
    updateTick(0);
    if (pushHistory) {
      const url = new URL(win.location.href);
      url.searchParams.set('plant', selected.id);
      win.history.pushState(null, '', url);
    }
  }

  const cleanups = [];
  function listen(target, type, handler) { target.addEventListener(type, handler); cleanups.push(() => target.removeEventListener(type, handler)); }
  function showFrame(value) {
    transport.seek(Math.max(0, value) / manifest.fps);
    updateTick(value);
    frameImage(tick);
    stage.dataset.mode = 'image';
    renderState('paused');
  }
  for (const link of links) listen(link, 'click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    select(link.dataset.plant, true);
  });
  listen(play, 'click', () => {
    if (['loading', 'playing'].includes(transport.state)) transport.pause();
    else transport.play();
  });
  listen(get('repeat'), 'change', () => { video.loop = get('repeat').checked; if (transport.state === 'playing') renderState('playing'); });
  listen(slider, 'input', () => showFrame(Number(slider.value)));
  listen(get('previous'), 'click', () => showFrame(tick - 1));
  listen(get('next'), 'click', () => showFrame(tick + 1));
  listen(video, 'timeupdate', () => {
    if (transport.state === 'playing') updateTick(Math.floor(video.currentTime * manifest.fps));
  });
  listen(doc, 'visibilitychange', () => { if (doc.hidden) transport.pause(); });
  listen(win, 'pagehide', () => transport.pause());
  listen(win, 'popstate', () => select(new URL(win.location.href).searchParams.get('plant')));
  function preference() {
    play.disabled = motion.matches;
    if (motion.matches) {
      transport.pause();
      stage.dataset.mode = 'image';
      frameImage(tick);
      renderState('static');
    } else renderState('idle');
  }
  listen(motion, 'change', preference);
  const observer = win.IntersectionObserver ? new win.IntersectionObserver((entries) => {
    inView = entries.some((entry) => entry.isIntersecting);
    if (!inView) transport.pause();
  }) : null;
  observer?.observe(stage);
  video.loop = get('repeat').checked;
  select(new URL(win.location.href).searchParams.get('plant'));
  preference();
  doc.querySelector('.transport').hidden = false;

  return () => {
    disposed = true;
    imageGeneration += 1;
    if (preview) { preview.onload = null; preview.onerror = null; }
    cleanups.forEach((cleanup) => cleanup());
    observer?.disconnect();
    transport.destroy();
  };
}

if (typeof document !== 'undefined' && document.querySelector('.specimen')) mountMotionDemo().catch(() => {
  // The poster, all three choices and direct video links still work without JS.
  const note = document.createElement('p');
  note.className = 'no-js';
  note.textContent = bindWords('Плеер не загрузился. Готовые видео можно скачать по ссылкам справа.');
  const direct = document.createElement('p');
  direct.className = 'no-js';
  for (const choice of document.querySelectorAll('[data-plant]')) {
    const link = document.createElement('a');
    link.href = `./assets/motion/${encodeURIComponent(choice.dataset.plant)}/loop-768.mp4`;
    link.textContent = `${choice.textContent.trim().replace(/^[0-9]+\s*/, '').replace('↖', '').trim()} (MP4)`;
    if (direct.childNodes.length) direct.append(' · ');
    direct.append(link);
  }
  document.querySelector('.specimen')?.append(note);
  document.querySelector('.specimen')?.append(direct);
});
