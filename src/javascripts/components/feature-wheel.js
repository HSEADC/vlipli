// A trackpad can send several peaks and even reverse briefly during inertia.
// Start a new gesture only after the stream has gone quiet, including its tail.
const gestureGap = 220;
const threshold = 48;

export function createFeatureWheel() {
  let lastTime = -Infinity;
  let distance = 0;
  let stepped = false;

  // undefined lets the page scroll. A horizontal gesture is consumed even
  // below the threshold and after its single step.
  return (delta, time, vertical = 0) => {
    if (time - lastTime >= gestureGap) {
      distance = 0;
      stepped = false;
    }
    lastTime = time;
    // Diagonal samples also belong to the tail. Skipping their timestamps
    // could turn a late horizontal rebound into a second swipe.
    if (Math.abs(delta) <= 1.4 * Math.abs(vertical)) return;
    if (stepped) return 0;

    distance += delta;
    if (Math.abs(distance) < threshold) return 0;
    stepped = true;
    return Math.sign(distance);
  };
}
