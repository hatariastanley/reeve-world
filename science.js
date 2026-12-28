(() => {
"use strict";
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);

const AGES = {
  little: {
    id: "little", name: "Little Lab", who: "Ages 4–5", emoji: "🧸",
    blurb: "Big pictures, short steps and a grown-up right beside you.",
    rate: 0.82, pitch: 1.08
  },
  junior: {
    id: "junior", name: "Junior Lab", who: "Age 8 · Grade 2", emoji: "🔬",
    blurb: "Predict, test, record what you notice and explain why it happened.",
    rate: 0.95, pitch: 1.0
  }
};

const OUT = `stroke="#1b2a4a" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"`;
const svg = (label, bg, inner) => `<svg class="sl-art" viewBox="0 0 320 220" role="img" aria-label="${esc(label)}"><rect x="4" y="4" width="312" height="212" rx="24" fill="${bg}"/><path d="M26 196 H294" stroke="#1b2a4a" stroke-width="4" stroke-linecap="round" opacity=".14"/>${inner}</svg>`;
const cupPath = (x, y, w, h) => `M${x} ${y} L${x + 7} ${y + h} Q${x + 9} ${y + h + 8} ${x + 22} ${y + h + 8} L${x + w - 22} ${y + h + 8} Q${x + w - 9} ${y + h + 8} ${x + w - 7} ${y + h} L${x + w} ${y} Z`;
const cup = (x, y, w, h, water = null, level = 0.42) => {
  const d = cupPath(x, y, w, h);
  const wy = y + h * level;
  const wd = `M${x + 5} ${wy} L${x + w - 5} ${wy} L${x + w - 7} ${y + h} Q${x + w - 9} ${y + h + 8} ${x + w - 22} ${y + h + 8} L${x + 22} ${y + h + 8} Q${x + 9} ${y + h + 8} ${x + 7} ${y + h} Z`;
  return `<path d="${d}" fill="#ffffff" ${OUT}/>${water ? `<path d="${wd}" fill="${water}"/>` : ""}<path d="${d}" fill="none" ${OUT}/>`;
};
const bridge = (x1, y1, cx, cy, x2, y2, color = "#fffdf5") => `<path d="M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}" fill="none" stroke="#1b2a4a" stroke-width="16" stroke-linecap="round"/><path d="M${x1} ${y1} Q${cx} ${cy} ${x2} ${y2}" fill="none" stroke="${color}" stroke-width="8" stroke-linecap="round"/>`;
const bubble = (x, y, r, fill = "#ffffff") => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" ${OUT}/>`;
const spark = (x, y, c = "#ffc93c", s = 1) => `<path d="M${x} ${y - 10 * s} L${x + 3 * s} ${y - 3 * s} L${x + 10 * s} ${y} L${x + 3 * s} ${y + 3 * s} L${x} ${y + 10 * s} L${x - 3 * s} ${y + 3 * s} L${x - 10 * s} ${y} L${x - 3 * s} ${y - 3 * s} Z" fill="${c}" stroke="#1b2a4a" stroke-width="3" stroke-linejoin="round"/>`;
const tray = (x = 26, y = 178, w = 268) => `<rect x="${x}" y="${y}" width="${w}" height="14" rx="7" fill="#d9c7a3" ${OUT}/>`;
const raisin = (x, y, r = 7) => `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 0.72}" fill="#6b3f7a" ${OUT}/>`;
const drop = (x, y, c) => `<path d="M${x} ${y - 12} Q${x + 10} ${y + 2} ${x} ${y + 8} Q${x - 10} ${y + 2} ${x} ${y - 12} Z" fill="${c}" ${OUT}/>`;
const arrow = (x1, y1, x2, y2, c = "#1b2a4a") => {
  const a = Math.atan2(y2 - y1, x2 - x1), s = 10;
  const p1 = [x2 - s * Math.cos(a - 0.5), y2 - s * Math.sin(a - 0.5)];
  const p2 = [x2 - s * Math.cos(a + 0.5), y2 - s * Math.sin(a + 0.5)];
  return `<path d="M${x1} ${y1} L${x2} ${y2}" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/><path d="M${p1[0].toFixed(1)} ${p1[1].toFixed(1)} L${x2} ${y2} L${p2[0].toFixed(1)} ${p2[1].toFixed(1)}" fill="none" stroke="${c}" stroke-width="5" stroke-linecap="round"/>`;
};
const chair = (x, flip = false) => `<g transform="${flip ? `translate(${x + 46} 0) scale(-1 1)` : `translate(${x} 0)`}"><rect x="0" y="72" width="46" height="14" rx="6" fill="#ffb35c" ${OUT}/><rect x="0" y="30" width="12" height="56" rx="6" fill="#ffb35c" ${OUT}/><path d="M8 86 L8 126 M38 86 L38 126" fill="none" stroke="#1b2a4a" stroke-width="6" stroke-linecap="round"/></g>`;
const plate = (cx = 160, cy = 142, rx = 112, ry = 48) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#ffffff" ${OUT}/><ellipse cx="${cx}" cy="${cy - 4}" rx="${rx - 18}" ry="${ry - 14}" fill="#fffdf5" stroke="#1b2a4a" stroke-width="3"/>`;
const toy = (x, y, fill = "#ffc93c") => `<g transform="translate(${x} ${y})"><ellipse cx="0" cy="16" rx="20" ry="16" fill="${fill}" ${OUT}/><circle cx="0" cy="-8" r="14" fill="${fill}" ${OUT}/><circle cx="-5" cy="-10" r="2.5" fill="#1b2a4a"/><circle cx="5" cy="-10" r="2.5" fill="#1b2a4a"/><path d="M-6 0 Q0 5 6 0" fill="none" stroke="#1b2a4a" stroke-width="3" stroke-linecap="round"/></g>`;
const torch = (x, y, on = true) => `<g transform="translate(${x} ${y})"><rect x="0" y="-12" width="46" height="24" rx="8" fill="#6fd8ff" ${OUT}/><path d="M46 -18 L64 -24 L64 24 L46 18 Z" fill="#ffc93c" ${OUT}/>${on ? `<circle cx="58" cy="0" r="6" fill="#fff" stroke="none"/>` : ""}</g>`;
const foam = (cx, cy, scale = 1, color = "#fff") => `<g transform="translate(${cx} ${cy}) scale(${scale})"><circle cx="-34" cy="6" r="20" fill="${color}" ${OUT}/><circle cx="-8" cy="-10" r="26" fill="${color}" ${OUT}/><circle cx="24" cy="-4" r="22" fill="${color}" ${OUT}/><circle cx="42" cy="12" r="16" fill="${color}" ${OUT}/><circle cx="0" cy="14" r="24" fill="${color}" ${OUT}/></g>`;

const ART = {
  "lab-bench": svg("A science lab bench with a bubbling flask, a plant, a balloon rocket and a notebook", "#dff7ef", `
    <rect x="28" y="150" width="264" height="22" rx="8" fill="#d9c7a3" ${OUT}/>
    <rect x="36" y="124" width="44" height="26" rx="5" fill="#fff" ${OUT}/>
    <path d="M44 133 H72 M44 141 H64" stroke="#1b2a4a" stroke-width="3" stroke-linecap="round"/>
    <path d="M96 150 L112 88 L144 88 L160 150 Z" fill="#fff" ${OUT}/>
    <path d="M104 132 L152 132 L158 148 L98 148 Z" fill="#23c9a8"/>
    <path d="M112 88 L144 88" stroke="#1b2a4a" stroke-width="8" stroke-linecap="round"/>
    ${bubble(122, 72, 7)} ${bubble(136, 58, 5)} ${bubble(112, 54, 4)}
    <path d="M196 150 L196 112 M196 128 Q176 112 170 128 Q184 138 196 128 M196 120 Q214 104 222 120 Q208 132 196 120" fill="#7bc9a5" ${OUT}/>
    <rect x="180" y="142" width="34" height="12" rx="4" fill="#ff9a3d" ${OUT}/>
    <ellipse cx="252" cy="76" rx="26" ry="19" fill="#ff6b6b" ${OUT}/>
    <path d="M226 76 L214 68 L214 84 Z" fill="#ff6b6b" ${OUT}/>
    <path d="M232 52 Q252 42 272 52" fill="none" stroke="#1b2a4a" stroke-width="4" stroke-linecap="round"/>
    ${spark(62, 62, "#ffc93c", .8)} ${spark(278, 110, "#ff6b9d", .7)}
  `),

  "walking-water-hero": svg("Three cups with colored water and paper towel bridges", "#e3f7ff", `
    ${tray()}
    ${cup(28, 102, 64, 76, "#ff6b6b", .45)}
    ${cup(128, 102, 64, 76, "#b69bff", .45)}
    ${cup(228, 102, 64, 76, "#6fd8ff", .45)}
    ${bridge(58, 108, 108, 66, 158, 108, "#ffe0e0")}
    ${bridge(162, 108, 212, 66, 262, 108, "#d9f2ff")}
    <path d="M40 78 Q160 4 280 78" fill="none" stroke="#ff6b6b" stroke-width="7" stroke-linecap="round"/>
    <path d="M52 82 Q160 20 268 82" fill="none" stroke="#ffc93c" stroke-width="7" stroke-linecap="round"/>
    <path d="M64 86 Q160 36 256 86" fill="none" stroke="#23c9a8" stroke-width="7" stroke-linecap="round"/>
    ${spark(46, 44, "#ffc93c", .8)} ${spark(276, 48, "#ff6b9d", .7)}
  `),
  "walking-water-1": svg("Three empty clear cups in a row on a tray", "#e3f7ff", `
    ${tray()}
    ${cup(28, 102, 64, 76)}
    ${cup(128, 102, 64, 76)}
    ${cup(228, 102, 64, 76)}
    ${spark(160, 56, "#ffc93c", .8)}
  `),
  "walking-water-2": svg("Red water in the left cup and blue water in the right cup, middle cup empty", "#e3f7ff", `
    ${tray()}
    ${cup(28, 102, 64, 76, "#ff6b6b", .45)}
    ${cup(128, 102, 64, 76)}
    ${cup(228, 102, 64, 76, "#6fd8ff", .45)}
    ${drop(60, 78, "#ff6b6b")} ${drop(260, 78, "#6fd8ff")}
  `),
  "walking-water-3": svg("Paper towel bridges arching from the colored cups into the empty middle cup", "#e3f7ff", `
    ${tray()}
    ${cup(28, 102, 64, 76, "#ff6b6b", .45)}
    ${cup(128, 102, 64, 76)}
    ${cup(228, 102, 64, 76, "#6fd8ff", .45)}
    ${bridge(58, 108, 108, 62, 158, 108)}
    ${bridge(162, 108, 212, 62, 262, 108)}
  `),
  "walking-water-4": svg("Colored water climbing the paper towels and filling the middle cup purple", "#e3f7ff", `
    ${tray()}
    ${cup(28, 102, 64, 76, "#ff6b6b", .45)}
    ${cup(128, 102, 64, 76, "#b69bff", .45)}
    ${cup(228, 102, 64, 76, "#6fd8ff", .45)}
    ${bridge(58, 108, 108, 62, 158, 108, "#ffb3b3")}
    ${bridge(162, 108, 212, 62, 262, 108, "#b3e6ff")}
    ${drop(160, 92, "#b69bff")} ${drop(150, 84, "#ff9a9a")} ${drop(170, 84, "#9adfff")}
    ${spark(48, 54, "#ffc93c", .8)} ${spark(272, 56, "#ff6b9d", .7)}
  `),

  "dancing-raisins-hero": svg("A tall glass of fizzy drink with raisins rising and sinking", "#f0ebff", `
    ${cup(120, 44, 80, 140, "#ffe9b8", .18)}
    ${bubble(142, 76, 5)} ${bubble(176, 92, 6)} ${bubble(152, 118, 4)} ${bubble(184, 146, 5)} ${bubble(136, 160, 4)}
    ${raisin(150, 166)} ${raisin(176, 148)} ${raisin(158, 112)} ${raisin(180, 82)}
    ${arrow(112, 150, 112, 100, "#7c4dff")} ${arrow(208, 100, 208, 150, "#ff6b9d")}
    ${spark(96, 62, "#ffc93c", .8)} ${spark(224, 58, "#ff6b9d", .7)}
  `),
  "dancing-raisins-1": svg("A bottle pouring fizzy drink into a tall glass", "#f0ebff", `
    <g transform="rotate(-28 86 86)"><rect x="62" y="40" width="48" height="92" rx="14" fill="#6fd8ff" ${OUT}/><rect x="72" y="22" width="28" height="22" rx="6" fill="#fff" ${OUT}/><path d="M70 68 H102" stroke="#fff" stroke-width="6" stroke-linecap="round"/></g>
    <path d="M116 78 Q140 96 150 112" fill="none" stroke="#6fd8ff" stroke-width="10" stroke-linecap="round"/>
    ${cup(140, 96, 76, 92, "#ffe9b8", .3)}
    ${bubble(160, 132, 5)} ${bubble(186, 150, 4)} ${bubble(172, 166, 5)}
  `),
  "dancing-raisins-2": svg("Raisins dropping into the fizzy drink and sinking to the bottom", "#f0ebff", `
    ${cup(120, 44, 80, 140, "#ffe9b8", .18)}
    ${raisin(140, 34)} ${raisin(166, 26)} ${raisin(190, 36)}
    ${arrow(160, 48, 160, 66, "#7c4dff")}
    ${raisin(146, 170)} ${raisin(174, 174)} ${raisin(162, 156)}
    ${bubble(138, 110, 4)} ${bubble(184, 122, 5)}
  `),
  "dancing-raisins-3": svg("Bubbles sticking to the raisins and lifting them upward", "#f0ebff", `
    ${cup(120, 44, 80, 140, "#ffe9b8", .18)}
    ${raisin(146, 138)} ${bubble(140, 128, 5)} ${bubble(154, 130, 4)}
    ${raisin(176, 112)} ${bubble(170, 102, 5)} ${bubble(184, 104, 4)}
    ${raisin(156, 84)} ${bubble(150, 74, 5)} ${bubble(164, 76, 4)}
    ${arrow(112, 150, 112, 92, "#7c4dff")} ${arrow(208, 150, 208, 92, "#7c4dff")}
  `),
  "dancing-raisins-4": svg("Raisins rising and sinking in the fizzy drink as bubbles pop at the top", "#f0ebff", `
    ${cup(120, 44, 80, 140, "#ffe9b8", .18)}
    ${raisin(148, 172)} ${raisin(176, 168)}
    ${raisin(154, 118)} ${bubble(146, 108, 5)} ${bubble(162, 110, 4)}
    ${raisin(178, 76)} ${bubble(170, 66, 5)} ${bubble(186, 68, 4)}
    <path d="M196 60 l8 -8 M204 68 l10 -2 M190 52 l2 -10" fill="none" stroke="#1b2a4a" stroke-width="4" stroke-linecap="round"/>
    ${arrow(108, 160, 108, 96, "#7c4dff")} ${arrow(212, 96, 212, 160, "#ff6b9d")}
  `),

  "magic-milk-hero": svg("A plate of milk with colorful swirls and a soapy cotton swab", "#ffe8f1", `
    ${plate()}
    <path d="M96 132 Q120 112 150 130 T206 128" fill="none" stroke="#ff6b6b" stroke-width="8" stroke-linecap="round"/>
    <path d="M110 152 Q140 170 170 148 T222 152" fill="none" stroke="#ffc93c" stroke-width="8" stroke-linecap="round"/>
    <path d="M130 118 Q160 100 190 120" fill="none" stroke="#6fd8ff" stroke-width="8" stroke-linecap="round"/>
    <path d="M150 142 Q176 128 200 144" fill="none" stroke="#23c9a8" stroke-width="8" stroke-linecap="round"/>
    <path d="M228 46 L172 124" fill="none" stroke="#1b2a4a" stroke-width="8" stroke-linecap="round"/>
    <path d="M228 46 L172 124" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
    <circle cx="168" cy="130" r="10" fill="#fff" ${OUT}/>
    ${spark(72, 76, "#ffc93c", .8)} ${spark(250, 96, "#ff6b9d", .7)}
  `),
  "magic-milk-1": svg("A carton pouring milk onto a shallow plate", "#ffe8f1", `
    <g transform="rotate(24 86 86)"><rect x="58" y="44" width="56" height="92" rx="8" fill="#6fd8ff" ${OUT}/><path d="M58 44 L86 22 L114 44 Z" fill="#fff" ${OUT}/><path d="M72 72 H100" stroke="#fff" stroke-width="6" stroke-linecap="round"/></g>
    <path d="M116 92 Q142 112 152 126" fill="none" stroke="#fffdf5" stroke-width="10" stroke-linecap="round"/>
    ${plate(176, 146, 96, 40)}
  `),
  "magic-milk-2": svg("Red, yellow and blue food coloring drops on the milk", "#ffe8f1", `
    ${plate()}
    ${drop(112, 112, "#ff6b6b")} ${drop(160, 100, "#ffc93c")} ${drop(208, 112, "#6fd8ff")}
    <circle cx="112" cy="140" r="9" fill="#ff6b6b" ${OUT}/><circle cx="160" cy="132" r="9" fill="#ffc93c" ${OUT}/><circle cx="208" cy="140" r="9" fill="#6fd8ff" ${OUT}/>
  `),
  "magic-milk-3": svg("A cotton swab dipped in a small bowl of dish soap", "#ffe8f1", `
    <ellipse cx="110" cy="146" rx="58" ry="26" fill="#6fd8ff" ${OUT}/>
    <ellipse cx="110" cy="140" rx="42" ry="16" fill="#d9f2ff" stroke="#1b2a4a" stroke-width="3"/>
    ${bubble(92, 128, 8)} ${bubble(116, 122, 10)} ${bubble(136, 130, 7)}
    <path d="M250 48 L142 128" fill="none" stroke="#1b2a4a" stroke-width="8" stroke-linecap="round"/>
    <path d="M250 48 L142 128" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
    <circle cx="138" cy="132" r="11" fill="#fff" ${OUT}/>
    ${spark(230, 84, "#ffc93c", .8)}
  `),
  "magic-milk-4": svg("Food coloring swirling away from the soapy cotton swab", "#ffe8f1", `
    ${plate()}
    <path d="M160 138 Q130 112 104 128" fill="none" stroke="#ff6b6b" stroke-width="8" stroke-linecap="round"/>
    <path d="M160 138 Q190 112 216 128" fill="none" stroke="#6fd8ff" stroke-width="8" stroke-linecap="round"/>
    <path d="M160 142 Q132 168 108 156" fill="none" stroke="#ffc93c" stroke-width="8" stroke-linecap="round"/>
    <path d="M160 142 Q188 168 212 156" fill="none" stroke="#23c9a8" stroke-width="8" stroke-linecap="round"/>
    <path d="M244 48 L172 126" fill="none" stroke="#1b2a4a" stroke-width="8" stroke-linecap="round"/>
    <path d="M244 48 L172 126" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
    <circle cx="168" cy="132" r="10" fill="#fff" ${OUT}/>
    ${spark(84, 84, "#ffc93c", .8)} ${spark(238, 92, "#ff6b9d", .7)}
  `),

  "shadow-play-hero": svg("A flashlight shining past a toy to make a big shadow on the wall", "#fff6d9", `
    <rect x="232" y="28" width="66" height="160" rx="8" fill="#f7f1e3" ${OUT}/>
    <path d="M100 100 L232 58 L232 182 L100 124 Z" fill="#ffd84d" opacity=".5"/>
    ${torch(36, 112)}
    ${toy(156, 128)}
    <ellipse cx="264" cy="142" rx="26" ry="22" fill="#2b2450" opacity=".4"/><circle cx="264" cy="108" r="18" fill="#2b2450" opacity=".4"/>
    ${spark(74, 52, "#ffc93c", .8)} ${spark(210, 42, "#ff6b9d", .6)}
  `),
  "shadow-play-1": svg("A toy, a flashlight and a light-colored wall ready for the experiment", "#fff6d9", `
    <rect x="232" y="28" width="66" height="160" rx="8" fill="#f7f1e3" ${OUT}/>
    ${torch(36, 112, false)}
    ${toy(156, 128)}
    ${arrow(104, 112, 132, 112, "#7c4dff")}
  `),
  "shadow-play-2": svg("A dim room with a window, moon, toy and flashlight", "#2b2450", `
    <rect x="232" y="28" width="66" height="160" rx="8" fill="#3a3168" ${OUT}/>
    <rect x="30" y="30" width="58" height="54" rx="8" fill="#14102b" ${OUT}/>
    <circle cx="58" cy="56" r="14" fill="#ffe9a8" stroke="none"/>
    <circle cx="64" cy="52" r="12" fill="#14102b" stroke="none"/>
    ${torch(36, 112, false)}
    ${toy(156, 128, "#b69bff")}
    <circle cx="120" cy="44" r="2.5" fill="#fff"/><circle cx="150" cy="28" r="2" fill="#fff"/><circle cx="206" cy="42" r="2.5" fill="#fff"/>
  `),
  "shadow-play-3": svg("The flashlight shines past the toy and a shadow appears on the wall", "#2b2450", `
    <rect x="232" y="28" width="66" height="160" rx="8" fill="#3a3168" ${OUT}/>
    <path d="M100 100 L232 62 L232 178 L100 124 Z" fill="#ffd84d" opacity=".45"/>
    ${torch(36, 112)}
    ${toy(156, 128, "#b69bff")}
    <ellipse cx="264" cy="140" rx="24" ry="20" fill="#14102b" opacity=".7"/><circle cx="264" cy="108" r="17" fill="#14102b" opacity=".7"/>
  `),
  "shadow-play-4": svg("Moving the flashlight closer makes a bigger shadow, and moving it farther makes a smaller shadow", "#2b2450", `
    <rect x="232" y="28" width="66" height="160" rx="8" fill="#3a3168" ${OUT}/>
    <path d="M152 92 L232 46 L232 190 L152 132 Z" fill="#ffd84d" opacity=".35"/>
    <path d="M92 104 L232 78 L232 162 L92 122 Z" fill="#ffd84d" opacity=".35"/>
    ${torch(18, 112)}
    ${torch(88, 112)}
    ${toy(156, 128, "#b69bff")}
    <ellipse cx="264" cy="140" rx="28" ry="24" fill="#14102b" opacity=".75"/><circle cx="264" cy="104" r="20" fill="#14102b" opacity=".75"/>
    <ellipse cx="264" cy="140" rx="14" ry="12" fill="#14102b" opacity=".5"/><circle cx="264" cy="120" r="10" fill="#14102b" opacity=".5"/>
    ${arrow(92, 70, 136, 70, "#ffc93c")} ${arrow(136, 88, 92, 88, "#ffc93c")}
  `),

  "fizzy-volcano-hero": svg("A cup on a tray erupting with red-tinted foam and bubbles", "#ffe9e6", `
    ${tray()}
    ${cup(110, 104, 100, 80, "#ffb3b3", .35)}
    ${foam(160, 92, 1.05, "#fff0f0")}
    ${bubble(96, 70, 8)} ${bubble(224, 66, 9)} ${bubble(238, 96, 6)} ${bubble(78, 100, 6)}
    ${spark(64, 52, "#ffc93c", .8)} ${spark(252, 46, "#ff6b6b", .7)}
  `),
  "fizzy-volcano-1": svg("A spoon adding baking soda to a cup on a tray", "#ffe9e6", `
    ${tray()}
    ${cup(110, 104, 100, 80)}
    <path d="M160 130 Q170 140 160 150 Q150 140 160 130 Z" fill="#fff" ${OUT}/>
    <path d="M196 46 L166 96" fill="none" stroke="#1b2a4a" stroke-width="7" stroke-linecap="round"/>
    <ellipse cx="160" cy="104" rx="18" ry="12" fill="#d9c7a3" ${OUT}/>
    <circle cx="152" cy="116" r="3" fill="#fff" stroke="#1b2a4a" stroke-width="2"/><circle cx="164" cy="120" r="3" fill="#fff" stroke="#1b2a4a" stroke-width="2"/><circle cx="172" cy="112" r="3" fill="#fff" stroke="#1b2a4a" stroke-width="2"/>
  `),
  "fizzy-volcano-2": svg("Red food coloring drops falling onto baking soda in a cup", "#ffe9e6", `
    ${tray()}
    ${cup(110, 104, 100, 80)}
    <path d="M136 142 Q160 120 184 142 Z" fill="#fff" ${OUT}/>
    ${drop(142, 72, "#ff6b6b")} ${drop(178, 64, "#ff6b6b")}
    <circle cx="142" cy="136" r="5" fill="#ff6b6b"/><circle cx="178" cy="136" r="5" fill="#ff6b6b"/>
  `),
  "fizzy-volcano-3": svg("Vinegar being poured into the cup as fizz begins", "#ffe9e6", `
    ${tray()}
    ${cup(120, 104, 100, 80, "#fff0f0", .35)}
    <g transform="rotate(32 76 76)"><rect x="46" y="48" width="60" height="70" rx="10" fill="#d9f2ff" ${OUT}/><path d="M46 78 H106" stroke="#6fd8ff" stroke-width="8"/><path d="M106 62 L126 56 L126 78 L106 74 Z" fill="#d9f2ff" ${OUT}/></g>
    <path d="M126 84 Q140 104 148 116" fill="none" stroke="#d9f2ff" stroke-width="9" stroke-linecap="round"/>
    ${bubble(150, 130, 6)} ${bubble(176, 142, 7)} ${bubble(198, 128, 5)}
  `),
  "fizzy-volcano-4": svg("Foam erupting up and over the cup onto the tray", "#ffe9e6", `
    ${tray()}
    ${cup(110, 104, 100, 80, "#ffb3b3", .35)}
    ${foam(160, 88, 1.15, "#fff0f0")}
    <path d="M132 104 Q124 124 134 142" fill="none" stroke="#fff0f0" stroke-width="12" stroke-linecap="round"/>
    <path d="M188 104 Q198 124 188 144" fill="none" stroke="#fff0f0" stroke-width="12" stroke-linecap="round"/>
    ${bubble(88, 66, 8)} ${bubble(232, 62, 9)} ${bubble(244, 96, 6)} ${bubble(72, 98, 6)}
    ${spark(58, 48, "#ffc93c", .8)} ${spark(258, 44, "#ff6b6b", .7)}
  `)
};

const EXPERIMENTS = [
  {
    id: "walking-water", title: "Rainbow Walking Water", emoji: "🌈",
    color: "#6fd8ff", soft: "#e3f7ff", time: "15 min + wait", mess: 2, supervision: "nearby",
    question: "Can water walk uphill?",
    hero: "walking-water-hero",
    materials: ["3 clear cups", "Water", "Red, yellow and blue food coloring", "3 folded paper towels", "A tray or baking sheet"],
    ages: {
      little: {
        hook: "Watch colors climb up paper towels and meet in the middle!",
        safety: ["Keep the food coloring away from your mouth and eyes.", "Put the cups on a tray so spills are easy to wipe.", "Ask a grown-up to pour the water."],
        steps: [
          { title: "Line up three cups", text: "Put three clear cups in a row on a tray. Leave the middle cup empty.", tip: "Cups close together make a short bridge.", grownup: "Set the cups on a tray so they cannot tip.", art: "walking-water-1", say: "Line up three clear cups on a tray. Leave the middle cup empty." },
          { title: "Add two colors", text: "Ask your grown-up to add red water to one end cup and blue water to the other end cup.", tip: "Use just a few drops of color.", grownup: "Mix the food coloring into the water.", art: "walking-water-2", say: "Add red water to one end cup and blue water to the other end cup. Keep the middle cup empty." },
          { title: "Make paper bridges", text: "Fold paper towels into long strips. Put one end in each colored cup and the other end in the middle cup.", tip: "Let the paper touch the bottom of the water.", grownup: "Help fold the paper towels so they do not rip.", art: "walking-water-3", say: "Fold paper towels into long strips. Put one end in each colored cup and the other end in the middle cup." },
          { title: "Watch the colors climb", text: "Look at the paper towels. Color climbs up and drips into the middle cup. What color do you see?", tip: "This takes a little time. Check back in a few minutes.", grownup: "Keep the tray still while the water travels.", art: "walking-water-4", say: "Look at the paper towels. Color climbs up and drips into the middle cup. What color do you see?" }
        ],
        predict: {
          prompt: "What will happen to the empty middle cup?",
          options: [
            { id: "empty", emoji: "🚫", label: "It stays empty" },
            { id: "color", emoji: "🌈", label: "It fills with color" },
            { id: "tip", emoji: "💥", label: "The cups tip over" }
          ],
          answer: "color"
        },
        observe: {
          prompt: "Tap what you saw.",
          options: [
            { id: "climb", emoji: "⬆️", label: "Color climbed up the paper towel", ok: true },
            { id: "empty", emoji: "🥛", label: "The middle cup stayed empty", ok: false },
            { id: "tip", emoji: "💥", label: "The cups tipped over", ok: false }
          ]
        },
        explain: {
          title: "Water climbs like a straw",
          text: "Paper towels have tiny gaps. Water climbs up the gaps and travels into the middle cup. The colors mix together!",
          word: "Capillary action",
          wordMeaning: "Water climbing through tiny spaces.",
          realWorld: "A sponge soaks up a spill this way too."
        }
      },
      junior: {
        hook: "Build a paper-towel bridge and watch water travel uphill.",
        safety: ["Food coloring can stain hands and clothes, so wear an apron or old shirt.", "Keep cups on a tray and wipe spills right away so the floor is not slippery.", "Never taste the colored water. Wash your hands when you finish."],
        steps: [
          { title: "Set up the three cups", text: "Place three clear cups in a row on a tray. The two end cups will hold colored water. The middle cup stays empty.", tip: "Keep the cups close together so the paper towels can reach.", grownup: "Set the cups on a tray and check they are steady.", art: "walking-water-1", say: "Place three clear cups in a row on a tray. The two end cups will hold colored water. The middle cup stays empty." },
          { title: "Mix the end colors", text: "Add red food coloring to the left cup and blue food coloring to the right cup. Stir gently and predict what will happen next.", tip: "Use only a few drops so the water stays clear enough to see through.", grownup: "Add the food coloring and stir.", art: "walking-water-2", say: "Add red food coloring to the left cup and blue food coloring to the right cup. Stir gently and predict what will happen next." },
          { title: "Bridge the cups with paper towels", text: "Fold three paper towels into long strips. Place one end of each strip in an end cup and the other end in the middle cup. Make sure the paper touches the water.", tip: "The paper towel needs to touch the bottom of the water to soak it up.", grownup: "Help fold the strips so they are long enough to reach.", art: "walking-water-3", say: "Fold three paper towels into long strips. Place one end of each strip in an end cup and the other end in the middle cup. Make sure the paper touches the water." },
          { title: "Watch capillary action", text: "Watch closely. Colored water creeps up the paper towels, crosses the bridge, and drips into the middle cup. The two colors mix in the middle.", tip: "Check again after five minutes. The middle cup changes slowly.", grownup: "Keep the tray still and help check the middle cup.", art: "walking-water-4", say: "Watch closely. Colored water creeps up the paper towels, crosses the bridge, and drips into the middle cup. The two colors mix in the middle." }
        ],
        predict: {
          prompt: "What will happen to the empty middle cup after the paper towels are added?",
          options: [
            { id: "empty", emoji: "🚫", label: "It stays empty" },
            { id: "color", emoji: "🌈", label: "It slowly fills with colored water" },
            { id: "tip", emoji: "💥", label: "The cups tip over" },
            { id: "freeze", emoji: "🧊", label: "The water turns to ice" }
          ],
          answer: "color",
          reasons: [
            { id: "soak", label: "Paper towels soak up water" },
            { id: "block", label: "Paper blocks water" },
            { id: "mix", label: "Colors always mix by themselves" }
          ]
        },
        observe: {
          prompt: "Tick everything you noticed.",
          options: [
            { id: "climb", emoji: "⬆️", label: "Water crept up the paper towel", ok: true },
            { id: "middle", emoji: "🎨", label: "The middle cup changed color", ok: true },
            { id: "dry", emoji: "🏜️", label: "The paper towel stayed dry", ok: false },
            { id: "hot", emoji: "🌡️", label: "The cups got hot", ok: false }
          ]
        },
        explain: {
          title: "Tiny gaps pull water uphill",
          text: "Paper towels are full of tiny spaces between fibers. Water sticks to the fibers and creeps upward through the gaps. This is called capillary action. When the colored water reaches the middle cup, the colors mix to make a new color.",
          word: "Capillary action",
          wordMeaning: "The way water climbs through narrow spaces without being pushed.",
          realWorld: "Water also moves through the tiny spaces in a sponge when you wipe up a spill.",
          challenge: "Try it again with yellow and blue. What new color appears in the middle?"
        }
      }
    }
  },
  {
    id: "dancing-raisins", title: "Dancing Raisins", emoji: "🍇",
    color: "#b69bff", soft: "#f0ebff", time: "10 min", mess: 1, supervision: "nearby",
    question: "Will the raisins sink, float, or dance?",
    hero: "dancing-raisins-hero",
    materials: ["1 tall clear glass or plastic cup", "Fizzy water or lemon-lime soda", "A handful of raisins", "A spoon"],
    ages: {
      little: {
        hook: "Drop raisins in fizzy water and watch them dance!",
        safety: ["Never eat the raisins or drink from the cup. A grown-up handles the raisins.", "Keep the fizzy drink away from your eyes.", "Ask a grown-up to pour the drink."],
        steps: [
          { title: "Pour the fizzy drink", text: "Ask a grown-up to fill the tall cup with fizzy water or soda. Leave a little space at the top.", tip: "Use a clear cup so you can see inside.", grownup: "Pour the fizzy drink slowly.", art: "dancing-raisins-1", say: "Ask a grown-up to fill the tall cup with fizzy water or soda. Leave a little space at the top." },
          { title: "Drop in the raisins", text: "Ask a grown-up to drop a few raisins into the cup. Watch them sink to the bottom.", tip: "Use just a few raisins so they have room to move.", grownup: "Help drop the raisins in gently.", art: "dancing-raisins-2", say: "Ask a grown-up to drop a few raisins into the cup. Watch them sink to the bottom." },
          { title: "Wait and watch", text: "Look closely at the raisins. Tiny bubbles stick to them. The bubbles lift the raisins up!", tip: "Be patient. It takes a few seconds.", grownup: "Wait and watch together.", art: "dancing-raisins-3", say: "Look closely at the raisins. Tiny bubbles stick to them. The bubbles lift the raisins up!" },
          { title: "See them dance", text: "At the top, the bubbles pop and the raisins sink again. Up and down they go, like they are dancing!", tip: "Watch one raisin all the way up and down.", grownup: "Keep the cup still so the raisins can dance.", art: "dancing-raisins-4", say: "At the top, the bubbles pop and the raisins sink again. Up and down they go, like they are dancing!" }
        ],
        predict: {
          prompt: "What will the raisins do?",
          options: [
            { id: "sink", emoji: "⬇️", label: "Stay on the bottom" },
            { id: "float", emoji: "⬆️", label: "Float on top" },
            { id: "dance", emoji: "💃", label: "Dance up and down" }
          ],
          answer: "dance"
        },
        observe: {
          prompt: "Tap what you saw.",
          options: [
            { id: "bubbles", emoji: "🫧", label: "Bubbles stuck to the raisins", ok: true },
            { id: "dance", emoji: "💃", label: "Raisins went up and down", ok: true },
            { id: "purple", emoji: "🟣", label: "The water turned purple", ok: false }
          ]
        },
        explain: {
          title: "Bubbles lift the raisins",
          text: "Bubbles stick to the raisins and lift them up. At the top, the bubbles pop and the raisins sink again!",
          word: "Buoyancy",
          wordMeaning: "The push that helps things float.",
          realWorld: "A life jacket keeps you floating on water."
        }
      },
      junior: {
        hook: "Test buoyancy with raisins and carbon dioxide bubbles.",
        safety: ["Do not drink the experiment after the raisins have been in it.", "Use a plastic cup if you are worried about glass breaking.", "Keep the fizzy drink away from your eyes and wipe spills right away."],
        steps: [
          { title: "Pour the fizzy drink", text: "Fill a tall clear cup about three-quarters full with fizzy water or lemon-lime soda. The bubbles are carbon dioxide gas.", tip: "Pour slowly so the drink keeps its fizz.", grownup: "Pour the fizzy drink and set the cup on a steady table.", art: "dancing-raisins-1", say: "Fill a tall clear cup about three-quarters full with fizzy water or lemon-lime soda. The bubbles are carbon dioxide gas." },
          { title: "Add the raisins", text: "Drop a small handful of raisins into the cup. They are denser than the drink, so they sink to the bottom at first.", tip: "Use plain raisins, not chocolate-covered ones.", grownup: "Help drop the raisins in gently.", art: "dancing-raisins-2", say: "Drop a small handful of raisins into the cup. They are denser than the drink, so they sink to the bottom at first." },
          { title: "Watch bubbles attach", text: "Tiny carbon dioxide bubbles stick to the bumpy surface of each raisin. The bubbles act like tiny life jackets and make the raisin float upward.", tip: "Look closely at the raisins on the bottom.", grownup: "Wait quietly and watch the bubbles form.", art: "dancing-raisins-3", say: "Tiny carbon dioxide bubbles stick to the bumpy surface of each raisin. The bubbles act like tiny life jackets and make the raisin float upward." },
          { title: "Observe the dance", text: "When a raisin reaches the top, its bubbles pop and escape into the air. The raisin sinks again, collects new bubbles, and rises. That is why it dances up and down.", tip: "Count how many times one raisin rises.", grownup: "Keep the cup still and watch the dance together.", art: "dancing-raisins-4", say: "When a raisin reaches the top, its bubbles pop and escape into the air. The raisin sinks again, collects new bubbles, and rises. That is why it dances up and down." }
        ],
        predict: {
          prompt: "What will the raisins do in the fizzy drink?",
          options: [
            { id: "sink", emoji: "⬇️", label: "Stay on the bottom forever" },
            { id: "float", emoji: "⬆️", label: "Float on top and stay there" },
            { id: "dance", emoji: "💃", label: "Rise and sink again and again" },
            { id: "dissolve", emoji: "🫠", label: "Dissolve into the drink" }
          ],
          answer: "dance",
          reasons: [
            { id: "bubbles", label: "Bubbles stick to the raisins and lift them" },
            { id: "heavy", label: "Raisins are too heavy to move" },
            { id: "fizz", label: "The fizz pushes all the raisins to the top" }
          ]
        },
        observe: {
          prompt: "Tick everything you noticed.",
          options: [
            { id: "bubbles", emoji: "🫧", label: "Bubbles stuck to the raisins", ok: true },
            { id: "rise", emoji: "⬆️", label: "Raisins rose to the top", ok: true },
            { id: "sink", emoji: "⬇️", label: "Raisins sank back down", ok: true },
            { id: "purple", emoji: "🟣", label: "The drink turned purple", ok: false }
          ]
        },
        explain: {
          title: "Bubbles make raisins buoyant",
          text: "Carbon dioxide bubbles stick to the raisins and take up space. Together, the raisin and bubbles are less dense than the drink, so they float up. At the surface the bubbles pop, the raisin loses its bubble lift, and it sinks. This up-and-down cycle is buoyancy in action.",
          word: "Buoyancy",
          wordMeaning: "The upward push a liquid gives to an object placed in it.",
          realWorld: "Life jackets trap air to keep swimmers afloat, and submarines use air tanks to rise and sink.",
          challenge: "Try a different fizzy drink or a piece of pasta. Which one dances best?"
        }
      }
    }
  },
  {
    id: "magic-milk", title: "Magic Milk Colors", emoji: "🎨",
    color: "#ff6b9d", soft: "#ffe8f1", time: "10 min", mess: 2, supervision: "nearby",
    question: "What will the colors do when soap touches the milk?",
    hero: "magic-milk-hero",
    materials: ["A shallow plate or dish", "Milk (whole milk works best)", "Red, yellow and blue food coloring", "Dish soap", "A cotton swab"],
    ages: {
      little: {
        hook: "Make colors swirl across milk with one touch of soap!",
        safety: ["Skip this lab if anyone has a milk allergy. Do not drink the milk.", "Keep soap away from your eyes and mouth.", "Ask a grown-up to pour the soap."],
        steps: [
          { title: "Pour the milk", text: "Ask a grown-up to pour a thin layer of milk onto a shallow plate.", tip: "Just enough milk to cover the bottom.", grownup: "Pour the milk onto the plate.", art: "magic-milk-1", say: "Ask a grown-up to pour a thin layer of milk onto a shallow plate." },
          { title: "Add color drops", text: "Put a few drops of red, yellow and blue food coloring on the milk. Keep the drops apart.", tip: "Use only a few drops.", grownup: "Help squeeze the food coloring.", art: "magic-milk-2", say: "Put a few drops of red, yellow and blue food coloring on the milk. Keep the drops apart." },
          { title: "Dip the cotton swab", text: "Ask a grown-up to put a little dish soap on the tip of a cotton swab.", tip: "Just a little soap on the tip.", grownup: "Dip the cotton swab in dish soap.", art: "magic-milk-3", say: "Ask a grown-up to put a little dish soap on the tip of a cotton swab." },
          { title: "Touch the milk", text: "Touch the soapy tip to the middle of the milk. Watch the colors swirl and race away!", tip: "Do not stir. Just touch the milk.", grownup: "Hold the plate steady.", art: "magic-milk-4", say: "Touch the soapy tip to the middle of the milk. Watch the colors swirl and race away!" }
        ],
        predict: {
          prompt: "What will the colors do when soap touches the milk?",
          options: [
            { id: "still", emoji: "😴", label: "Stay still" },
            { id: "swirl", emoji: "🌀", label: "Swirl and race away" },
            { id: "ice", emoji: "🧊", label: "Turn into ice" }
          ],
          answer: "swirl"
        },
        observe: {
          prompt: "Tap what you saw.",
          options: [
            { id: "swirl", emoji: "🌀", label: "Colors swirled away from the soap", ok: true },
            { id: "still", emoji: "😴", label: "The colors stayed still", ok: false },
            { id: "ice", emoji: "🧊", label: "The milk turned to ice", ok: false }
          ]
        },
        explain: {
          title: "Soap pushes the colors",
          text: "Soap makes the top of the milk pull less strongly in one spot. The milk moves and carries the colors with it. That makes colorful swirls!",
          word: "Surface tension",
          wordMeaning: "The skin-like pull on top of water or milk.",
          realWorld: "Soap helps wash grease off dishes and hands."
        }
      },
      junior: {
        hook: "Break surface tension and watch food coloring race across milk.",
        safety: ["Skip this lab if anyone has a milk allergy. Do not drink the milk or taste the soap.", "Keep dish soap away from your eyes and mouth.", "Use a tray and wipe spills right away, because soapy milk is slippery."],
        steps: [
          { title: "Pour a shallow layer of milk", text: "Pour just enough milk into a shallow plate to cover the bottom. Whole milk works best because it contains more fat.", tip: "Keep the layer thin so the colors can move easily.", grownup: "Pour the milk and set the plate on a tray.", art: "magic-milk-1", say: "Pour just enough milk into a shallow plate to cover the bottom. Whole milk works best because it contains more fat." },
          { title: "Add drops of color", text: "Place a few drops of red, yellow and blue food coloring on the milk. Leave space between the drops so you can see them move.", tip: "Do not stir the colors yet.", grownup: "Help add the food coloring.", art: "magic-milk-2", say: "Place a few drops of red, yellow and blue food coloring on the milk. Leave space between the drops so you can see them move." },
          { title: "Prepare the soapy swab", text: "Dip the tip of a cotton swab into dish soap. The soap will break the surface tension of the milk.", tip: "Only the tip needs soap.", grownup: "Dip the cotton swab into the dish soap.", art: "magic-milk-3", say: "Dip the tip of a cotton swab into dish soap. The soap will break the surface tension of the milk." },
          { title: "Touch and watch the swirls", text: "Touch the soapy tip to the center of the milk and hold it still. The colors race away from the soap and swirl into new patterns.", tip: "Try touching a different spot to start a new swirl.", grownup: "Keep the plate steady and hold the tray.", art: "magic-milk-4", say: "Touch the soapy tip to the center of the milk and hold it still. The colors race away from the soap and swirl into new patterns." }
        ],
        predict: {
          prompt: "What will happen when the soapy swab touches the milk?",
          options: [
            { id: "still", emoji: "😴", label: "The colors will stay still" },
            { id: "swirl", emoji: "🌀", label: "The colors will swirl away from the soap" },
            { id: "ice", emoji: "🧊", label: "The milk will freeze" },
            { id: "vanish", emoji: "🫥", label: "The milk will disappear" }
          ],
          answer: "swirl",
          reasons: [
            { id: "tension", label: "Soap breaks surface tension and pushes the colors" },
            { id: "stir", label: "The swab stirs the milk" },
            { id: "cold", label: "Soap makes the milk cold" }
          ]
        },
        observe: {
          prompt: "Tick everything you noticed.",
          options: [
            { id: "swirl", emoji: "🌀", label: "Colors swirled away from the soap", ok: true },
            { id: "patterns", emoji: "🌈", label: "The colors made new patterns", ok: true },
            { id: "froze", emoji: "🧊", label: "The milk froze", ok: false },
            { id: "vanish", emoji: "🫥", label: "The milk disappeared", ok: false }
          ]
        },
        explain: {
          title: "Soap breaks surface tension",
          text: "Milk has fat and water, and its surface has a skin-like pull called surface tension. Dish soap lowers surface tension where it touches the milk. The stronger pull around that spot sets the surface in motion, carrying the food coloring along.",
          word: "Surface tension",
          wordMeaning: "The tight pull at the surface of a liquid that makes it act like a thin skin.",
          realWorld: "Soap breaks up grease on dirty dishes and helps wash germs off your hands.",
          challenge: "Try skim milk instead of whole milk. Does the swirl move faster?"
        }
      }
    }
  },
  {
    id: "shadow-play", title: "Shadow Play", emoji: "🔦",
    color: "#ffc93c", soft: "#fff6d9", time: "10 min", mess: 1, supervision: "nearby",
    question: "What happens to a shadow when the light moves closer?",
    hero: "shadow-play-hero",
    materials: ["A flashlight", "A small toy or object", "A light-colored wall", "A dark room", "Tape or chalk (optional)"],
    ages: {
      little: {
        hook: "Shine a light on a toy and make its shadow grow and shrink!",
        safety: ["Never shine the flashlight in anyone's eyes.", "Ask a grown-up to help make the room dark.", "Keep the floor clear so nobody trips."],
        steps: [
          { title: "Set up the toy", text: "Put a small toy in front of a light-colored wall. Leave some space between the toy and the wall.", tip: "A toy with a clear shape makes a good shadow.", grownup: "Help choose a safe spot with a clear floor.", art: "shadow-play-1", say: "Put a small toy in front of a light-colored wall. Leave some space between the toy and the wall." },
          { title: "Make it dark", text: "Ask a grown-up to turn off the lights. The room should be dim, not scary.", tip: "Close the curtains if it is daytime.", grownup: "Turn off the lights and keep a night-light on if needed.", art: "shadow-play-2", say: "Ask a grown-up to turn off the lights. The room should be dim, not scary." },
          { title: "Shine the light", text: "Hold the flashlight behind the toy and shine it at the wall. A shadow appears on the wall.", tip: "Keep the light away from your eyes.", grownup: "Help hold the flashlight steady.", art: "shadow-play-3", say: "Hold the flashlight behind the toy and shine it at the wall. A shadow appears on the wall." },
          { title: "Move the light", text: "Move the flashlight closer to the toy. Watch the shadow grow bigger! Move it farther away and the shadow gets smaller.", tip: "Watch the shadow, not the light.", grownup: "Help move the light slowly.", art: "shadow-play-4", say: "Move the flashlight closer to the toy. Watch the shadow grow bigger! Move it farther away and the shadow gets smaller." }
        ],
        predict: {
          prompt: "What happens to the shadow when the light moves closer?",
          options: [
            { id: "bigger", emoji: "🔍", label: "It gets bigger" },
            { id: "smaller", emoji: "🤏", label: "It gets smaller" },
            { id: "gone", emoji: "💨", label: "It disappears" }
          ],
          answer: "bigger"
        },
        observe: {
          prompt: "Tap what you saw.",
          options: [
            { id: "bigger", emoji: "🔍", label: "The shadow got bigger up close", ok: true },
            { id: "smaller", emoji: "🤏", label: "The shadow got smaller far away", ok: true },
            { id: "glow", emoji: "✨", label: "The toy glowed in the dark", ok: false }
          ]
        },
        explain: {
          title: "Light travels straight",
          text: "Light travels in straight lines. The toy blocks the light, so a dark shadow appears on the wall. Closer light makes a bigger shadow!",
          word: "Shadow",
          wordMeaning: "A dark shape made when something blocks light.",
          realWorld: "Your shadow on the sidewalk changes size during the day."
        }
      },
      junior: {
        hook: "Investigate how light travels in straight lines to make shadows.",
        safety: ["Never shine a flashlight into anyone's eyes.", "Ask a grown-up to help darken the room and clear the floor.", "Use an LED flashlight that does not get hot."],
        steps: [
          { title: "Set up the shadow stage", text: "Place a small toy a short distance in front of a light-colored wall. Make sure the floor around you is clear.", tip: "A plain wall makes the shadow easier to see.", grownup: "Help clear the floor and choose a safe spot.", art: "shadow-play-1", say: "Place a small toy a short distance in front of a light-colored wall. Make sure the floor around you is clear." },
          { title: "Darken the room", text: "Turn off the lights and close the curtains so the room is dim. A darker room makes a clearer shadow.", tip: "Keep a small night-light on if you need it.", grownup: "Turn off the lights and keep the area safe.", art: "shadow-play-2", say: "Turn off the lights and close the curtains so the room is dim. A darker room makes a clearer shadow." },
          { title: "Shine the light at the toy", text: "Hold the flashlight behind the toy and shine it toward the wall. The toy blocks the light, so a dark shadow appears on the wall.", tip: "Keep the flashlight pointed at the wall, not at anyone's eyes.", grownup: "Help hold the flashlight steady.", art: "shadow-play-3", say: "Hold the flashlight behind the toy and shine it toward the wall. The toy blocks the light, so a dark shadow appears on the wall." },
          { title: "Test near and far", text: "Move the flashlight closer to the toy. The shadow grows larger. Move it farther away and the shadow shrinks. The shadow also changes shape as you move the light to the side.", tip: "Measure the shadow with your hand or a piece of tape.", grownup: "Help move the light slowly and safely.", art: "shadow-play-4", say: "Move the flashlight closer to the toy. The shadow grows larger. Move it farther away and the shadow shrinks. The shadow also changes shape as you move the light to the side." }
        ],
        predict: {
          prompt: "What happens to the shadow when the flashlight moves closer to the toy?",
          options: [
            { id: "bigger", emoji: "🔍", label: "The shadow gets bigger" },
            { id: "smaller", emoji: "🤏", label: "The shadow gets smaller" },
            { id: "gone", emoji: "💨", label: "The shadow disappears" },
            { id: "same", emoji: "🟰", label: "The shadow stays the same size" }
          ],
          answer: "bigger",
          reasons: [
            { id: "spread", label: "Light spreads out wider around the toy" },
            { id: "bright", label: "Closer light is brighter, so the shadow grows" },
            { id: "block", label: "The toy gets bigger when the light is close" }
          ]
        },
        observe: {
          prompt: "Tick everything you noticed.",
          options: [
            { id: "bigger", emoji: "🔍", label: "The shadow got bigger when the light moved closer", ok: true },
            { id: "smaller", emoji: "🤏", label: "The shadow got smaller when the light moved farther", ok: true },
            { id: "shape", emoji: "🔄", label: "The shadow changed shape when the light moved to the side", ok: true },
            { id: "same", emoji: "🟰", label: "The shadow stayed the same size", ok: false }
          ]
        },
        explain: {
          title: "Light travels in straight lines",
          text: "Light travels in straight lines. When the toy blocks the light, a dark shadow forms on the wall. When the flashlight is closer, the toy blocks a wider cone of light, so the shadow is larger. Moving the light farther away makes the shadow smaller.",
          word: "Shadow",
          wordMeaning: "A dark area made when an object blocks light.",
          realWorld: "Sundials use shadows to tell time, and hand puppets make shadows on a wall.",
          challenge: "Try two toys at different distances. Which one makes the bigger shadow?"
        }
      }
    }
  },
  {
    id: "fizzy-volcano", title: "Fizzy Volcano", emoji: "🌋",
    color: "#ff6b6b", soft: "#ffe9e6", time: "10 min", mess: 3, supervision: "helper",
    question: "What happens when vinegar meets baking soda?",
    hero: "fizzy-volcano-hero",
    materials: ["A cup or small container", "2 spoons of baking soda", "Half a cup of vinegar", "Red food coloring (optional)", "A tray or bowl", "A spoon"],
    ages: {
      little: {
        hook: "Mix baking soda and vinegar for a foamy eruption!",
        safety: ["Do not eat or drink the mixture.", "Keep vinegar away from your eyes.", "A grown-up pours the vinegar. Keep the cup open, never put a lid on it."],
        steps: [
          { title: "Spoon in the baking soda", text: "Put two spoons of baking soda into the cup. Put the cup on a tray.", tip: "Keep the cup on the tray for easy cleanup.", grownup: "Help measure the baking soda.", art: "fizzy-volcano-1", say: "Put two spoons of baking soda into the cup. Put the cup on a tray." },
          { title: "Add a little color", text: "Ask a grown-up to add a drop of red food coloring. It makes the foam look like lava!", tip: "One or two drops is enough.", grownup: "Add the food coloring.", art: "fizzy-volcano-2", say: "Ask a grown-up to add a drop of red food coloring. It makes the foam look like lava!" },
          { title: "Pour in the vinegar", text: "Ask a grown-up to pour half a cup of vinegar into the cup. Watch closely!", tip: "Pour slowly and keep your face back.", grownup: "Pour the vinegar slowly.", art: "fizzy-volcano-3", say: "Ask a grown-up to pour half a cup of vinegar into the cup. Watch closely!" },
          { title: "Watch it fizz", text: "The mixture fizzes and foams up! Bubbles push the foam up and over the top of the cup.", tip: "Watch the foam rise on the tray.", grownup: "Keep the tray steady and wipe spills.", art: "fizzy-volcano-4", say: "The mixture fizzes and foams up! Bubbles push the foam up and over the top of the cup." }
        ],
        predict: {
          prompt: "What happens when vinegar meets baking soda?",
          options: [
            { id: "nothing", emoji: "😐", label: "Nothing happens" },
            { id: "fizz", emoji: "🫧", label: "It fizzes and foams" },
            { id: "freeze", emoji: "🧊", label: "It freezes" }
          ],
          answer: "fizz"
        },
        observe: {
          prompt: "Tap what you saw.",
          options: [
            { id: "fizz", emoji: "🫧", label: "Bubbles and foam appeared", ok: true },
            { id: "rise", emoji: "⬆️", label: "The foam rose up the cup", ok: true },
            { id: "freeze", emoji: "🧊", label: "The cup froze", ok: false }
          ]
        },
        explain: {
          title: "Bubbles make the foam",
          text: "Vinegar and baking soda mix and make gas bubbles. The bubbles push the foam up and over the cup!",
          word: "Reaction",
          wordMeaning: "When two things mix and make something new.",
          realWorld: "Baking soda can make bubbles in cake batter, too."
        }
      },
      junior: {
        hook: "Create a chemical reaction and capture the carbon dioxide gas.",
        safety: ["Do not eat or drink the mixture.", "Keep vinegar away from your eyes and mouth, and wear an apron or old shirt.", "Use a tray because the foam can overflow.", "A grown-up pours the vinegar. Never seal the cup."],
        steps: [
          { title: "Add the baking soda", text: "Put two spoons of baking soda into a cup and place the cup on a tray. Baking soda is a base.", tip: "Level the spoons so you use about the same amount each time.", grownup: "Help measure the baking soda and set the tray steady.", art: "fizzy-volcano-1", say: "Put two spoons of baking soda into a cup and place the cup on a tray. Baking soda is a base." },
          { title: "Add color for lava", text: "Add one or two drops of red food coloring to the baking soda. This is optional, but it makes the reaction easier to see.", tip: "Keep the food coloring away from your clothes.", grownup: "Add the food coloring.", art: "fizzy-volcano-2", say: "Add one or two drops of red food coloring to the baking soda. This is optional, but it makes the reaction easier to see." },
          { title: "Pour in the vinegar", text: "Slowly pour half a cup of vinegar into the cup. Vinegar is an acid. Watch what happens where the two meet.", tip: "Pour slowly so you can see the reaction start.", grownup: "Pour the vinegar slowly while you watch.", art: "fizzy-volcano-3", say: "Slowly pour half a cup of vinegar into the cup. Vinegar is an acid. Watch what happens where the two meet." },
          { title: "Observe the reaction", text: "Bubbles of carbon dioxide gas form and push the foam up and over the cup. The foam is mostly gas bubbles trapped in liquid.", tip: "Look for bubbles at the bottom and foam at the top.", grownup: "Keep the tray steady and help wipe spills.", art: "fizzy-volcano-4", say: "Bubbles of carbon dioxide gas form and push the foam up and over the cup. The foam is mostly gas bubbles trapped in liquid." }
        ],
        predict: {
          prompt: "What happens when vinegar is poured onto baking soda?",
          options: [
            { id: "nothing", emoji: "😐", label: "Nothing happens" },
            { id: "fizz", emoji: "🫧", label: "It fizzes and makes foam" },
            { id: "freeze", emoji: "🧊", label: "It freezes into ice" },
            { id: "rock", emoji: "🪨", label: "It turns into a solid rock" }
          ],
          answer: "fizz",
          reasons: [
            { id: "gas", label: "A gas is made and bubbles push the foam up" },
            { id: "melt", label: "The baking soda melts" },
            { id: "color", label: "The red color makes it fizz" }
          ]
        },
        observe: {
          prompt: "Tick everything you noticed.",
          options: [
            { id: "bubbles", emoji: "🫧", label: "Bubbles and foam appeared", ok: true },
            { id: "rise", emoji: "⬆️", label: "The foam rose up and over the cup", ok: true },
            { id: "gas", emoji: "💨", label: "Gas bubbles kept forming", ok: true },
            { id: "rock", emoji: "🪨", label: "The mixture turned into a solid rock", ok: false }
          ]
        },
        explain: {
          title: "An acid-base reaction",
          text: "Vinegar is an acid and baking soda is a base. When they mix, they react and make carbon dioxide gas. The gas bubbles get trapped in the liquid and push the foam up and over the cup. This is a chemical reaction because a new substance, carbon dioxide, is made.",
          word: "Chemical reaction",
          wordMeaning: "A change where substances mix and form new substances.",
          realWorld: "Baking cakes rise because baking soda makes carbon dioxide bubbles, and real volcanoes release gas that pushes lava upward.",
          challenge: "Try again with half as much baking soda. Does the fizz last as long?"
        }
      }
    }
  }
];

const SUPERVISION_TEXT = {
  "walking-water": {
    little: "Ask a grown-up to pour the water and help squeeze the food coloring.",
    junior: "A grown-up should pour the water, help with the food coloring, and keep the tray steady."
  },
  "dancing-raisins": {
    little: "Ask a grown-up to pour the fizzy drink into the cup.",
    junior: "A grown-up should pour the fizzy drink and keep the cup on a steady table."
  },
  "magic-milk": {
    little: "Ask a grown-up to pour the milk and dip the cotton swab in soap.",
    junior: "A grown-up should pour the milk, add the dish soap to the swab, and keep the plate on a tray."
  },
  "shadow-play": {
    little: "Ask a grown-up to help turn off the lights and keep the floor clear.",
    junior: "A grown-up should help darken the room, clear the floor, and check the flashlight is safe to use."
  },
  "fizzy-volcano": {
    little: "Ask a grown-up to pour the vinegar and keep the tray steady.",
    junior: "A grown-up should pour the vinegar, keep the tray steady, and help wipe up spills."
  }
};
const supText = (exp, age) => (SUPERVISION_TEXT[exp.id] && SUPERVISION_TEXT[exp.id][age]) || "";
const EXP_BY_ID = Object.fromEntries(EXPERIMENTS.map(e => [e.id, e]));
const STAGES = [["predict", "Predict"], ["test", "Test"], ["observe", "Observe"], ["explain", "Explain"]];

const BADGES = [
  { id: "first", emoji: "🌟", name: "First discovery", hint: "Finish 1 experiment", test: s => s.done.little.length + s.done.junior.length >= 1 },
  { id: "predictor", emoji: "🔮", name: "Prediction pro", hint: "Make 3 predictions", test: s => Object.keys(s.predictions).length >= 3 },
  { id: "observer", emoji: "🔎", name: "Sharp observer", hint: "Check observations in 3 experiments", test: s => Object.keys(s.observations).length >= 3 },
  { id: "little3", emoji: "🧸", name: "Little Lab star", hint: "Finish 3 Little Lab experiments", test: s => s.done.little.length >= 3 },
  { id: "junior3", emoji: "🔬", name: "Junior Lab scientist", hint: "Finish 3 Junior Lab experiments", test: s => s.done.junior.length >= 3 },
  { id: "both", emoji: "🤝", name: "Lab partner", hint: "Finish 1 experiment in each age", test: s => s.done.little.length >= 1 && s.done.junior.length >= 1 },
  { id: "littleAll", emoji: "🏆", name: "Little Lab champion", hint: "Finish all 5 Little Lab experiments", test: s => s.done.little.length >= EXPERIMENTS.length },
  { id: "juniorAll", emoji: "👑", name: "Junior Lab champion", hint: "Finish all 5 Junior Lab experiments", test: s => s.done.junior.length >= EXPERIMENTS.length }
];

function clean(raw) {
  const s = { age: "junior", narrate: true, done: { little: [], junior: [] }, predictions: {}, observations: {}, stickers: [] };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return s;
  if (raw.age === "little" || raw.age === "junior") s.age = raw.age;
  s.narrate = raw.narrate !== false;
  const ids = new Set(EXPERIMENTS.map(e => e.id));
  ["little", "junior"].forEach(a => {
    const list = raw.done && Array.isArray(raw.done[a]) ? raw.done[a] : [];
    s.done[a] = [...new Set(list.filter(id => ids.has(id)))];
  });
  const obj = v => v && typeof v === "object" && !Array.isArray(v) ? v : {};
  const preds = obj(raw.predictions);
  Object.keys(preds).forEach(k => {
    const m = /^(little|junior):(.+)$/.exec(k);
    if (!m || !ids.has(m[2])) return;
    const p = preds[k];
    if (p && typeof p === "object" && typeof p.choice === "string") {
      s.predictions[k] = { choice: p.choice, reason: typeof p.reason === "string" ? p.reason : "" };
    }
  });
  const obs = obj(raw.observations);
  Object.keys(obs).forEach(k => {
    const m = /^(little|junior):(.+)$/.exec(k);
    if (!m || !ids.has(m[2]) || !Array.isArray(obs[k])) return;
    s.observations[k] = [...new Set(obs[k].filter(x => typeof x === "string"))];
  });
  if (Array.isArray(raw.stickers)) s.stickers = [...new Set(raw.stickers.filter(id => BADGES.some(b => b.id === id)))];
  BADGES.forEach(b => { if (b.test(s) && !s.stickers.includes(b.id)) s.stickers.push(b.id); });
  return s;
}

function awardBadges() {
  const got = [];
  BADGES.forEach(b => {
    if (!state.stickers.includes(b.id) && b.test(state)) {
      state.stickers.push(b.id);
      got.push(b);
    }
  });
  return got;
}

function summary(raw) {
  const s = clean(raw);
  const total = EXPERIMENTS.length;
  return `Science Field Lab — Little Lab: ${s.done.little.length}/${total} experiments · Junior Lab: ${s.done.junior.length}/${total} experiments · ${s.stickers.length}/${BADGES.length} stickers.`;
}

let root = null, state = null, saveFn = null, run = null;
const ageOf = () => AGES[state.age] || AGES.junior;
const keyFor = (age, id) => `${age}:${id}`;
const predKey = () => keyFor(run.age, run.exp.id);
const isDone = (age, id) => state.done[age].includes(id);

const stopSpeech = () => READER.stop();
function speak(key, text, btn) {
  if (btn) READER.play(btn, text, key.replaceAll(":", "-"), null, () => { btn.textContent = "Audio unavailable"; });
}

const speakBtn = (label = "🔊 Read to me") => `<button type="button" class="sl-speak" data-sl="speak" data-label="${esc(label)}" aria-pressed="false">${esc(label)}</button>`;

function topBar(exit = false) {
  const back = exit
    ? `<button type="button" class="btn ghost small" data-do="exit">◀ Home</button>`
    : `<button type="button" class="btn ghost small" data-sl="home">◀ Lab</button>`;
  return `<div class="sl-top">
    ${back}
    <div class="sl-brand" aria-hidden="true">🔬 Science Field Lab</div>
    <div class="sl-ages" role="group" aria-label="Choose age group">
      ${Object.values(AGES).map(a => `<button type="button" class="sl-age-btn${state.age === a.id ? " on" : ""}" data-sl="age" data-age="${a.id}" aria-pressed="${state.age === a.id}"><span class="sl-age-emoji" aria-hidden="true">${a.emoji}</span><span><b>${esc(a.name)}</b><small>${esc(a.who)}</small></span></button>`).join("")}
    </div>
    <button type="button" class="sl-toggle" data-sl="narrate" aria-pressed="${state.narrate}">${state.narrate ? "🔊 Read aloud on" : "🔇 Read aloud off"}</button>
  </div>`;
}

function rail(activeStage) {
  const idx = STAGES.findIndex(s => s[0] === activeStage);
  return `<ol class="sl-rail" aria-label="Experiment steps">${STAGES.map(([id, label], i) => {
    const cls = i < idx ? " is-done" : i === idx ? " now" : "";
    return `<li class="sl-rail-item${cls}"${i === idx ? ' aria-current="step"' : ""}><span class="sl-rail-n">${i < idx ? "✓" : i + 1}</span><span class="sl-rail-label">${label}</span></li>`;
  }).join("")}</ol>`;
}

function specimenCard() {
  const { exp, age } = run, data = exp.ages[age];
  return `<aside class="sl-specimen sl-specimen-mini">
    <div class="sl-specimen-art">${ART[exp.hero]}</div>
    <p class="sl-specimen-kicker">Experiment ${EXPERIMENTS.indexOf(exp) + 1} of ${EXPERIMENTS.length}</p>
    <h2 class="sl-specimen-title">${exp.emoji} ${esc(exp.title)}</h2>
    <p class="sl-specimen-q">${esc(exp.question)}</p>
    <div class="sl-specimen-note"><b>${exp.supervision === "helper" ? "🧑‍🔬 Grown-up helper needed" : "👀 Grown-up nearby"}</b><p>${esc(supText(exp, age))}</p></div>
    <details class="sl-safety-mini"><summary>🦺 Safety notes</summary><ul>${data.safety.map(s => `<li>${esc(s)}</li>`).join("")}</ul></details>
  </aside>`;
}

function render(html, opts = {}) {
  stopSpeech();
  if (!root) return;
  root.innerHTML = html;
  if (opts.scroll !== false) window.scrollTo(0, 0);
  const h = root.querySelector(".sl-focus");
  if (h) {
    h.tabIndex = -1;
    try { h.focus({ preventScroll: true }); } catch (e) { try { h.focus(); } catch (e2) { } }
  }
  if (opts.autoSay !== false && state.narrate && run && run.say) {
    const btn = root.querySelector('[data-sl="speak"]');
    speak(run.say.key, run.say.text, btn);
  }
}

function home() {
  run = null;
  const age = state.age, a = AGES[age];
  const doneCount = state.done[age].length, total = EXPERIMENTS.length;
  const cards = EXPERIMENTS.map((e, i) => {
    const done = isDone(age, e.id), hook = e.ages[age].hook;
    return `<button type="button" class="sl-card${done ? " is-done" : ""}" data-sl="open" data-id="${e.id}" style="--sl-c:${e.color};--sl-soft:${e.soft}">
      <span class="sl-card-art">${ART[e.hero]}</span>
      <span class="sl-card-body">
        <span class="sl-card-meta"><span class="sl-num">${i + 1}</span><span class="sl-chip">⏱ ${esc(e.time)}</span><span class="sl-chip">${e.mess === 1 ? "🧹 Easy clean" : e.mess === 2 ? "🧽 Some mess" : "🧼 Tray needed"}</span>${e.supervision === "helper" ? `<span class="sl-chip sl-chip-help">🧑‍🔬 Grown-up helper</span>` : ""}</span>
        <b class="sl-card-title">${e.emoji} ${esc(e.title)}</b>
        <span class="sl-card-q">${esc(e.question)}</span>
        <span class="sl-card-hook">${esc(hook)}</span>
        <span class="sl-card-go">${done ? "✓ Discovery done · Do it again" : "Start experiment"} <span aria-hidden="true">→</span></span>
      </span>
    </button>`;
  }).join("");
  const stickers = BADGES.map(b => {
    const got = state.stickers.includes(b.id);
    return `<li class="sl-sticker${got ? " got" : ""}"><span class="sl-sticker-e" aria-hidden="true">${got ? b.emoji : "🔒"}</span><b>${esc(b.name)}</b><small>${got ? "Earned!" : esc(b.hint)}</small></li>`;
  }).join("");
  render(`<div class="sl-root sl-age-${age}">
    ${topBar(true)}
    <section class="sl-hero">
      <div class="sl-hero-copy">
        <p class="sl-kicker">Hands-on science for two ages</p>
        <h1 class="sl-title sl-focus">Science Field Lab</h1>
        <p class="sl-lead">Pick a kitchen-table experiment, make a prediction, test it, and find out why it works.</p>
        <div class="sl-hero-age"><span class="sl-age-pill">${a.emoji} ${esc(a.name)} · ${esc(a.who)}</span><p>${esc(a.blurb)}</p></div>
        <div class="sl-progress"><div class="sl-progress-top"><b>${esc(a.name)} discoveries</b><span>${doneCount} of ${total}</span></div><div class="sl-progress-bar" role="img" aria-label="${doneCount} of ${total} experiments finished"><i style="width:${Math.round(doneCount / total * 100)}%"></i></div></div>
      </div>
      <div class="sl-hero-art">${ART["lab-bench"]}</div>
    </section>
    <section class="sl-shelf-section">
      <div class="sl-section-head"><h2>Choose an experiment</h2><p>Every experiment has illustrated steps, read-aloud narration, a prediction, an observation check and a safety plan.</p></div>
      <div class="sl-shelf">${cards}</div>
    </section>
    <section class="sl-sticker-section">
      <div class="sl-section-head"><h2>Lab notebook stickers</h2><p>${state.stickers.length} of ${BADGES.length} earned. Finish experiments and make predictions to collect them.</p></div>
      <ul class="sl-stickers">${stickers}</ul>
    </section>
    <footer class="sl-footer"><p>🧑‍🔬 Grown-ups: every experiment lists safety notes and a grown-up job. Stay nearby and help with pouring, tying and anything sharp or hot.</p></footer>
  </div>`, { autoSay: false });
}

function openExperiment(id) {
  const exp = EXP_BY_ID[id];
  if (!exp) return home();
  const age = state.age;
  const saved = state.predictions[keyFor(age, id)];
  run = {
    exp, age, stage: "intro", step: 0,
    checked: {}, grownupOk: false,
    prediction: saved && saved.choice ? saved.choice : null,
    reason: saved && saved.reason ? saved.reason : "",
    obsSelected: new Set(), obsChecked: false,
    justCompleted: false, newBadges: [], say: null
  };
  renderIntro(false);
}

function renderIntro(autoSay = false) {
  const { exp, age } = run, data = exp.ages[age], done = isDone(age, exp.id);
  const materials = exp.materials.map((m, i) => `<li><button type="button" class="sl-mat" data-sl="material" data-i="${i}" aria-pressed="${!!run.checked[i]}"><span class="sl-box" aria-hidden="true">${run.checked[i] ? "✓" : ""}</span><span>${esc(m)}</span></button></li>`).join("");
  const safety = data.safety.map(s => `<li>${esc(s)}</li>`).join("");
  run.say = { key: `intro:${exp.id}:${age}`, text: `${exp.title}. ${data.hook} ${exp.question} Safety: ${data.safety.join(" ")} ${supText(exp, age)}` };
  render(`<div class="sl-root sl-age-${age}" style="--sl-c:${exp.color};--sl-soft:${exp.soft}">
    ${topBar(false)}
    <div class="sl-spread">
      <aside class="sl-specimen">
        <div class="sl-specimen-art">${ART[exp.hero]}</div>
        <p class="sl-specimen-kicker">Experiment ${EXPERIMENTS.indexOf(exp) + 1} of ${EXPERIMENTS.length}</p>
        <h1 class="sl-specimen-title sl-focus">${exp.emoji} ${esc(exp.title)}</h1>
        <p class="sl-specimen-q">${esc(exp.question)}</p>
        <p class="sl-specimen-hook">${esc(data.hook)}</p>
        <div class="sl-meta"><span>⏱ ${esc(exp.time)}</span><span>${exp.mess === 1 ? "🧹 Easy clean" : exp.mess === 2 ? "🧽 Some mess" : "🧼 Tray needed"}</span>${done ? `<span class="sl-done-tag">✓ Done in ${esc(AGES[age].name)}</span>` : ""}</div>
        <div class="sl-specimen-note"><b>${exp.supervision === "helper" ? "🧑‍🔬 Grown-up helper needed" : "👀 Grown-up nearby"}</b><p>${esc(supText(exp, age))}</p></div>
      </aside>
      <article class="sl-page">
        <div class="sl-page-head"><div><p class="sl-kicker">Before you begin</p><h2>Get your lab ready</h2></div>${speakBtn("🔊 Read safety")}</div>
        <section class="sl-block"><h3>What you need</h3><ul class="sl-mats">${materials}</ul></section>
        <section class="sl-block sl-safety"><h3>🦺 Safety first</h3><ul>${safety}</ul></section>
        <section class="sl-block sl-supervision"><h3>🧑‍🔬 Grown-up job</h3><p>${esc(supText(exp, age))}</p></section>
        <button type="button" class="sl-gate${run.grownupOk ? " on" : ""}" data-sl="grownup" aria-pressed="${run.grownupOk}"><span class="sl-box" aria-hidden="true">${run.grownupOk ? "✓" : ""}</span><span>${age === "little" ? "My grown-up is here and we read the safety notes." : "A grown-up is with me and we read the safety notes."}</span></button>
        <div class="sl-actions"><button type="button" class="sl-btn" data-sl="start"${run.grownupOk ? "" : " disabled"}>Make my prediction <span aria-hidden="true">→</span></button></div>
        <p class="sl-fine">${age === "little" ? "Your grown-up can help you read the steps." : "You can change your prediction later if you get new ideas."}</p>
      </article>
    </div>
  </div>`, { autoSay });
}

function renderPredict(autoSay = true) {
  const { exp, age } = run, data = exp.ages[age], p = data.predict, selected = run.prediction;
  const opts = p.options.map(o => `<button type="button" class="sl-opt${selected === o.id ? " on" : ""}" data-sl="predict" data-id="${o.id}" aria-pressed="${selected === o.id}"><span class="sl-opt-e" aria-hidden="true">${o.emoji}</span><span class="sl-opt-label">${esc(o.label)}</span><span class="sl-radio" aria-hidden="true"></span></button>`).join("");
  const reasons = age === "junior" && p.reasons
    ? `<div class="sl-reasons" id="sl-reasons"${selected ? "" : " hidden"}><h3>Why do you think so? <small>(optional)</small></h3><div class="sl-reason-list">${p.reasons.map(r => `<button type="button" class="sl-reason${run.reason === r.id ? " on" : ""}" data-sl="reason" data-id="${r.id}" aria-pressed="${run.reason === r.id}">${esc(r.label)}</button>`).join("")}</div></div>`
    : "";
  run.say = { key: `predict:${exp.id}:${age}`, text: `${p.prompt} ${p.options.map(o => o.label).join(". ")}` };
  render(`<div class="sl-root sl-age-${age}" style="--sl-c:${exp.color};--sl-soft:${exp.soft}">
    ${topBar(false)}
    <div class="sl-spread">
      ${specimenCard()}
      <article class="sl-page">
        ${rail("predict")}
        <div class="sl-page-head"><div><p class="sl-kicker">Step 1 of 4 · Predict</p><h2 class="sl-focus">${esc(p.prompt)}</h2></div>${speakBtn("🔊 Read question")}</div>
        <div class="sl-predict-art">${ART[exp.hero]}</div>
        <div class="sl-options" role="group" aria-label="Prediction choices">${opts}</div>
        ${reasons}
        <div class="sl-actions"><button type="button" class="btn ghost" data-sl="intro">◀ Safety &amp; materials</button><button type="button" class="sl-btn" data-sl="predict-next"${selected ? "" : " disabled"}>Test my prediction <span aria-hidden="true">→</span></button></div>
        <p class="sl-fine">${age === "little" ? "There is no wrong guess. Scientists guess, then test!" : "A prediction is a careful guess. You will compare it with what really happens."}</p>
      </article>
    </div>
  </div>`, { autoSay });
}

function renderStep(autoSay = true) {
  const { exp, age, step } = run, data = exp.ages[age], s = data.steps[step], total = data.steps.length;
  const dots = data.steps.map((_, i) => `<i class="${i === step ? "now" : i < step ? "is-done" : ""}"></i>`).join("");
  run.say = { key: `step:${exp.id}:${age}:${step}`, text: `${s.title}. ${s.text} ${s.tip ? "Tip: " + s.tip : ""}` };
  render(`<div class="sl-root sl-age-${age}" style="--sl-c:${exp.color};--sl-soft:${exp.soft}">
    ${topBar(false)}
    <div class="sl-spread">
      ${specimenCard()}
      <article class="sl-page">
        ${rail("test")}
        <div class="sl-page-head"><div><p class="sl-kicker">Step 2 of 4 · Test · Step ${step + 1} of ${total}</p><h2 class="sl-focus">${esc(s.title)}</h2></div>${speakBtn("🔊 Read this step")}</div>
        <div class="sl-step-art">${ART[s.art]}</div>
        <div class="sl-dots" role="img" aria-label="Step ${step + 1} of ${total}">${dots}</div>
        <p class="sl-step-text">${esc(s.text)}</p>
        ${s.grownup ? `<div class="sl-grownup"><span aria-hidden="true">🧑‍🔬</span><p><b>Grown-up job:</b> ${esc(s.grownup)}</p></div>` : ""}
        ${s.tip ? `<div class="sl-tip"><span aria-hidden="true">💡</span><p><b>${age === "little" ? "Try this" : "Scientist tip"}:</b> ${esc(s.tip)}</p></div>` : ""}
        <div class="sl-actions"><button type="button" class="btn ghost" data-sl="step-back">◀ ${step === 0 ? "Prediction" : "Back"}</button><button type="button" class="sl-btn" data-sl="step-next">${step === total - 1 ? "What did I notice? →" : "Next step →"}</button></div>
      </article>
    </div>
  </div>`, { autoSay });
}

function renderObserve(autoSay = true) {
  const { exp, age } = run, data = exp.ages[age], o = data.observe, checked = run.obsChecked;
  const opts = [...o.options, {id:"other",emoji:"🔍",label:"I saw something different"}].map(opt => {
    const sel = run.obsSelected.has(opt.id);
    let cls = "sl-obs";
    if (sel) cls += " on";
    const mark = sel ? "✓" : "";
    return `<button type="button" class="${cls}" data-sl="obs" data-id="${opt.id}" aria-pressed="${sel}"${checked ? " disabled" : ""}><span class="sl-opt-e" aria-hidden="true">${opt.emoji}</span><span class="sl-opt-label">${esc(opt.label)}</span><span class="sl-obs-mark" aria-hidden="true">${mark}</span></button>`;
  }).join("");
  let feedback = "";
  if (checked) {
    const pred = state.predictions[predKey()];
    const predOpt = pred ? data.predict.options.find(x => x.id === pred.choice) : null;
    const answerOpt = data.predict.options.find(x => x.id === data.predict.answer);
    const matched = pred && pred.choice === data.predict.answer;
    const correctLabels = o.options.filter(x => x.ok).map(x => x.label);
    feedback = `<div class="sl-note${matched ? " good" : " surprise"}" role="status">
      <p><b>${matched ? "🎯 Your prediction matches the usual result!" : "A different prediction helps us ask new questions."}</b></p>
      <p>${predOpt ? `You predicted: <b>${esc(predOpt.label)}</b>. ` : ""}What usually happens: <b>${esc(answerOpt ? answerOpt.label : correctLabels[0])}</b>.</p>
      <p>Did your test turn out differently? Compare what you saw with a grown-up. Change one thing and test again.</p>
      <button type="button" class="sl-btn" data-sl="to-explain">Why did it happen? <span aria-hidden="true">→</span></button>
    </div>`;
  }
  run.say = checked ? null : { key: `observe:${exp.id}:${age}`, text: `${o.prompt} ${o.options.map(x => x.label).join(". ")}` };
  render(`<div class="sl-root sl-age-${age}" style="--sl-c:${exp.color};--sl-soft:${exp.soft}">
    ${topBar(false)}
    <div class="sl-spread">
      ${specimenCard()}
      <article class="sl-page">
        ${rail("observe")}
        <div class="sl-page-head"><div><p class="sl-kicker">Step 3 of 4 · Observe</p><h2 class="sl-focus">${esc(o.prompt)}</h2></div>${checked ? "" : speakBtn("🔊 Read question")}</div>
        <div class="sl-step-art">${ART[data.steps[data.steps.length - 1].art]}</div>
        <div class="sl-options" role="group" aria-label="Observation choices">${opts}</div>
        ${checked ? feedback : `<div class="sl-actions"><button type="button" class="btn ghost" data-sl="to-steps">◀ Back to steps</button><button type="button" class="sl-btn" data-sl="obs-check"${run.obsSelected.size ? "" : " disabled"}>Save what I saw <span aria-hidden="true">→</span></button></div><p class="sl-fine">${age === "little" ? "Tap everything you saw. You can pick more than one." : "Select every observation that matches what happened, then check your answer."}</p>`}
      </article>
    </div>
  </div>`, { autoSay: autoSay && !checked });
}

function completeExperiment() {
  const { exp, age } = run;
  const newly = !state.done[age].includes(exp.id);
  if (newly) state.done[age].push(exp.id);
  const got = awardBadges();
  if (newly || got.length) saveFn && saveFn();
  run.justCompleted = newly;
  run.newBadges = got;
}

function renderExplain(autoSay = true) {
  const { exp, age } = run, data = exp.ages[age], ex = data.explain;
  const pred = state.predictions[predKey()];
  const predOpt = pred ? data.predict.options.find(x => x.id === pred.choice) : null;
  const answerOpt = data.predict.options.find(x => x.id === data.predict.answer);
  const matched = pred && pred.choice === data.predict.answer;
  const badges = (run.newBadges || []).map(b => `<li><span aria-hidden="true">${b.emoji}</span> ${esc(b.name)}</li>`).join("");
  run.say = { key: `explain:${exp.id}:${age}`, text: `${ex.title}. ${ex.text} Science word: ${ex.word}. ${ex.wordMeaning} ${ex.realWorld}` };
  render(`<div class="sl-root sl-age-${age}" style="--sl-c:${exp.color};--sl-soft:${exp.soft}">
    ${topBar(false)}
    <div class="sl-spread">
      ${specimenCard()}
      <article class="sl-page">
        ${rail("explain")}
        <div class="sl-page-head"><div><p class="sl-kicker">Step 4 of 4 · Explain</p><h2 class="sl-focus">${esc(ex.title)}</h2></div>${speakBtn("🔊 Read the science")}</div>
        <div class="sl-step-art">${ART[exp.hero]}</div>
        <p class="sl-step-text">${esc(ex.text)}</p>
        <div class="sl-word"><p class="sl-word-kicker">Science word</p><p class="sl-word-big">${esc(ex.word)}</p><p>${esc(ex.wordMeaning)}</p></div>
        <div class="sl-real"><h3>🌍 Where you see it</h3><p>${esc(ex.realWorld)}</p></div>
        ${ex.challenge ? `<div class="sl-tip"><span aria-hidden="true">🧪</span><p><b>Try it again:</b> ${esc(ex.challenge)}</p></div>` : ""}
        <div class="sl-recap"><h3>Your prediction vs. what happened</h3><p>${predOpt ? `You predicted <b>${esc(predOpt.label)}</b>. ` : ""}What usually happens: <b>${esc(answerOpt ? answerOpt.label : "")}</b>. ${matched ? "Your prediction matched!" : "Surprises help scientists learn!"}</p></div>
        ${run.justCompleted ? `<div class="sl-complete" role="status"><b>🎉 Discovery complete!</b><p>You finished ${esc(exp.title)} in ${esc(AGES[age].name)}.</p>${badges ? `<p>New sticker${(run.newBadges || []).length > 1 ? "s" : ""}:</p><ul class="sl-newbadges">${badges}</ul>` : ""}</div>` : ""}
        <div class="sl-actions"><button type="button" class="sl-btn" data-sl="home">Try another experiment <span aria-hidden="true">→</span></button><button type="button" class="btn ghost" data-sl="again">Do it again</button></div>
      </article>
    </div>
  </div>`, { autoSay });
}

const actions = {
  home: () => home(),
  open: b => openExperiment(b.dataset.id),
  age: b => {
    const next = b.dataset.age;
    if (!AGES[next] || next === state.age) return;
    state.age = next;
    saveFn && saveFn();
    if (run) openExperiment(run.exp.id); else home();
  },
  narrate: b => {
    state.narrate = !state.narrate;
    saveFn && saveFn();
    if (!state.narrate) stopSpeech();
    b.setAttribute("aria-pressed", String(state.narrate));
    b.textContent = state.narrate ? "🔊 Read aloud on" : "🔇 Read aloud off";
    if (state.narrate && run && run.say) {
      const sb = root.querySelector('[data-sl="speak"]');
      speak(run.say.key, run.say.text, sb);
    }
  },
  speak: b => { if (run && run.say) speak(run.say.key, run.say.text, b); },
  material: b => {
    if (!run) return;
    const i = b.dataset.i;
    run.checked[i] = !run.checked[i];
    b.setAttribute("aria-pressed", String(!!run.checked[i]));
    const box = b.querySelector(".sl-box");
    if (box) box.textContent = run.checked[i] ? "✓" : "";
  },
  grownup: b => {
    if (!run) return;
    run.grownupOk = !run.grownupOk;
    b.classList.toggle("on", run.grownupOk);
    b.setAttribute("aria-pressed", String(run.grownupOk));
    const box = b.querySelector(".sl-box");
    if (box) box.textContent = run.grownupOk ? "✓" : "";
    const start = root.querySelector('[data-sl="start"]');
    if (start) start.disabled = !run.grownupOk;
  },
  start: () => {
    if (!run || !run.grownupOk) return;
    run.stage = "predict";
    renderPredict(true);
  },
  intro: () => { if (run) { run.stage = "intro"; renderIntro(false); } },
  predict: b => {
    if (!run) return;
    run.prediction = b.dataset.id;
    root.querySelectorAll('[data-sl="predict"]').forEach(x => {
      const on = x.dataset.id === run.prediction;
      x.classList.toggle("on", on);
      x.setAttribute("aria-pressed", String(on));
    });
    const reasons = root.querySelector("#sl-reasons");
    if (reasons) reasons.hidden = false;
    const next = root.querySelector('[data-sl="predict-next"]');
    if (next) next.disabled = false;
  },
  reason: b => {
    if (!run) return;
    run.reason = run.reason === b.dataset.id ? "" : b.dataset.id;
    root.querySelectorAll('[data-sl="reason"]').forEach(x => {
      const on = x.dataset.id === run.reason;
      x.classList.toggle("on", on);
      x.setAttribute("aria-pressed", String(on));
    });
  },
  "predict-next": () => {
    if (!run || !run.prediction) return;
    state.predictions[predKey()] = { choice: run.prediction, reason: run.reason || "" };
    saveFn && saveFn();
    run.stage = "test";
    run.step = 0;
    renderStep(true);
  },
  "step-back": () => {
    if (!run) return;
    if (run.step === 0) { run.stage = "predict"; renderPredict(false); }
    else { run.step--; renderStep(true); }
  },
  "step-next": () => {
    if (!run) return;
    const total = run.exp.ages[run.age].steps.length;
    if (run.step >= total - 1) { run.stage = "observe"; renderObserve(true); }
    else { run.step++; renderStep(true); }
  },
  obs: b => {
    if (!run || run.obsChecked) return;
    const id = b.dataset.id;
    if (run.obsSelected.has(id)) run.obsSelected.delete(id); else run.obsSelected.add(id);
    const on = run.obsSelected.has(id);
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", String(on));
    const check = root.querySelector('[data-sl="obs-check"]');
    if (check) check.disabled = run.obsSelected.size === 0;
  },
  "obs-check": () => {
    if (!run || !run.obsSelected.size) return;
    run.obsChecked = true;
    state.observations[predKey()] = [...run.obsSelected];
    saveFn && saveFn();
    renderObserve(false);
  },
  "to-steps": () => {
    if (!run) return;
    run.stage = "test";
    run.step = run.exp.ages[run.age].steps.length - 1;
    renderStep(false);
  },
  "to-explain": () => {
    if (!run) return;
    run.stage = "explain";
    completeExperiment();
    renderExplain(true);
  },
  again: () => { if (run) openExperiment(run.exp.id); }
};

function handleClick(e) {
  const t = e.target instanceof Element ? e.target : e.target && e.target.parentElement;
  const b = t && t.closest ? t.closest("[data-sl]") : null;
  if (!b || b.disabled) return;
  const a = b.dataset.sl;
  if (actions[a]) actions[a](b);
}

function start(r, st, save) {
  stop();
  root = r;
  saveFn = typeof save === "function" ? save : () => {};
  if (!st || typeof st !== "object" || Array.isArray(st)) st = clean(null);
  Object.assign(st, clean(st));
  state = st;
  root.addEventListener("click", handleClick);
  home();
}

function stop() {
  stopSpeech();
  if (root) root.removeEventListener("click", handleClick);
  root = null;
  run = null;
}

window.SCIENCE_LAB = { AGES, EXPERIMENTS, BADGES, clean, start, stop, summary };
})();
