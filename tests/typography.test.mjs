import test from 'node:test';
import assert from 'node:assert/strict';
import { bindWords } from '../src/javascripts/components/typography.js';
import { renderTypography } from '../scripts/render-typography.mjs';
import { renderPage } from '../vite.config.js';
import { filterCatalog, indexCatalog } from '../src/javascripts/components/catalog.js';

test('Russian short words stay on the correct side of the line break', () => {
  const text = '«Я у окна и в саду». Можно ли на прогулку? Можно же и не идти. С тобой — да.';
  assert.equal(bindWords(text), '«Я\u00a0у\u00a0окна и\u00a0в\u00a0саду». Можно\u00a0ли на\u00a0прогулку? Можно\u00a0же и\u00a0не\u00a0идти. С\u00a0тобой\u00a0— да.');
  assert.equal(bindWords('16 декабря, 20–36 px'), '16\u00a0декабря, 20–36\u00a0px');
  assert.equal(bindWords('Из-под стола из-за шума'), 'Из\u2011под\u00a0стола из\u2011за\u00a0шума');
  assert.equal(bindWords('Влипли, да? Книги проездом. Кому-то легко.'), 'Влипли, да? Книги проездом. Кому-то легко.');
});

test('inline formatting, adjacent whitespace and existing entities survive a second pass', () => {
  const html = '<p>С <strong>любимой игрушкой</strong> и\n  <a href="./">с другом</a>. <em>На </em> <mark>улице</mark> &amp; в&nbsp;доме.</p>';
  const expected = '<p>С&nbsp;<strong>любимой игрушкой</strong> и&nbsp;<a href="./">с&nbsp;другом</a>. <em>На&nbsp;</em><mark>улице</mark> &amp; в&nbsp;доме.</p>';
  assert.equal(renderTypography(html), expected);
  assert.equal(renderTypography(expected), expected);
  assert.equal(renderTypography('<p><b>Хочешь</b> ли чаю?</p>'), '<p><b>Хочешь</b>&nbsp;ли чаю?</p>');
});

test('only visible copy is formatted, including templates and text after decorative markers', () => {
  const untouched = '<head><title>О проекте</title></head><body><!-- в доме --><script>const text = "на столе";</script><style>p::before{content:"на столе"}</style><pre>на столе</pre><code>на столе</code><textarea>на столе</textarea><input value="на столе">';
  const start = '<template><p title="на столе"><span aria-hidden="true">¶</span><span>';
  const end = '</span></p></template><p>в</p><p>поле</p></body>';
  assert.equal(renderTypography(untouched + start + 'На столе' + end), untouched + start + 'На&nbsp;столе' + end);
});

test('the assembled HTML already has non-breaking spaces and the catalog still accepts plain queries', () => {
  const html = renderPage('<body><!-- material-catalog --><!-- site-footer --></body>', 'search.html');
  assert.ok(html.includes('Поиск по&nbsp;«Влипли»'));
  assert.ok(html.includes('О&nbsp;проекте'));
  const item = { dataset: { tags: 'object', kind: 'friend' }, textContent: bindWords('Ракушка, с которой можно помолчать') };
  const entries = indexCatalog({ querySelectorAll: () => [item] });
  assert.equal(filterCatalog(entries, 'с которой', []), 1);
});
