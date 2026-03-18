// ==========================================
// algorithms.js — Core Graphics Algorithms
// ==========================================

// DDA Line — steps via floating-point increments
function ddaLine(x0, y0, x1, y1) {
  const pts = [];
  const dx = x1-x0, dy = y1-y0;
  const steps = Math.max(Math.abs(dx), Math.abs(dy));
  if (steps === 0) return [{x:x0,y:y0}];
  const xi = dx/steps, yi = dy/steps;
  let x = x0, y = y0;
  for (let i = 0; i <= steps; i++) {
    pts.push({x:Math.round(x), y:Math.round(y)});
    x += xi; y += yi;
  }
  return pts;
}

// Bresenham — integer decision parameter
function bresenhamLine(x0, y0, x1, y1) {
  const pts = [];
  let dx = Math.abs(x1-x0), dy = Math.abs(y1-y0);
  let sx = x0<x1?1:-1, sy = y0<y1?1:-1, err = dx-dy;
  while (true) {
    pts.push({x:x0,y:y0});
    if (x0===x1 && y0===y1) break;
    const e2 = 2*err;
    if (e2 > -dy) { err -= dy; x0 += sx; }
    if (e2 <  dx) { err += dx; y0 += sy; }
  }
  return pts;
}

// Midpoint Circle — 8-way symmetry
function midpointCircle(cx, cy, r) {
  const pts = [];
  let x = 0, y = r, p = 1-r;
  const push8 = (x,y) => pts.push(
    {x:cx+x,y:cy+y},{x:cx-x,y:cy+y},{x:cx+x,y:cy-y},{x:cx-x,y:cy-y},
    {x:cx+y,y:cy+x},{x:cx-y,y:cy+x},{x:cx+y,y:cy-x},{x:cx-y,y:cy-x}
  );
  push8(x,y);
  while (x < y) {
    x++;
    p = p<0 ? p+2*x+1 : p+2*(x- --y)+1;
    push8(x,y);
  }
  return pts;
}

// Flood Fill — scanline BFS
function floodFill(ctx, sx, sy, fillColor) {
  const {width:w, height:h} = ctx.canvas;
  const img = ctx.getImageData(0,0,w,h);
  const d = img.data;
  const at = (x,y) => (y*w+x)*4;
  const i0 = at(sx,sy);
  const [tr,tg,tb,ta] = [d[i0],d[i0+1],d[i0+2],d[i0+3]];
  const fc = hexToRgb(fillColor);
  if (tr===fc.r && tg===fc.g && tb===fc.b && ta===255) return;
  const q = [[sx,sy]], seen = new Uint8Array(w*h);
  seen[sy*w+sx] = 1;
  while (q.length) {
    const [x,y] = q.shift();
    const i = at(x,y);
    if (d[i]!==tr||d[i+1]!==tg||d[i+2]!==tb||d[i+3]!==ta) continue;
    d[i]=fc.r; d[i+1]=fc.g; d[i+2]=fc.b; d[i+3]=255;
    for (const [nx,ny] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]]) {
      if (nx>=0&&nx<w&&ny>=0&&ny<h&&!seen[ny*w+nx]) { seen[ny*w+nx]=1; q.push([nx,ny]); }
    }
  }
  ctx.putImageData(img,0,0);
}

function hexToRgb(hex) {
  return { r:parseInt(hex.slice(1,3),16), g:parseInt(hex.slice(3,5),16), b:parseInt(hex.slice(5,7),16) };
}
