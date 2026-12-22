function artwork(key, width, height, smallWidth, alt) {
  const path = `article-illustrations/${key}`;
  return [`${path}.webp`, width, height, alt, [`${path}-${smallWidth}.webp`, smallWidth]];
}

export function articleCover(slug, alt) {
  return artwork(`${slug}/cover`, 800, 800, 400, alt);
}

export function illustration(key, alt, caption) {
  return { image: artwork(key, 960, 640, 480, alt), caption };
}
