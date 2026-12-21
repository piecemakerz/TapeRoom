import React from 'react';
import { MAP_SIZE } from '../data/interpolation';

/*
 * Original schematic Summoner's Rift terrain (static, memoized).
 * Screen space is MAP_SIZE (600) square: Blue base bottom-left, Red base top-right.
 * The river runs along the y = x diagonal. Baron (197,172) sits on its north-east bank
 * and Dragon (398,406) on its south-west bank. Dynamic structures, pits, markers and
 * players are drawn by the parent; this layer only paints ground.
 * Jungle geometry is authored once for the Blue half and rotated 180° about the
 * board centre for the Red half.
 */

type Pt = readonly [number, number];

const CENTER = MAP_SIZE / 2;
const INV_SQRT2 = Math.SQRT1_2;

const fmt = (n: number) => Number(n.toFixed(1));

/** Catmull-Rom spline through the points, emitted as cubic Bézier segments. */
function smoothPath(points: readonly Pt[], closed: boolean): string {
  const n = points.length;
  const at = (i: number): Pt => (closed ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))]);
  let d = `M ${fmt(points[0][0])} ${fmt(points[0][1])}`;
  const segments = closed ? n : n - 1;
  for (let i = 0; i < segments; i += 1) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += ` C ${fmt(c1x)} ${fmt(c1y)} ${fmt(c2x)} ${fmt(c2y)} ${fmt(p2[0])} ${fmt(p2[1])}`;
  }
  return closed ? `${d} Z` : d;
}

/** Scales a closed outline about its centroid (used for inner contour rings). */
function scaledRing(points: readonly Pt[], scale: number): string {
  const cx = points.reduce((sum, p) => sum + p[0], 0) / points.length;
  const cy = points.reduce((sum, p) => sum + p[1], 0) / points.length;
  return smoothPath(
    points.map(([x, y]) => [cx + (x - cx) * scale, cy + (y - cy) * scale] as const),
    true,
  );
}

/** Lobed brush clump centred on (cx, cy), long axis rotated by angleDeg. */
function brushClump(cx: number, cy: number, halfLength: number, angleDeg: number): string {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const points: Pt[] = [];
  for (let k = 0; k < 10; k += 1) {
    const theta = (k / 10) * Math.PI * 2;
    const lobe = k % 2 === 0 ? 1 : 0.8;
    const u = halfLength * Math.cos(theta) * lobe;
    const v = halfLength * 0.46 * Math.sin(theta) * lobe;
    points.push([cx + u * cos - v * sin, cy + u * sin + v * cos]);
  }
  return smoothPath(points, true);
}

/** River-aligned coordinates: `along` follows the diagonal, `normal` > 0 points north-east. */
function fromRiverFrame(cx: number, cy: number, along: number, normal: number): Pt {
  return [cx + (along + normal) * INV_SQRT2, cy + (along - normal) * INV_SQRT2];
}

/** Organic basin dug into the bank on `landSign` side of the river around a pit. */
function pitBasin(cx: number, cy: number, landSign: 1 | -1) {
  const outline: Pt[] = [];
  const rim: Pt[] = [];
  const count = 24;
  for (let k = 0; k < count; k += 1) {
    const theta = (k / count) * Math.PI * 2;
    const wobble = 1 + 0.07 * Math.sin(3 * theta + 0.6);
    const along = 27 * Math.cos(theta) * wobble;
    const normal = landSign * (6 + 25 * Math.sin(theta) * wobble);
    const point = fromRiverFrame(cx, cy, along, normal);
    outline.push(point);
    if (Math.sin(theta) > 0.12) rim.push(point);
  }
  return { outline: smoothPath(outline, true), rim: smoothPath(rim, false) };
}

/* River banks in the (a, b) diagonal frame: x = a + b, y = a - b. Width varies and bends toward each pit. */
const RIVER_STATIONS: ReadonlyArray<readonly [number, number, number]> = [
  // [a, north-east bank b, south-west bank b]
  [66, 9, -11],
  [86, 15, -12],
  [110, 24, -10],
  [150, 11, -16],
  [184, 4, -26],
  [220, 17, -13],
  [260, 25, -9],
  [300, 15, -15],
  [340, 9, -25],
  [370, 14, -17],
  [402, 26, -2],
  [440, 16, -11],
  [480, 10, -24],
  [520, 12, -15],
  [540, 11, -9],
];

