// ==========================================
// tools.js — Drawing Tool Implementations
// All shape previews, commits, and tool state
// ==========================================

let currentTool = 'pencil';
let isDrawing   = false;
let startX = 0, startY = 0;
let lastX  = 0, lastY  = 0;
let brushSize = 3;

// ── Tool switching ────────────────────────
function setTool(name) {
  // Commit any active text first
  if (currentTool === 'text') commitText();

  currentTool = name;
  document.querySelectorAll('.rt').forEach(b => b.classList.remove('active'));
  const btn = document.getElementById('btn-' + name);
  if (btn) btn.classList.add('active');
  const label = name.replace('-fill',' (filled)').replace(/^\w/, c => c.toUpperCase());
  document.getElementById('statusTool').textContent = label;

  // Update cursor class on overlayCanvas
  const ov = document.getElementById('overlayCanvas');
  ov.className = '';
  const cursors = {
    pencil:'cursor-none', brush:'cursor-none', spray:'cursor-none',
    eraser:'cursor-eraser', fill:'cursor-cell', text:'cursor-text',
    pick:'cursor-copy', select:'cursor-crosshair',
    line:'cursor-crosshair', rect:'cursor-crosshair', 'rect-fill':'cursor-crosshair',
    circle:'cursor-crosshair','circle-fill':'cursor-crosshair',
    rounded:'cursor-crosshair',triangle:'cursor-crosshair',arrow:'cursor-crosshair'
  };
  ov.classList.add(cursors[name] || 'cursor-crosshair');
}

function selectSize(s) {
  brushSize = s;
  document.querySelectorAll('.size-row').forEach(r =>
    r.classList.toggle('active', parseInt(r.dataset.s) === s)
  );
}

// ── Stroke style helpers ──────────────────
function applyStrokeStyle(c, color, size) {
  c.lineWidth = size;
  c.strokeStyle = color;
  const style = document.getElementById('outlineStyle').value;
  if (style === 'dash') c.setLineDash([size*3, size*2]);
  else if (style === 'dot') c.setLineDash([size, size*2]);
  else c.setLineDash([]);
}

function applyFillStyle(c, fgColor, bgColor) {
  const fill = document.getElementById('fillStyle').value;
  if (fill === 'fg') c.fillStyle = fgColor;
  else if (fill === 'bg') c.fillStyle = bgColor;
  return fill !== 'none';
}

// ── Point-render (for algo-based drawing) ─
function drawPoints(c, pts, color, size) {
  c.fillStyle = color;
  for (const p of pts) {
    c.beginPath();
    c.arc(p.x, p.y, size/2, 0, Math.PI*2);
    c.fill();
  }
}

// ── Pencil — FAST native path (no pixel loop)
function startPencil(c, x, y, color, size) {
  isDrawing = true; lastX = x; lastY = y;
  c.strokeStyle = color;
  c.lineWidth = size;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.setLineDash([]);
  c.beginPath();
  c.moveTo(x, y);
  // Draw a tiny dot for single clicks
  c.lineTo(x + 0.1, y);
  c.stroke();
}
function movePencil(c, x, y, color, size) {
  if (!isDrawing) return;
  c.strokeStyle = color;
  c.lineWidth = size;
  c.lineCap = 'round';
  c.lineJoin = 'round';
  c.setLineDash([]);
  c.beginPath();
  c.moveTo(lastX, lastY);
  c.lineTo(x, y);
  c.stroke();
  lastX = x; lastY = y;
}

// ── Brush — same as pencil but larger & round cap
function startBrush(c, x, y, color, size) { startPencil(c, x, y, color, size * 2); }
function moveBrush(c, x, y, color, size)  { movePencil(c,  x, y, color, size * 2); }

// ── Eraser ────────────────────────────────
function startEraser(c, x, y, size) {
  isDrawing = true; lastX = x; lastY = y;
  c.fillStyle = '#ffffff';
  c.fillRect(x - size/2, y - size/2, size, size);
}
function moveEraser(c, x, y, size) {
  if (!isDrawing) return;
  // Draw a white rectangle (square eraser like Paint)
  c.fillStyle = '#ffffff';
  // Fill along path for smooth erasing
  const pts = ddaLine(lastX, lastY, x, y);
  for (const p of pts) c.fillRect(p.x - size/2, p.y - size/2, size, size);
  lastX = x; lastY = y;
}

// ── Spray paint ───────────────────────────
let sprayInterval = null;
function startSpray(c, x, y, color, size) {
  isDrawing = true; lastX = x; lastY = y;
  doSpray(c, x, y, color, size);
  sprayInterval = setInterval(() => doSpray(c, lastX, lastY, color, size), 30);
}
function moveSpray(c, x, y, color, size) {
  if (!isDrawing) return;
  lastX = x; lastY = y;
}
function stopSpray() {
  clearInterval(sprayInterval); sprayInterval = null;
}
function doSpray(c, x, y, color, size) {
  const radius = size * 5;
  const density = size * 4;
  c.fillStyle = color;
  for (let i = 0; i < density; i++) {
    const angle = Math.random() * Math.PI * 2;
    const r = Math.random() * radius;
    c.beginPath();
    c.arc(x + r * Math.cos(angle), y + r * Math.sin(angle), 0.8, 0, Math.PI*2);
    c.fill();
  }
}

