const gallery = document.querySelector('.C_Wallpapers');
const previews = [...gallery.querySelectorAll('.A_WallpaperPreview')];
const viewer = document.querySelector('.O_WallpaperViewer');
const picture = viewer.querySelector('.M_WallpaperImage');
const download = viewer.querySelector('[download]');
let current;

function show(index) {
  current = (index + previews.length) % previews.length;
  const link = previews[current];
  const caption = link.nextElementSibling;
  const source = caption.querySelector('[download]');
  const thumbnail = link.querySelector('img');
  const image = new Image();
  image.alt = thumbnail.alt;
  image.src = link.href;
  // Keep the entire picture visible while the full-size file loads.
  picture.style.backgroundImage = `url("${thumbnail.currentSrc || thumbnail.src}")`;
  picture.replaceChildren(image);
  viewer.querySelector('#viewer-title').textContent = caption.querySelector('h2 span').textContent;
  viewer.querySelector('#viewer-index').textContent = `${current + 1} / ${previews.length}`;
  download.href = source.href;
  download.download = source.download;
}

gallery.addEventListener('click', (event) => {
  const link = event.target.closest('.A_WallpaperPreview');
  if (!link || event.defaultPrevented || !viewer.showModal || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  show(previews.indexOf(link));
  viewer.showModal();
});

viewer.addEventListener('click', (event) => {
  const arrow = event.target.closest('[data-step]');
  if (arrow) show(current + Number(arrow.dataset.step));
  if (event.target === viewer) {
    const { left, top, right, bottom } = viewer.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) viewer.close();
  }
});
viewer.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowRight') show(current + 1);
  if (event.key === 'ArrowLeft') show(current - 1);
});
viewer.addEventListener('close', () => {
  picture.replaceChildren();
  picture.style.backgroundImage = '';
});
