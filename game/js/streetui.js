/* Copyright © 2026 GHOSTLINE. All rights reserved.
   Proprietary and confidential. This file is part of GHOSTLINE.
   Copying, modifying or redistributing it, in whole or in part, is
   prohibited without written permission. See legal/copyright.html. */
/* ============ GHOSTLINE v5 — THE STREET (map renderer) ============ */
/* A real district map, not a node diagram:

     - a river cutting the corner, with a bank and two bridges
     - a street grid with named roads (SABLE ST, MARROW RD, KESTREL AVE)
     - building footprints inside the blocks
     - the elevated rail crossing the map
     - places drawn as blocks with a roof marker, labelled
     - a camera-coverage wash that shows where you are watched, which is
       literally the thing the trail number represents

   Everything is in map units 0..100 and projected once, so it survives any
   aspect ratio. */

const StreetUI = (() => {
  let cv = null, ctx = null, raf = 0, hovered = null, routeTo = null;
  let onPick = null, t0 = 0;

  const C = {
    water: 'rgba(94,207,238,.085)', waterLine: 'rgba(94,207,238,.22)',
    block: 'rgba(99,255,162,.038)', blockEdge: 'rgba(99,255,162,.10)',
    bldg: 'rgba(99,255,162,.075)', bldgEdge: 'rgba(99,255,162,.16)',
    road: 'rgba(99,255,162,.13)', roadLit: 'rgba(99,255,162,.40)',
    cam: 'rgba(255,95,95,.055)', camEdge: 'rgba(255,95,95,.13)',
    rail: 'rgba(255,195,94,.20)',
    here: 'rgba(99,255,162,.95)', shop: 'rgba(255,195,94,.92)',
    street: 'rgba(180,140,255,.9)', service: 'rgba(94,207,238,.9)',
    home: 'rgba(200,255,221,.95)',
  };

  const colorFor = p =>
    p.kind === 'home' ? C.home : p.kind === 'shop' ? C.shop :
    p.kind === 'street' ? C.street : C.service;

  /* ---------------------------------------------------------------- */
  /* the named street grid — drawn under the roads, labelled like a map */
  const GRID = [
    /* verticals: x, label at bottom */
    { x: 26, label: 'ROOK ST' }, { x: 40, label: 'MARROW RD' },
    { x: 54, label: 'KESTREL AVE' }, { x: 68, label: 'SABLE ST' },
    { x: 82, label: 'MERIDIAN' },
    /* horizontals: y, label at left */
    { y: 30, label: 'DOCK ROW' }, { y: 46, label: 'RAIL LINE' },
    { y: 62, label: 'NIGHTSOIL' }, { y: 78, label: 'QUIET WAY' },
  ];

  /* camera coverage: circles that make the "watched" parts of the map visible */
  const CAMS = [
    { x: 63, y: 58, r: 13 },   // mall plaza
    { x: 44, y: 33, r: 11 },   // tech row
    { x: 34, y: 52, r: 10 },   // bank corner
    { x: 76, y: 26, r: 9 },    // clinic
  ];

  function project(w, h) {
    const pad = 10;
    return {
      x: u => pad + (u / 100) * (w - pad * 2),
      y: u => pad + (u / 100) * (h - pad * 2),
      px: u => ((w - pad * 2) / 100) * u,
      py: u => ((h - pad * 2) / 100) * u,
      s: Math.min((w - pad * 2) / 100, (h - pad * 2) / 100),
    };
  }

  /* ---------------------------------------------------------------- */
  function drawWater(p) {
    /* the river runs from the north-west corner to the south edge */
    ctx.save();
    ctx.beginPath();
    const pts = [[0, 4], [18, 9], [34, 20], [43, 34], [48, 50], [52, 66], [58, 82], [62, 100]];
    ctx.moveTo(p.x(pts[0][0]), p.y(pts[0][1]));
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const mx = (a[0] + b[0]) / 2 + 3, my = (a[1] + b[1]) / 2;
      ctx.quadraticCurveTo(p.x(mx), p.y(my), p.x(b[0]), p.y(b[1]));
    }
    ctx.lineTo(p.x(0), p.y(100));
    ctx.closePath();
    ctx.fillStyle = C.water; ctx.fill();
    ctx.strokeStyle = C.waterLine; ctx.lineWidth = 1.1; ctx.stroke();

    /* two bridges over it, because a map without crossings is a drawing */
    [[38, 26], [47, 58]].forEach(([x, y]) => {
      ctx.strokeStyle = 'rgba(99,255,162,.22)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(p.x(x - 3), p.y(y - 1.6));
      ctx.lineTo(p.x(x + 3), p.y(y + 1.6));
      ctx.stroke();
    });
    ctx.restore();
  }

  function drawBlocks(p) {
    Street.BLOCKS.forEach(b => {
      const x = p.x(b.x), y = p.y(b.y), w = p.px(b.w), h = p.py(b.h);
      ctx.fillStyle = C.block;
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = C.blockEdge; ctx.lineWidth = .8;
      ctx.strokeRect(x + .5, y + .5, w - 1, h - 1);

      /* a few footprints inside each block so it reads as built-up */
      const cols = Math.max(2, Math.floor(b.w / 4));
      const rows = Math.max(1, Math.floor(b.h / 4));
      const gw = w / cols, gh = h / rows;
      for (let i = 0; i < cols; i++) {
        for (let j = 0; j < rows; j++) {
          if ((i + j) % 3 === 2) continue;          // gaps read as courtyards
          const inset = Math.min(gw, gh) * .16;
          ctx.fillStyle = C.bldg;
          ctx.fillRect(x + i * gw + inset, y + j * gh + inset, gw - inset * 2, gh - inset * 2);
        }
      }
    });
  }

  function drawGridStreets(p, w, h) {
    ctx.strokeStyle = C.road;
    ctx.lineWidth = 1.4;
    GRID.forEach(g => {
      ctx.beginPath();
      if (g.x != null) { ctx.moveTo(p.x(g.x), p.y(2)); ctx.lineTo(p.x(g.x), p.y(98)); }
      else { ctx.moveTo(p.x(2), p.y(g.y)); ctx.lineTo(p.x(98), p.y(g.y)); }
      ctx.stroke();
    });
    /* road names, small and dim, like a street atlas */
    ctx.font = '7px ui-monospace,monospace';
    ctx.fillStyle = 'rgba(99,255,162,.30)';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    GRID.forEach(g => {
      if (g.x != null) {
        ctx.save();
        ctx.translate(p.x(g.x), p.y(97));
        ctx.rotate(-Math.PI / 2);
        ctx.fillText(g.label, 0, 0);
        ctx.restore();
      } else {
        ctx.textAlign = 'left';
        ctx.fillText(g.label, p.x(1.5), p.y(g.y) - 5);
        ctx.textAlign = 'center';
      }
    });
  }

  function drawRail(p) {
    ctx.strokeStyle = C.rail;
    ctx.lineWidth = 2.4;
    ctx.setLineDash([9, 4]);
    Street.RAIL.forEach(r => {
      ctx.beginPath();
      ctx.moveTo(p.x(r.x1), p.y(r.y1));
      ctx.lineTo(p.x(r.x2), p.y(r.y2));
      ctx.stroke();
    });
    ctx.setLineDash([]);
    /* sleepers */
    ctx.strokeStyle = 'rgba(255,195,94,.14)';
    ctx.lineWidth = 1;
    Street.RAIL.forEach(r => {
      for (let t = 0.04; t < 1; t += 0.055) {
        const x = r.x1 + (r.x2 - r.x1) * t, y = r.y1 + (r.y2 - r.y1) * t;
        ctx.beginPath();
        ctx.moveTo(p.x(x), p.y(y - 1.4));
        ctx.lineTo(p.x(x), p.y(y + 1.4));
        ctx.stroke();
      }
    });
  }

  function drawCameras(p, time) {
    CAMS.forEach(c => {
      const x = p.x(c.x), y = p.y(c.y), r = p.px(c.r);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,95,95,.10)');
      g.addColorStop(1, 'rgba(255,95,95,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = C.camEdge; ctx.lineWidth = .7;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    });
  }

  function drawRoutes(p) {
    const lit = new Set();
    let path = null;
    if (routeTo) {
      path = Street.route(Street.S.at, routeTo);
      for (let i = 1; i < path.length; i++) lit.add([path[i - 1], path[i]].sort().join('|'));
    }
    Street.ROADS.forEach(([a, b]) => {
      const A = Street.place(a), B = Street.place(b);
      if (!A || !B) return;
      const isLit = lit.has([a, b].sort().join('|'));
      ctx.strokeStyle = isLit ? C.roadLit : 'rgba(99,255,162,.075)';
      ctx.lineWidth = isLit ? 3.4 : 1.6;
      if (isLit) { ctx.shadowColor = 'rgba(99,255,162,.5)'; ctx.shadowBlur = 8; }
      ctx.beginPath();
      ctx.moveTo(p.x(A.x), p.y(A.y));
      ctx.lineTo(p.x(B.x), p.y(B.y));
      ctx.stroke();
      ctx.shadowBlur = 0;
    });

    /* a marching dot along the chosen route, so it reads as a walk */
    if (path && path.length > 1) {
      const t = ((performance.now() / 1400) % 1);
      const seg = Math.min(path.length - 2, Math.floor(t * (path.length - 1)));
      const local = t * (path.length - 1) - seg;
      const A = Street.place(path[seg]), B = Street.place(path[seg + 1]);
      const x = A.x + (B.x - A.x) * local, y = A.y + (B.y - A.y) * local;
      ctx.beginPath();
      ctx.arc(p.x(x), p.y(y), 3, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(200,255,221,.95)'; ctx.fill();
    }
  }

  function drawPlaces(p, time) {
    Street.PLACES.forEach(pl => {
      const x = p.x(pl.x), y = p.y(pl.y);
      const here = Street.S.at === pl.id;
      const isHover = hovered === pl.id;
      const col = colorFor(pl);

      /* footprint: a building block under the marker */
      const bw = 7.5 * p.s, bh = 5.5 * p.s;
      ctx.fillStyle = here ? 'rgba(99,255,162,.18)' : 'rgba(2,10,6,.72)';
      ctx.fillRect(x - bw / 2, y - bh / 2, bw, bh);
      ctx.strokeStyle = here ? col : 'rgba(99,255,162,.22)';
      ctx.lineWidth = here ? 1.6 : .9;
      ctx.strokeRect(x - bw / 2 + .5, y - bh / 2 + .5, bw - 1, bh - 1);

      if (here) {
        const k = 0.5 + 0.5 * Math.sin(time / 420);
        ctx.beginPath();
        ctx.arc(x, y, 8 + k * 6, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(99,255,162,' + (0.34 * (1 - k * 0.6)) + ')';
        ctx.lineWidth = 2; ctx.stroke();
      }
      if (isHover) {
        ctx.beginPath();
        ctx.arc(x, y, 8, 0, Math.PI * 2);
        ctx.strokeStyle = col; ctx.lineWidth = 1.2; ctx.stroke();
      }

      /* the marker itself */
      ctx.beginPath();
      ctx.arc(x, y, here ? 4.2 : 3, 0, Math.PI * 2);
      ctx.fillStyle = here ? '#02170c' : 'rgba(2,10,6,.95)';
      ctx.fill();
      ctx.strokeStyle = col; ctx.lineWidth = here ? 2.2 : 1.4; ctx.stroke();
      ctx.beginPath();
      ctx.arc(x, y, here ? 1.7 : 1, 0, Math.PI * 2);
      ctx.fillStyle = col; ctx.fill();

      /* label plate */
      ctx.font = (here || isHover ? '700 ' : '600 ') + '8px ui-monospace,monospace';
      const label = pl.short;
      const tw = ctx.measureText(label).width;
      const lx = x - tw / 2, ly = y + bh / 2 + 6;
      ctx.fillStyle = 'rgba(2,8,5,.88)';
      ctx.fillRect(lx - 3.5, ly - 6, tw + 7, 10.5);
      ctx.fillStyle = here || isHover ? col : 'rgba(99,255,162,.66)';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, x, ly - .5);
    });
  }

  function drawFrame(w, h) {
    ctx.strokeStyle = 'rgba(99,255,162,.10)';
    ctx.lineWidth = 1;
    ctx.strokeRect(.5, .5, w - 1, h - 1);
  }

  /* ---------------------------------------------------------------- */
  function draw(time) {
    if (!cv || !cv.isConnected) return;
    const rect = cv.getBoundingClientRect();
    if (rect.width < 2 || rect.height < 2) { raf = requestAnimationFrame(draw); return; }
    const dpr = window.devicePixelRatio || 1;
    const W = Math.round(rect.width * dpr), H = Math.round(rect.height * dpr);
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const w = rect.width, h = rect.height;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const p = project(w, h);
    drawWater(p);
    drawBlocks(p);
    drawGridStreets(p, w, h);
    drawRail(p);
    drawCameras(p, time);
    drawRoutes(p);
    drawPlaces(p, time);
    drawFrame(w, h);

    raf = requestAnimationFrame(draw);
  }

  function hitTest(w, h, clientX, clientY, rect) {
    const p = project(w, h);
    let best = null, bd = 22;
    Street.PLACES.forEach(pl => {
      const d = Math.hypot(p.x(pl.x) - (clientX - rect.left), p.y(pl.y) - (clientY - rect.top));
      if (d < bd) { bd = d; best = pl.id; }
    });
    return best;
  }

  /* ---------------------------------------------------------------- */
  function mount(canvas, pick) {
    cv = canvas; ctx = cv.getContext('2d');
    onPick = pick || null;
    hovered = null; routeTo = null;

    cv.onpointermove = e => {
      const rect = cv.getBoundingClientRect();
      const id = hitTest(rect.width, rect.height, e.clientX, e.clientY, rect);
      if (id && id !== hovered) {
        hovered = id;
        routeTo = (id !== Street.S.at) ? id : null;
        if (onPick && onPick.hover) onPick.hover(id);
      } else if (!id && hovered) {
        hovered = null; routeTo = null;
        if (onPick && onPick.hover) onPick.hover(null);
      }
    };
    cv.onpointerleave = () => {
      hovered = null; routeTo = null;
      if (onPick && onPick.hover) onPick.hover(null);
    };
    cv.onclick = e => {
      const rect = cv.getBoundingClientRect();
      const id = hitTest(rect.width, rect.height, e.clientX, e.clientY, rect);
      if (id && onPick && onPick.tap) onPick.tap(id);
    };

    t0 = performance.now();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(draw);
  }

  function unmount() {
    cancelAnimationFrame(raf);
    raf = 0; cv = null; ctx = null;
  }

  return { mount, unmount, colorFor, CAMS, GRID };
})();
