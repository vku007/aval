/**
 * Band rects and the Leave gutter test. Classic global: CampaignLayout.
 * No Phaser. flags.battle does not change heights.
 * The stock band is two rows: gestures, then effects.
 */
const CampaignLayout = {
  GUTTER: 44,
  CLEARANCE: 12,

  bands(width, height, flags) {
    const w = positive(width) ? width : 0;
    const names = ['title', 'status', 'stock', 'map', 'dock', 'garrison', 'hint', 'message', 'session'];
    if (!positive(height)) {
      const empty = {};
      names.forEach((name) => {
        empty[name] = { x: 0, y: 0, w, h: 0 };
      });
      return empty;
    }
    const dock = flags && flags.dock ? 64 : 0;
    const garrison = flags && flags.dock && flags.garrison ? 40 : 0;
    const heights = {
      title: 36,
      status: 48,
      stock: 96,
      dock,
      garrison,
      hint: 22,
      message: 22,
      session: 56
    };
    const fixed = names.reduce((sum, name) => sum + (name === 'map' ? 0 : heights[name]), 0);
    heights.map = Math.max(0, height - fixed);
    const out = {};
    let y = 0;
    names.forEach((name) => {
      const h = heights[name];
      out[name] = { x: 0, y, w, h };
      y += h;
    });
    return out;
  },

  // Hexes fit this rect. The dock shortens the band under it and must not move the field.
  hexField(width, height) {
    return this.bands(width, height, { dock: false, garrison: false }).map;
  },

  leaveSlot(mapRect, hexes, hexSize) {
    const rect = mapRect || {};
    const x = typeof rect.x === 'number' ? rect.x : 0;
    const y = typeof rect.y === 'number' ? rect.y : 0;
    const w = typeof rect.w === 'number' ? rect.w : 0;
    const h = typeof rect.h === 'number' ? rect.h : 0;
    if (!(w >= this.GUTTER) || !(h >= this.GUTTER)) return { place: 'session' };
    const slot = { x: x + w - this.GUTTER, y, w: this.GUTTER, h: this.GUTTER };
    const list = Array.isArray(hexes) ? hexes : [];
    const size = typeof hexSize === 'number' ? hexSize : 0;
    for (let i = 0; i < list.length; i += 1) {
      const center = list[i];
      if (!center || typeof center.x !== 'number' || typeof center.y !== 'number') continue;
      if (!(rectToHexDistance(slot, center, size) >= this.CLEARANCE)) return { place: 'session' };
    }
    return { place: 'gutter', rect: slot };
  }
};

function positive(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function rectToHexDistance(rect, center, size) {
  if (!(size > 0) || !Number.isFinite(size)) return pointToRect(center, rect);
  return rectToPolygonDistance(rect, hexPolygon(center, size));
}

function hexPolygon(center, size) {
  const local = CampaignHex.localPoints(size);
  const points = [];
  for (let i = 0; i < local.length; i += 2) {
    points.push({ x: center.x + local[i], y: center.y + local[i + 1] });
  }
  return points;
}

function rectToPolygonDistance(rect, poly) {
  if (polygonHitsRect(rect, poly)) return 0;
  const corners = rectCorners(rect);
  let min = Infinity;
  for (let i = 0; i < corners.length; i += 1) {
    const c = corners[i];
    const d = corners[(i + 1) % corners.length];
    for (let j = 0; j < poly.length; j += 1) {
      const a = poly[j];
      const b = poly[(j + 1) % poly.length];
      min = Math.min(min, segmentDistance(a, b, c, d));
    }
  }
  return min;
}

function polygonHitsRect(rect, poly) {
  for (let i = 0; i < poly.length; i += 1) {
    if (pointInRect(poly[i], rect)) return true;
  }
  const corners = rectCorners(rect);
  for (let i = 0; i < corners.length; i += 1) {
    if (pointInConvex(corners[i], poly)) return true;
  }
  for (let i = 0; i < corners.length; i += 1) {
    const c = corners[i];
    const d = corners[(i + 1) % corners.length];
    for (let j = 0; j < poly.length; j += 1) {
      if (segmentsIntersect(poly[j], poly[(j + 1) % poly.length], c, d)) return true;
    }
  }
  return false;
}

function rectCorners(rect) {
  return [
    { x: rect.x, y: rect.y },
    { x: rect.x + rect.w, y: rect.y },
    { x: rect.x + rect.w, y: rect.y + rect.h },
    { x: rect.x, y: rect.y + rect.h }
  ];
}

function pointInRect(point, rect) {
  return point.x >= rect.x && point.x <= rect.x + rect.w
    && point.y >= rect.y && point.y <= rect.y + rect.h;
}

function pointToRect(point, rect) {
  const dx = Math.max(rect.x - point.x, 0, point.x - (rect.x + rect.w));
  const dy = Math.max(rect.y - point.y, 0, point.y - (rect.y + rect.h));
  return Math.hypot(dx, dy);
}

function pointInConvex(point, poly) {
  let sign = 0;
  for (let i = 0; i < poly.length; i += 1) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const cross = (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x);
    if (Math.abs(cross) <= 1e-9) continue;
    const next = cross > 0 ? 1 : -1;
    if (sign === 0) sign = next;
    else if (next !== sign) return false;
  }
  return true;
}

function segmentsIntersect(a, b, c, d) {
  const d1 = cross(c, d, a);
  const d2 = cross(c, d, b);
  const d3 = cross(a, b, c);
  const d4 = cross(a, b, d);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) {
    return true;
  }
  if (Math.abs(d1) <= 1e-9 && onSegment(c, d, a)) return true;
  if (Math.abs(d2) <= 1e-9 && onSegment(c, d, b)) return true;
  if (Math.abs(d3) <= 1e-9 && onSegment(a, b, c)) return true;
  if (Math.abs(d4) <= 1e-9 && onSegment(a, b, d)) return true;
  return false;
}

function cross(a, b, point) {
  return (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x);
}

function onSegment(a, b, point) {
  return point.x <= Math.max(a.x, b.x) + 1e-9 && point.x >= Math.min(a.x, b.x) - 1e-9
    && point.y <= Math.max(a.y, b.y) + 1e-9 && point.y >= Math.min(a.y, b.y) - 1e-9;
}

function segmentDistance(a, b, c, d) {
  if (segmentsIntersect(a, b, c, d)) return 0;
  return Math.min(
    pointToSegment(a, c, d),
    pointToSegment(b, c, d),
    pointToSegment(c, a, b),
    pointToSegment(d, a, b)
  );
}

function pointToSegment(point, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const length = dx * dx + dy * dy;
  if (length === 0) return Math.hypot(point.x - a.x, point.y - a.y);
  const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / length));
  return Math.hypot(point.x - (a.x + t * dx), point.y - (a.y + t * dy));
}

this.CampaignLayout = CampaignLayout;