// ── Line (uses selected algorithm) ────────
function previewLine(oc, x, y, color, size, algo) {
  if (!isDrawing) return;
  oc.clearRect(0,0,oc.canvas.width,oc.canvas.height);
  const pts = algo==='bresenham' ? bresenhamLine(startX,startY,x,y) : ddaLine(startX,startY,x,y);
  applyStrokeStyle(oc, color, size);
  // Draw via native line for dash/dot support
  oc.beginPath(); oc.moveTo(startX,startY); oc.lineTo(x,y); oc.stroke();
}
function commitLine(c, oc, x, y, color, size, algo) {
  applyStrokeStyle(c, color, size);
  c.beginPath(); c.moveTo(startX,startY); c.lineTo(x,y); c.stroke();
  oc.clearRect(0,0,oc.canvas.width,oc.canvas.height);
}

// ── Rectangle ─────────────────────────────
function previewRect(oc, x, y, fgColor, bgColor, size, filled) {
  if (!isDrawing) return;
  oc.clearRect(0,0,oc.canvas.width,oc.canvas.height);
  const w = x-startX, h = y-startY;
  if (filled || applyFillStyle(oc, fgColor, bgColor)) {
    if (filled) oc.fillStyle = fgColor;
    else applyFillStyle(oc, fgColor, bgColor);
    const hasFill = filled || document.getElementById('fillStyle').value !== 'none';
    if (hasFill) { oc.fillStyle = filled ? fgColor : (document.getElementById('fillStyle').value==='fg'?fgColor:bgColor); oc.fillRect(startX,startY,w,h); }
  }
  const outline = document.getElementById('outlineStyle').value;
  if (outline !== 'none') { applyStrokeStyle(oc, fgColor, size); oc.strokeRect(startX,startY,w,h); }
}
function commitRect(c, oc, x, y, fgColor, bgColor, size, filled) {
  const w = x-startX, h = y-startY;
  const fillVal = document.getElementById('fillStyle').value;
  if (filled || fillVal !== 'none') {
    c.fillStyle = filled ? fgColor : (fillVal==='fg'?fgColor:bgColor);
    c.fillRect(startX,startY,w,h);
  }
  const outline = document.getElementById('outlineStyle').value;
  if (outline !== 'none') { applyStrokeStyle(c, fgColor, size); c.strokeRect(startX,startY,w,h); }
  oc.clearRect(0,0,oc.canvas.width,oc.canvas.height);
}

// ── Rounded Rectangle ─────────────────────
function previewRounded(oc, x, y, fgColor, bgColor, size) {
  if (!isDrawing) return;
  oc.clearRect(0,0,oc.canvas.width,oc.canvas.height);
  oc.beginPath(); oc.roundRect(startX,startY,x-startX,y-startY,12);
  const fillVal = document.getElementById('fillStyle').value;
  if (fillVal !== 'none') { oc.fillStyle = fillVal==='fg'?fgColor:bgColor; oc.fill(); }
  const outline = document.getElementById('outlineStyle').value;
  if (outline !== 'none') { applyStrokeStyle(oc, fgColor, size); oc.stroke(); }
}
function commitRounded(c, oc, x, y, fgColor, bgColor, size) {
  c.beginPath(); c.roundRect(startX,startY,x-startX,y-startY,12);
  const fillVal = document.getElementById('fillStyle').value;
  if (fillVal !== 'none') { c.fillStyle = fillVal==='fg'?fgColor:bgColor; c.fill(); }
  const outline = document.getElementById('outlineStyle').value;
  if (outline !== 'none') { applyStrokeStyle(c, fgColor, size); c.stroke(); }
  oc.clearRect(0,0,oc.canvas.width,oc.canvas.height);
}

// ── Ellipse ───────────────────────────────
function previewEllipse(oc, x, y, fgColor, bgColor, size, filled) {
  if (!isDrawing) return;
  oc.clearRect(0,0,oc.canvas.width,oc.canvas.height);
  const rx = Math.abs(x-startX)/2, ry = Math.abs(y-startY)/2;
  const cx = (startX+x)/2, cy = (startY+y)/2;

  // Use Midpoint Circle algorithm when near-circular
  if (Math.abs(rx-ry) < 8 && !filled) {
    const r = Math.round((rx+ry)/2);
    const pts = midpointCircle(Math.round(cx),Math.round(cy),r);
    drawPoints(oc, pts, fgColor, size);
    return;
  }
  oc.beginPath(); oc.ellipse(cx,cy,Math.max(rx,1),Math.max(ry,1),0,0,Math.PI*2);
  const fillVal = document.getElementById('fillStyle').value;
  if (filled || fillVal !== 'none') {
    oc.fillStyle = filled ? fgColor : (fillVal==='fg'?fgColor:bgColor);
    oc.fill();
  }
  if (!filled) { applyStrokeStyle(oc, fgColor, size); oc.stroke(); }
}
function commitEllipse(c, oc, x, y, fgColor, bgColor, size, filled) {
  const rx = Math.abs(x-startX)/2, ry = Math.abs(y-startY)/2;
  const cx = (startX+x)/2, cy = (startY+y)/2;
  if (Math.abs(rx-ry) < 8 && !filled) {
    const r = Math.round((rx+ry)/2);
    drawPoints(c, midpointCircle(Math.round(cx),Math.round(cy),r), fgColor, size);
  } else {
    c.beginPath(); c.ellipse(cx,cy,Math.max(rx,1),Math.max(ry,1),0,0,Math.PI*2);
    const fillVal = document.getElementById('fillStyle').value;
    if (filled || fillVal !== 'none') { c.fillStyle = filled?fgColor:(fillVal==='fg'?fgColor:bgColor); c.fill(); }
    if (!filled) { applyStrokeStyle(c, fgColor, size); c.stroke(); }
  }
  oc.clearRect(0,0,oc.canvas.width,oc.canvas.height);
}

