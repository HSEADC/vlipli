// Keep the same spacing rules in static HTML and in messages created by the UI.
const forward = new Set([
  'в', 'во', 'к', 'ко', 'о', 'об', 'обо', 'с', 'со', 'у', 'до', 'за', 'из', 'изо', 'на', 'от', 'ото', 'по',
  'без', 'безо', 'для', 'над', 'надо', 'под', 'подо', 'при', 'про', 'из‑за', 'из‑под', 'вне',
  'вдоль', 'вместо', 'возле', 'вокруг', 'кроме', 'между', 'мимо', 'около', 'перед', 'передо', 'после',
  'против', 'ради', 'сквозь', 'через', 'среди',
  'а', 'и', 'но', 'или', 'либо', 'да', 'не', 'ни', 'я',
]);
const backward = /^(?:бы|б|же|ж|ли|ль)(?![\p{L}\p{N}-])/iu;
const unit = /^(?:px|rem|пикселей|мс|с|секунд[аы]?|сек|мин|ч|см|мм|кг|лет|года?|января|февраля|марта|апреля|мая|июня|июля|августа|сентября|октября|ноября|декабря)(?!\p{L})/iu;

export function bindWords(text) {
  const compounds = text.replace(/(?<!\S)([«„“"(]*из)-(?=(?:под|за)\s)/giu, '$1\u2011');
  return compounds.replace(/(?<!\S)(\S+)[ \t\r\n\f]+(?=(\S+))/gu, (match, left, right) => {
    const word = left.replace(/^[«„“"(]+/u, '').toLowerCase();
    const joinsNext = forward.has(word) && /^[«„“"(\p{L}\p{N}]/u.test(right);
    const joinsPrevious = backward.test(right) || right === '—' || right === '–';
    const number = word === '№' || (/\d$/u.test(word) && unit.test(right));
    return joinsNext || joinsPrevious || number ? left + '\u00a0' : match;
  });
}
