export const C3D_META = [
  {
    conditions: ["Calm water", "Light wind", "Easy to see"],
    brief: "A kayaker is drifting by the lighthouse rocks. Pick them up and bring them home before the water gets rough."
  },
  {
    conditions: ["Choppy water", "Fresh wind", "Clear view"],
    brief: "Two sailors are stuck in the narrows. Watch out: big waves use 3 fuel instead of 1."
  },
  {
    conditions: ["Rough water", "Strong wind", "Hard to see"],
    brief: "Three swimmers are lost around the point as the storm comes in. Keep the boat steady and stay away from big waves."
  },
  {
    conditions: ["Calm water", "Light wind", "Night time"],
    brief: "Four swimmers are lost in the dark. Follow the lighthouse beam and bring everyone back to base."
  }
];

export function c3dMeta(level, base) {
  const copy = C3D_META[level] || {};
  return {
    ...base,
    conditions: copy.conditions || base.conditions,
    brief: copy.brief || base.brief
  };
}

export function planSummary(tank, cost, left) {
  const ok = left >= 0;
  const tail = ok ? `${left} left` : `need ${-left} more`;
  return { tank, cost, left, ok, tail, text: `Tank ${tank} - course ${cost} = ${tail}` };
}
