import { parse, serializeOuter } from 'parse5';
import { bindWords } from '../src/javascripts/components/typography.js';

const inline = new Set(['a', 'b', 'em', 'i', 'mark', 'small', 'span', 'strong', 'time', 'u']);
const skip = new Set(['head', 'script', 'style', 'svg', 'textarea', 'pre', 'code', 'kbd', 'samp']);

// Treat inline emphasis and links as part of the sentence. Only splice changed
// text back into the source so Vite still sees the original tags and attributes.
export function renderTypography(html) {
  const document = parse(html, { sourceCodeLocationInfo: true, scriptingEnabled: false });
  const result = [];
  let cursor = 0;
  let run = [];

  function flush() {
    if (!run.length) return;
    // Collapse whitespace across tag boundaries as the browser does. Each
    // substitution then takes exactly one character, even in indented HTML.
    let source = '';
    const parts = run.map((node) => {
      const start = source.length;
      const part = node.value.replace(/[ \t\r\n\f]+/g, ' ');
      const overlap = source.endsWith(' ') && part.startsWith(' ');
      source += overlap ? part.slice(1) : part;
      return { node, start, end: source.length, overlap };
    });
    const text = bindWords(source);
    run = [];
    if (text === source) return;
    for (const { node, start, end, overlap } of parts) {
      const formatted = text.slice(start, end);
      // Remove duplicate space only when the previous node now ends in NBSP.
      if (formatted === source.slice(start, end) && !(overlap && text[start - 1] === '\u00a0')) continue;
      const { startOffset, endOffset } = node.sourceCodeLocation;
      node.value = formatted;
      result.push(html.slice(cursor, startOffset), serializeOuter(node));
      cursor = endOffset;
    }
  }

  function visit(node) {
    if (node.nodeName === '#text') {
      run.push(node);
      return;
    }
    if (node.nodeName === '#comment') return;
    const boundary = !inline.has(node.tagName) || node.attrs.some(({ name, value }) => name === 'aria-hidden' && value === 'true');
    if (boundary) flush();
    if (!skip.has(node.tagName)) {
      for (const child of (node.content ?? node).childNodes ?? []) visit(child);
    }
    if (boundary) flush();
  }

  visit(document);
  return result.join('') + html.slice(cursor);
}