// ── Triangle ──────────────────────────────
function previewTriangle(oc, x, y, fgColor, bgColor, size) {
  if (!isDrawing) return;
  oc.clearRect(0,0,oc.canvas.width,oc.canvas.height);
  oc.beginPath(); oc.moveTo((startX+x)/2,startY); oc.lineTo(x,y); oc.lineTo(startX,y); oc.closePath();
  const fillVal = document.getElementById('fillStyle').value;
  if (fillVal !== 'none') { oc.fillStyle = fillVal==='fg'?fgColor:bgColor; oc.fill(); }
  applyStrokeStyle(oc, fgColor, size); oc.stroke();
}
function commitTriangle(c, oc, x, y, fgColor, bgColor, size) {
  c.beginPath(); c.moveTo((startX+x)/2,startY); c.lineTo(x,y); c.lineTo(startX,y); c.closePath();
  const fillVal = document.getElementById('fillStyle').value;
  if (fillVal !== 'none') { c.fillStyle = fillVal==='fg'?fgColor:bgColor; c.fill(); }
  applyStrokeStyle(c, fgColor, size); c.stroke();
  oc.clearRect(0,0,oc.canvas.width,oc.canvas.height);
}

// ── Arrow ─────────────────────────────────
function previewArrow(oc, x, y, color, size) {
  if (!isDrawing) return;
  oc.clearRect(0,0,oc.canvas.width,oc.canvas.height);
  _drawArrow(oc, startX,startY,x,y,color,size);
}
function commitArrow(c, oc, x, y, color, size) {
  _drawArrow(c, startX,startY,x,y,color,size);
  oc.clearRect(0,0,oc.canvas.width,oc.canvas.height);
}
function _drawArrow(c, x0,y0,x1,y1,color,size) {
  const angle = Math.atan2(y1-y0,x1-x0);
  const hs = Math.max(size*5,14);
  applyStrokeStyle(c, color, size);
  c.beginPath(); c.moveTo(x0,y0); c.lineTo(x1,y1); c.stroke();
  c.setLineDash([]);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x1,y1);
  c.lineTo(x1-hs*Math.cos(angle-0.4), y1-hs*Math.sin(angle-0.4));
  c.lineTo(x1-hs*Math.cos(angle+0.4), y1-hs*Math.sin(angle+0.4));
  c.closePath(); c.fill();
}

// ── Select tool state ─────────────────────
let selX=0,selY=0,selW=0,selH=0;
let selImageData = null;
let selMoving = false;
let selMoveOffX=0, selMoveOffY=0;

function previewSelect(oc, x, y) {
  if (!isDrawing) return;
  oc.clearRect(0,0,oc.canvas.width,oc.canvas.height);
  selW = x-startX; selH = y-startY;
  // Marching-ants style: dashed rect
  oc.strokeStyle = '#000'; oc.lineWidth = 1;
  oc.setLineDash([4,4]);
  oc.strokeRect(startX, startY, selW, selH);
  oc.strokeStyle = '#fff'; oc.setLineDash([4,4]); oc.lineDashOffset = 4;
  oc.strokeRect(startX, startY, selW, selH);
  oc.setLineDash([]); oc.lineDashOffset = 0;

  const box = document.getElementById('selectionBox');
  const mount = document.getElementById('canvas-mount');
  const mr = mount.getBoundingClientRect();
  box.style.display = 'block';
  box.style.left   = (Math.min(startX,x)) + 'px';
  box.style.top    = (Math.min(startY,y)) + 'px';
  box.style.width  = Math.abs(selW) + 'px';
  box.style.height = Math.abs(selH) + 'px';
}

function commitSelect(c, oc, x, y) {
  selX = Math.min(startX,x); selY = Math.min(startY,y);
  selW = Math.abs(x-startX); selH = Math.abs(y-startY);
  oc.clearRect(0,0,oc.canvas.width,oc.canvas.height);
  if (selW > 0 && selH > 0)
    selImageData = c.getImageData(selX, selY, selW, selH);
}

function clearSelection() {
  selImageData = null;
  document.getElementById('selectionBox').style.display = 'none';
}