const riverNorthEast = RIVER_STATIONS.map(([a, ne]) => [a + ne, a - ne] as const);
const riverSouthWest = RIVER_STATIONS.map(([a, , sw]) => [a + sw, a - sw] as const);
const RIVER_PATH = smoothPath([...riverNorthEast, ...[...riverSouthWest].reverse()], true);
const RIVER_FLOW_PATH = smoothPath(
  RIVER_STATIONS.slice(1, -1).map(([a, ne, sw]) => {
    const b = (ne + sw) / 2;
    return [a + b, a - b] as const;
  }),
  false,
);

const BARON_BASIN = pitBasin(197, 172, 1);
const DRAGON_BASIN = pitBasin(398, 406, -1);

/* Blue-half jungle wall masses (west = top-side, south = bot-side). Red half is the 180° rotation. */
const JUNGLE_WALLS: ReadonlyArray<{ points: readonly Pt[]; major?: boolean }> = [
  { points: [[74, 130], [100, 148], [124, 170], [146, 196], [150, 218], [136, 238], [110, 242], [86, 234], [74, 214], [70, 172]] },
  { points: [[96, 288], [122, 274], [150, 274], [170, 284], [174, 302], [160, 324], [134, 338], [108, 340], [92, 326], [88, 306]], major: true },
  { points: [[166, 228], [186, 240], [204, 256], [220, 274], [232, 294], [226, 304], [208, 294], [190, 276], [174, 258], [162, 240]] },
  { points: [[74, 374], [100, 364], [130, 366], [154, 374], [166, 390], [158, 406], [132, 422], [104, 424], [82, 414], [72, 396]], major: true },
  { points: [[420, 478], [438, 486], [452, 498], [462, 512], [458, 524], [440, 526], [418, 522], [404, 506], [404, 490]] },
  { points: [[272, 452], [300, 442], [330, 444], [352, 456], [366, 474], [358, 494], [330, 508], [296, 508], [268, 498], [256, 480], [260, 464]], major: true },
  { points: [[306, 354], [322, 360], [336, 374], [344, 390], [340, 404], [326, 402], [314, 390], [304, 374], [300, 362]] },
  { points: [[176, 486], [200, 474], [222, 478], [234, 494], [228, 514], [204, 524], [180, 520], [168, 504]] },
  { points: [[238, 410], [256, 402], [272, 408], [276, 422], [262, 432], [244, 430], [234, 420]] },
];

/* Worn jungle paths between walls, including the approaches into each pit basin. */
const JUNGLE_PATHS: ReadonlyArray<readonly Pt[]> = [
  [[72, 256], [118, 258], [158, 240], [186, 212]],
  [[92, 352], [140, 352], [184, 330], [228, 328]],
  [[168, 250], [186, 290], [196, 326]],
  [[384, 534], [386, 500], [392, 462], [400, 428]],
  [[268, 382], [306, 420], [352, 428], [394, 418]],
  [[244, 534], [246, 494], [240, 456], [218, 428]],
];

const BRUSH_CLUMPS: ReadonlyArray<readonly [number, number, number, number]> = [
  [84, 272, 9, 90],
  [148, 252, 8, -30],
  [196, 336, 9, -45],
  [174, 220, 7, 45],
  [304, 430, 8, -45],
  [300, 524, 10, 0],
  [430, 462, 7, 45],
  [118, 350, 8, 0],
];

const CANOPY_PATH = JUNGLE_WALLS.map(({ points }) => smoothPath(points, true)).join(' ');
const CONTOUR_PATH = JUNGLE_WALLS.flatMap(({ points, major }) =>
  major ? [scaledRing(points, 0.62), scaledRing(points, 0.3)] : [scaledRing(points, 0.58)],
).join(' ');
const BRUSH_PATH = BRUSH_CLUMPS.map(([x, y, length, angle]) => brushClump(x, y, length, angle)).join(' ');
const JUNGLE_PATH_D = JUNGLE_PATHS.map((points) => smoothPath(points, false)).join(' ');

