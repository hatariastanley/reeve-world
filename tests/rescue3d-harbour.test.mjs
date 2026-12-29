import test from "node:test";
import assert from "node:assert/strict";

globalThis.window = globalThis;
await import("../rescue.js");
const { harbourLayout, harbourFootprints, harbourBounds } = await import("../games3d/rescue/harbour.js");

const cc = cell => ({ x: (cell % 6 - 2.5) * 50, z: (Math.floor(cell / 6) - 2.5) * 50 });
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

function ptSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  const t = l2 ? clamp(((px - ax) * dx + (pz - az) * dz) / l2, 0, 1) : 0;
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}
function segSeg(ax, az, bx, bz, cx, cz, dx, dz) {
  const cross = (ux, uz, vx, vz, wx, wz) => (vx - ux) * (wz - uz) - (vz - uz) * (wx - ux);
  const d1 = cross(ax, az, bx, bz, cx, cz), d2 = cross(ax, az, bx, bz, dx, dz);
  const d3 = cross(cx, cz, dx, dz, ax, az), d4 = cross(cx, cz, dx, dz, bx, bz);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return 0;
  return Math.min(ptSeg(ax, az, cx, cz, dx, dz), ptSeg(bx, bz, cx, cz, dx, dz), ptSeg(cx, cz, ax, az, bx, bz), ptSeg(dx, dz, ax, az, bx, bz));
}
function ptRect(px, pz, r) {
  const dx = Math.max(r.x0 - px, 0, px - r.x1), dz = Math.max(r.z0 - pz, 0, pz - r.z1);
  return Math.hypot(dx, dz);
}
function segRect(ax, az, bx, bz, r) {
  if (ptRect(ax, az, r) === 0 || ptRect(bx, bz, r) === 0) return 0;
  const edges = [[r.x0, r.z0, r.x1, r.z0], [r.x1, r.z0, r.x1, r.z1], [r.x1, r.z1, r.x0, r.z1], [r.x0, r.z1, r.x0, r.z0]];
  return Math.min(...edges.map(e => segSeg(ax, az, bx, bz, e[0], e[1], e[2], e[3])));
}
function footprintSegmentGap(f, ax, az, bx, bz) {
  if (f.kind === "circle") return ptSeg(f.x, f.z, ax, az, bx, bz) - f.r;
  return segRect(ax, az, bx, bz, { x0: f.x0, x1: f.x1, z0: f.z0, z1: f.z1 });
}
function footprintRectGap(f, r) {
  if (f.kind === "circle") return ptRect(f.x, f.z, r) - f.r;
  const dx = Math.max(r.x0 - f.x1, 0, f.x0 - r.x1), dz = Math.max(r.z0 - f.z1, 0, f.z0 - r.z1);
  return Math.hypot(dx, dz);
}
function footprintOutsideHome(f, b) {
  if (f.kind === "circle") return Math.max(b.x0 - (f.x - f.r), (f.x + f.r) - b.x1, b.z0 - (f.z - f.r), (f.z + f.r) - b.z1);
  return Math.max(b.x0 - f.x0, f.x1 - b.x1, b.z0 - f.z0, f.z1 - b.z1);
}
function layoutIssues(level, layout) {
  const bay = RESCUE.chart(level), home = cc(bay.home), bounds = harbourBounds(layout), fps = harbourFootprints(layout);
  const issues = [];
  for (const f of fps) {
    const out = footprintOutsideHome(f, bounds);
    if (out > 1e-6) issues.push(`${f.name} leaves the harbour square by ${out.toFixed(2)} m`);
  }
  const neighbours = bay.next(bay.home);
  for (const n of neighbours) {
    const c = cc(n), cell = { x0: c.x - 25, x1: c.x + 25, z0: c.z - 25, z1: c.z + 25 };
    for (const f of fps) {
      const gap = footprintRectGap(f, cell);
      if (gap <= 0) issues.push(`${f.name} overlaps navigable neighbour cell ${n}`);
    }
  }
  const lines = [];
  for (let c = 0; c < 36; c++) {
    if (bay.map[c] === "#") continue;
    for (const n of bay.next(c)) {
      const a = cc(c), b = cc(n);
      lines.push({ name: `route ${c}-${n}`, ax: a.x, az: a.z, bx: b.x, bz: b.z });
    }
  }
  for (const n of neighbours) {
    const a = home, b = cc(n);
    lines.push({ name: `first leg ${bay.home}-${n}`, ax: a.x, az: a.z, bx: b.x, bz: b.z });
  }
  for (const l of lines) for (const f of fps) {
    const gap = footprintSegmentGap(f, l.ax, l.az, l.bx, l.bz);
    if (gap <= 0) issues.push(`${f.name} overlaps ${l.name}`);
  }
  return [...new Set(issues)];
}

function legacyLayout(homeCell) {
  const hx = (homeCell % 6 - 2.5) * 50, hz = (Math.floor(homeCell / 6) - 2.5) * 50;
  return {
    home: { x: hx, z: hz },
    lighthouse: { x: hx - 23, z: hz - 18, r: 10.0, foamR: 13.5 },
    boathouse: { x: hx + 17, z: hz - 25.5, r: 9.0, foamR: 9.5 },
    pier: { x: hx + 17, z0: hz + 7.3, z1: hz - 24.8, halfW: 1.8, r: 4.2 }
  };
}

test("harbour scenery stays inside the home square, off navigable neighbours and off every route centre line", () => {
  for (let level = 0; level < 4; level++) {
    const issues = layoutIssues(level, harbourLayout(RESCUE.chart(level).home));
    assert.deepEqual(issues, [], `level ${level}: ${issues.join("; ")}`);
  }
});

test("the harbour check rejects the previous dcca91b placement", () => {
  for (let level = 0; level < 4; level++) {
    const issues = layoutIssues(level, legacyLayout(RESCUE.chart(level).home));
    assert.ok(issues.some(s => s.includes("pier overlaps first leg")), `level ${level} missed pier first leg: ${issues.join("; ")}`);
    assert.ok(issues.some(s => s.includes("leaves the harbour square")), `level ${level} missed out-of-square scenery: ${issues.join("; ")}`);
    assert.ok(issues.some(s => s.includes("overlaps navigable neighbour cell")), `level ${level} missed neighbour overlap: ${issues.join("; ")}`);
  }
});
