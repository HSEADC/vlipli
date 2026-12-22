document.querySelector('.review-sheet')?.addEventListener('focusin', (event) => {
  const control = event.target;
  if (!control.matches(':focus-visible')) return;

  const masthead = document.querySelector('.S_SiteHeader');
  const heading = document.querySelector('.review-heading');
  const blockedUntil = Math.max(masthead.getBoundingClientRect().bottom, heading.getBoundingClientRect().bottom);
  if (control.getBoundingClientRect().top < blockedUntil + 6) {
    control.scrollIntoView({ block: 'center', inline: 'nearest' });
  }
});

for (const link of document.querySelectorAll('a[href^="#"]')) {
  link.addEventListener('click', () => {
    const target = document.getElementById(link.hash.slice(1));
    if (target) requestAnimationFrame(() => target.focus({ preventScroll: true }));
  });
}
