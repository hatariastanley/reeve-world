const CELL = 50;
const HALF = CELL / 2;

const LIMIT = 3 * CELL - 2.5;

export function harbourLayout(homeCell) {
  const hx = (homeCell % 6 - 2.5) * CELL, hz = (Math.floor(homeCell / 6) - 2.5) * CELL;
  const lighthouseX = Math.max(hx - 17.4, -LIMIT + 10.6);
  return {
    home: { x: hx, z: hz },
    lighthouse: { x: lighthouseX, z: hz - 17.4, r: 7.4, foamR: 7.8 },
    boathouse: { x: hx + 17, z: hz - 17, r: 7.4, foamR: 7.8 },
    pier: { x: hx + 21.8, z0: hz - 8.5, z1: hz - 23.5, halfW: 1.8, r: 4.2 }
  };
}

export function harbourFootprints(layout) {
  return [
    { name: "lighthouse", kind: "circle", x: layout.lighthouse.x, z: layout.lighthouse.z, r: layout.lighthouse.r },
    { name: "boathouse", kind: "circle", x: layout.boathouse.x, z: layout.boathouse.z, r: layout.boathouse.r },
    { name: "pier", kind: "rect", x0: layout.pier.x - layout.pier.halfW, x1: layout.pier.x + layout.pier.halfW, z0: layout.pier.z1, z1: layout.pier.z0 }
  ];
}

export function harbourBounds(layout) {
  return { x0: layout.home.x - HALF, x1: layout.home.x + HALF, z0: layout.home.z - HALF, z1: layout.home.z + HALF };
}
