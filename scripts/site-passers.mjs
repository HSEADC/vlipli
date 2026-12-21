const passers = {
  beetle: 'beetle',
  moth: 'moth-v2',
  dumpling: 'dumpling',
  cork: 'cork-v2',
  boat: 'boat',
};

export function renderSitePassers(html, page) {
  if (!html.includes('data-paper-clay=') && !html.includes('C_FooterPassers')) return html;

  const base = page.includes('/') ? '../' : './';
  const sprites = Object.entries(passers).map(([name, sprite]) =>
    `      <img data-passer="${name}" src="${base}assets/paper-clay/passer-${sprite}.webp" width="896" height="448" alt="">`
  ).join('\n');

  return html.replace(/^[ \t]*<\/body>/m, `    <template id="paper-passer-art">
${sprites}
      <img data-passer="caterpillar" src="${base}assets/paper-clay/caterpillar-topdown-large.webp" width="2880" height="240" alt="">
    </template>
  </body>`);
}
