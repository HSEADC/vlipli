const links = [
  ['about.html', 'О проекте'],
  ['articles.html', 'Статьи'],
  ['friends.html', 'Подборки друзей'],
  ['wallpapers.html', 'Обои'],
  ['styleguide.html', 'Стайлгайд'],
];

export function renderSiteFooter(html, page) {
  const marker = '<!-- site-footer -->';
  if (!html.includes(marker)) return html;

  const base = page.includes('/') ? '../' : './';
  const navigation = links.map(([path, label]) => {
    const current = page === path ? ' aria-current="page"' : '';
    return `          <a class="A_TextButton text-button" href="${base}${path}"${current}>${label}</a>`;
  }).join('\n');

  return html.replace(marker, `<footer class="S_SiteFooter" id="footer" aria-label="Подвал сайта">
        <nav class="C_FooterLinks" aria-label="Навигация в подвале">
${navigation}
        </nav>
        <a class="A_FooterLogo" href="${base}">
          <img src="${base}assets/vlipli.svg" width="640" height="320" loading="lazy" alt="Влипли — на главную">
        </a>
        <div class="C_FooterActions">
          <button class="A_ArrowButton A_FooterPause" type="button" aria-label="Остановить фигурки" hidden>
            <svg class="A_FooterPause__icon" width="18" height="18" viewBox="0 0 18 18" fill="currentColor" aria-hidden="true">
              <path d="M4 2h3.5v14H4zM10.5 2H14v14h-3.5z"/>
              <path d="M4 1.5 16 9 4 16.5z"/>
            </svg>
          </button>
          <a class="A_TextButton text-button S_SiteFooter__top" href="#top">Наверх</a>
        </div>
        <div class="C_FooterPassers" role="toolbar" aria-label="Пластилиновые фигурки. Выбирай стрелками, нажимай пробелом" hidden></div>
      </footer>`);
}
