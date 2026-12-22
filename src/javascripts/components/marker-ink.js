// One felt tip for hover marks and standalone illustrations. The paths in
// drawings use a 100-unit viewBox, while the hover marks use screen pixels.
export function markerInk({ drawing = false } = {}) {
  const id = drawing ? 'felt' : 'card-marker-texture';
  const drift = drawing ? `
    <feTurbulence type="fractalNoise" baseFrequency=".067" numOctaves="2" seed="3" result="pressure"/>
    <feDisplacementMap in="SourceGraphic" in2="pressure" scale="2.45" xChannelSelector="R" yChannelSelector="G" result="stroke"/>` : '';
  return `<filter id="${id}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" x="-30%" y="-30%" width="160%" height="160%" color-interpolation-filters="sRGB">${drift}
    <feTurbulence type="fractalNoise" baseFrequency="${drawing ? '.36' : '.24'}" numOctaves="2" seed="12" result="grain"/>
    <feColorMatrix in="grain" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${drawing ? '.32 0 0 0 .69' : '.26 0 0 0 .73'}" result="inkDensity"/>
    <feDisplacementMap in="${drawing ? 'stroke' : 'SourceGraphic'}" in2="grain" scale="1.3" xChannelSelector="R" yChannelSelector="G" result="inkEdge"/>
    <feComposite in="inkEdge" in2="inkDensity" operator="in"/>
  </filter>`;
}