/* Stepped base plateau (Blue orientation; Red reuses it rotated). */
const BASE_PLATEAU = 'M 0 432 C 70 434 128 462 150 500 C 166 528 172 566 170 600 L 0 600 Z';
const BASE_TIERS =
  'M 0 470 C 58 472 104 492 122 522 C 134 546 138 574 136 600 M 0 510 C 46 512 80 528 94 548 C 102 562 104 584 104 600';

const LANE_PATH =
  'M 58 542 Q 45 480 48 380 L 48 113 Q 48 48 113 48 L 380 48 Q 480 45 542 58 M 58 542 L 542 58 M 58 542 Q 120 555 220 552 L 487 552 Q 552 552 552 487 L 552 220 Q 555 120 542 58';

const RED_HALF = `rotate(180 ${CENTER} ${CENTER})`;

export const TacticalTerrain = React.memo<{ idPrefix: string }>(({ idPrefix }) => {
  const id = (name: string) => `${idPrefix}-${name}`;
  const url = (name: string) => `url(#${id(name)})`;

  const jungleHalf = (
    <>
      <path d={JUNGLE_PATH_D} fill="none" stroke="#243630" strokeOpacity="0.85" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round" />
      <path d={JUNGLE_PATH_D} fill="none" stroke="#2a3f37" strokeOpacity="0.5" strokeWidth="1" strokeDasharray="1 6" strokeLinecap="round" />
      <path className="terrain-canopy" fill={url('canopy')} d={CANOPY_PATH} />
      <path className="terrain-contour" d={CONTOUR_PATH} />
      <path className="terrain-brush" d={BRUSH_PATH} />
    </>
  );

  return (
    <>
      <defs>
        <clipPath id={id('board')}>
          <rect width={MAP_SIZE} height={MAP_SIZE} rx="14" />
        </clipPath>
        <linearGradient id={id('floor')} x1="0%" y1="100%" x2="100%" y2="0%">
          <stop offset="0%" stopColor="#0b1719" />
          <stop offset="50%" stopColor="#0d1915" />
          <stop offset="100%" stopColor="#130f14" />
        </linearGradient>
        <radialGradient id={id('blue-wash')} cx="0%" cy="100%" r="48%">
          <stop offset="0%" stopColor="#00AEEF" stopOpacity="0.2" />
          <stop offset="100%" stopColor="#00AEEF" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id('red-wash')} cx="100%" cy="0%" r="48%">
          <stop offset="0%" stopColor="#F43F5E" stopOpacity="0.17" />
          <stop offset="100%" stopColor="#F43F5E" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id('river')} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0f3d48" />
          <stop offset="50%" stopColor="#14606a" />
          <stop offset="100%" stopColor="#0f3d48" />
        </linearGradient>
        <pattern id={id('canopy')} width="22" height="20" patternUnits="userSpaceOnUse">
          <rect width="22" height="20" fill="#172c25" />
          <path d="M1 16L9 5L14 12L18 9L22 17" fill="#203b32" stroke="#356051" strokeOpacity="0.32" />
        </pattern>
        <radialGradient id={id('blue-plateau')} cx="0%" cy="100%" r="95%">
          <stop offset="0%" stopColor="#163a52" />
          <stop offset="100%" stopColor="#0c1c27" />
        </radialGradient>
        <radialGradient id={id('red-plateau')} cx="0%" cy="100%" r="95%">
          <stop offset="0%" stopColor="#40192a" />
          <stop offset="100%" stopColor="#1c1019" />
        </radialGradient>
      </defs>

      <g clipPath={url('board')} aria-hidden="true">
        <rect width={MAP_SIZE} height={MAP_SIZE} fill={url('floor')} />
        <rect width={MAP_SIZE} height={MAP_SIZE} fill={url('blue-wash')} />
        <rect width={MAP_SIZE} height={MAP_SIZE} fill={url('red-wash')} />

        {/* Jungle: wall masses, ridge contours, brush and worn paths (Blue half, then Red half rotated). */}
        <g className="terrain-landmasses">
          {jungleHalf}
          <g transform={RED_HALF}>{jungleHalf}</g>
        </g>

        {/* River: variable-width banks, pit basins opening onto the channel, faint current line. */}
        <g className="river-layer">
          <path d={RIVER_PATH} fill="none" stroke="#0a2328" strokeWidth="8" strokeLinejoin="round" />
          <path d={BARON_BASIN.outline} fill="none" stroke="#0a2328" strokeWidth="8" />
          <path d={DRAGON_BASIN.outline} fill="none" stroke="#0a2328" strokeWidth="8" />
          <path d={RIVER_PATH} fill={url('river')} />
          <path d={RIVER_PATH} fill="none" stroke="#4fa3a0" strokeOpacity="0.5" strokeWidth="1.4" />
          <path d={BARON_BASIN.outline} fill="#0c3640" />
          <path d={DRAGON_BASIN.outline} fill="#0c3640" />
          <path d={BARON_BASIN.rim} fill="none" stroke="#4fa3a0" strokeOpacity="0.6" strokeWidth="1.4" />
          <path d={DRAGON_BASIN.rim} fill="none" stroke="#4fa3a0" strokeOpacity="0.6" strokeWidth="1.4" />
          <path d={RIVER_FLOW_PATH} fill="none" stroke="#a9d6cf" strokeOpacity="0.28" strokeWidth="1.2" strokeDasharray="5 14" strokeLinecap="round" />
        </g>

        {/* Bases: stepped plateaus, deliberately geometric versus the organic jungle. */}
        <g className="base-silhouettes">
          <path d={BASE_PLATEAU} fill={url('blue-plateau')} stroke="#2b7896" strokeOpacity="0.75" strokeWidth="2" />
          <path d={BASE_TIERS} fill="none" stroke="#4f97b3" strokeOpacity="0.32" strokeWidth="1" />
          <g transform={RED_HALF}>
            <path d={BASE_PLATEAU} fill={url('red-plateau')} stroke="#8a3a4f" strokeOpacity="0.75" strokeWidth="2" />
            <path d={BASE_TIERS} fill="none" stroke="#b05a70" strokeOpacity="0.3" strokeWidth="1" />
          </g>
        </g>

        {/* Three lanes crossing jungle and river. */}
        <g className="lane-layer" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d={LANE_PATH} stroke="#788885" strokeOpacity="0.7" strokeWidth="24" />
          <path d={LANE_PATH} stroke="#293739" strokeWidth="21" />
          <path d={LANE_PATH} stroke="#8fa5a2" strokeOpacity="0.16" strokeWidth="15" />
          <path d={LANE_PATH} stroke="#c4d4cf" strokeOpacity="0.24" strokeWidth="1.2" strokeDasharray="2 10" />
        </g>
        <path d="M58 517L80 530V554L58 567L36 554V530Z M58 531L69 542L58 553L47 542Z" fill="#0b2b44" stroke="#3ab7e8" strokeWidth="3" />
        <path d="M58 517L80 530V554L58 567L36 554V530Z M58 531L69 542L58 553L47 542Z" transform={RED_HALF} fill="#391526" stroke="#ef6681" strokeWidth="3" />
      </g>

      <text x="14" y="588" fill="#71d8f8" fillOpacity="0.85" fontSize="10" fontWeight="700">BLUE BASE</text>
      <text x="586" y="22" textAnchor="end" fill="#ff9dad" fillOpacity="0.85" fontSize="10" fontWeight="700">RED BASE</text>
      <text x={CENTER} y="589" textAnchor="middle" fill="#a8b9b8" fontSize="12" letterSpacing="0.4">
        SCHEMATIC · SOURCE POSITIONS
      </text>
    </>
  );
});

TacticalTerrain.displayName = 'TacticalTerrain';
