export const outlineDirections = Array.from({ length: 16 }, (_, index) => {
  const angle = index * Math.PI / 8;
  return { x: Math.cos(angle), y: Math.sin(angle) };
});

// Project the opaque part of the clay onto each direction, excluding the contact shadow.
// Store distances relative to the longer side, so all WebP sizes share one outline.
export function markerProfile(rgba, size, width, height) {
  const longSide = Math.max(width, height);
  const stepX = width / longSide / size;
  const stepY = height / longSide / size;
  const extents = outlineDirections.map(() => -Infinity);

  for (let row = 0; row < size; row++) {
    let left = size;
    let right = 0;
    for (let col = 0; col < size; col++) {
      if (rgba[(row * size + col) * 4 + 3] < 192) continue;
      left = Math.min(left, col);
      right = col + 1;
    }
    if (!right) continue;
    for (const [index, direction] of outlineDirections.entries()) {
      const x = stepX * (direction.x < 0 ? left : right);
      const y = stepY * (direction.y < 0 ? row : row + 1);
      extents[index] = Math.max(extents[index], x * direction.x + y * direction.y);
    }
  }
  if (!Number.isFinite(extents[0])) throw new Error('Cover has no opaque pixels');
  return extents.map((value) => Number(value.toFixed(4)));
}
