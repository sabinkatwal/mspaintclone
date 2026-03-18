// ==========================================
// app.js — Main Application Logic
// ==========================================

const mainCanvas    = document.getElementById('mainCanvas');
const overlayCanvas = document.getElementById('overlayCanvas');
const ctx           = mainCanvas.getContext('2d');
const octx          = overlayCanvas.getContext('2d');

// Paint canvas white on load
ctx.fillStyle = '#ffffff';
ctx.fillRect(0, 0, mainCanvas.width, mainCanvas.height);

// ── State ─────────────────────────────────
let fgColor   = '#000000';
let bgColor   = '#ffffff';
let zoomLevel = 100;
const undoStack = [];
const redoStack = [];

// ── Color helpers ─────────────────────────
function updateFg(c) {
  fgColor = c;
  document.getElementById('fg-swatch').style.background = c;
  document.getElementById('fgPicker').value = c;
  refreshPaletteHighlights();
}
function updateBg(c) {
  bgColor = c;
  document.getElementById('bg-swatch').style.background = c;
  document.getElementById('bgPicker').value = c;
  refreshPaletteHighlights();
}
function refreshPaletteHighlights() {
  document.querySelectorAll('.psw').forEach(s => {
    const bg = s.dataset.color;
    s.classList.toggle('fg-sel', bg === fgColor);
    s.classList.toggle('bg-sel', bg === bgColor);
  });
}

// Init swatches
document.getElementById('fg-swatch').style.background = fgColor;
document.getElementById('bg-swatch').style.background = bgColor;

function getAlgo() { return document.getElementById('lineAlgo').value; }

// ── Undo / Redo ───────────────────────────
function pushUndo() {
  undoStack.push(ctx.getImageData(0, 0, mainCanvas.width, mainCanvas.height));
  if (undoStack.length > 40) undoStack.shift();
  redoStack.length = 0;
}
function undo() {
  if (!undoStack.length) return;
  redoStack.push(ctx.getImageData(0, 0, mainCanvas.width, mainCanvas.height));
  ctx.putImageData(undoStack.pop(), 0, 0);
}
function redo() {
  if (!redoStack.length) return;
  undoStack.push(ctx.getImageData(0, 0, mainCanvas.width, mainCanvas.height));
  ctx.putImageData(redoStack.pop(), 0, 0);
}

// ── Zoom — coordinate-safe ────────────────
// CSS scale on canvas-mount; getPos() corrects mouse coords.
function setZoom(z) {
  zoomLevel = Math.min(800, Math.max(10, Math.round(z)));
  const scale = zoomLevel / 100;
  const mount = document.getElementById('canvas-mount');
  mount.style.transform       = `scale(${scale})`;
  mount.style.transformOrigin = 'top left';
  // Expand canvas-outer so the scrollable workspace knows the true size
  const outer = document.getElementById('canvas-outer');
  outer.style.width  = (mainCanvas.width  * scale + 12) + 'px';
  outer.style.height = (mainCanvas.height * scale + 12) + 'px';
  document.getElementById('zoomLabel').textContent = zoomLevel + '%';
  if (document.getElementById('zoomDisp'))
    document.getElementById('zoomDisp').textContent = zoomLevel + '%';
  document.getElementById('zoomSlider').value = zoomLevel;
  drawRulers();
}

// Correct mouse → canvas coordinates accounting for CSS zoom
function getPos(e) {
  const r = overlayCanvas.getBoundingClientRect();
  const sx = mainCanvas.width  / r.width;
  const sy = mainCanvas.height / r.height;
  return {
    x: Math.round((e.clientX - r.left) * sx),
    y: Math.round((e.clientY - r.top)  * sy),
  };
}

// ── Brush preview cursor ──────────────────
const cursorCanvas = document.getElementById('cursorCanvas');
const cursorCtx    = cursorCanvas.getContext('2d');
const PREVIEW_TOOLS = new Set(['pencil','brush','eraser','spray']);

document.addEventListener('mousemove', e => {
  if (!PREVIEW_TOOLS.has(currentTool)) {
    cursorCanvas.style.display = 'none';
    return;
  }
  const sz = currentTool === 'eraser' ? brushSize * 3
           : currentTool === 'brush'  ? brushSize * 2
           : brushSize;
  const r = Math.max(sz / 2, 2) + 2;
  const d = r * 2 + 4;
  cursorCanvas.width  = d;
  cursorCanvas.height = d;
  cursorCanvas.style.display = 'block';
  cursorCanvas.style.left = (e.clientX - r - 2) + 'px';
  cursorCanvas.style.top  = (e.clientY - r - 2) + 'px';

  cursorCtx.clearRect(0, 0, d, d);
  if (currentTool === 'eraser') {
    cursorCtx.strokeStyle = '#000';
    cursorCtx.lineWidth = 1;
    cursorCtx.strokeRect(2, 2, d - 4, d - 4);
    cursorCtx.strokeStyle = '#fff';
    cursorCtx.strokeRect(3, 3, d - 6, d - 6);
  } else if (currentTool === 'spray') {
    cursorCtx.strokeStyle = 'rgba(0,0,0,0.5)';
    cursorCtx.lineWidth = 1;
    cursorCtx.setLineDash([2, 2]);
    cursorCtx.beginPath();
    cursorCtx.arc(r + 2, r + 2, r - 1, 0, Math.PI * 2);
    cursorCtx.stroke();
    cursorCtx.setLineDash([]);
  } else {
    cursorCtx.strokeStyle = 'rgba(0,0,0,0.75)';
    cursorCtx.lineWidth = 1;
    cursorCtx.beginPath();
    cursorCtx.arc(r + 2, r + 2, r - 1, 0, Math.PI * 2);
    cursorCtx.stroke();
    // crosshair dot
    cursorCtx.strokeStyle = 'rgba(0,0,0,0.4)';
    cursorCtx.beginPath();
    cursorCtx.moveTo(r + 2 - 4, r + 2); cursorCtx.lineTo(r + 2 + 4, r + 2);
    cursorCtx.moveTo(r + 2, r + 2 - 4); cursorCtx.lineTo(r + 2, r + 2 + 4);
    cursorCtx.stroke();
  }
});
overlayCanvas.addEventListener('mouseleave', () => {
  cursorCanvas.style.display = 'none';
});

// ── Mouse events ──────────────────────────
overlayCanvas.addEventListener('mousedown', e => {
  const {x, y} = getPos(e);
  const rightBtn = e.button === 2;
  const color    = rightBtn ? bgColor : fgColor;
  startX = x; startY = y;
  isDrawing = true;
  pushUndo();

  switch (currentTool) {
    case 'pencil': startPencil(ctx, x, y, color, brushSize);    break;
    case 'brush':  startBrush(ctx,  x, y, color, brushSize);    break;
    case 'eraser': startEraser(ctx, x, y, brushSize * 3);       break;
    case 'spray':  startSpray(ctx,  x, y, color, brushSize);    break;
    case 'fill':   floodFill(ctx, x, y, color); isDrawing=false; break;
    case 'pick':   pickColor(x, y); isDrawing = false;           break;
    case 'text':   startTextInput(x, y, color); isDrawing=false; break;
    case 'select':
      clearSelection();
      if (selImageData && x>=selX && x<=selX+selW && y>=selY && y<=selY+selH) {
        selMoving = true;
        selMoveOffX = x - selX;
        selMoveOffY = y - selY;
      }
      break;
  }
});

overlayCanvas.addEventListener('mousemove', e => {
  const {x, y} = getPos(e);
  document.getElementById('statusCoords').textContent = `${x}, ${y}px`;
  if (!isDrawing) return;
  const color = e.buttons === 2 ? bgColor : fgColor;
  const sz    = brushSize;
  const algo  = getAlgo();

  switch (currentTool) {
    case 'pencil': movePencil(ctx,  x, y, color, sz);   break;
    case 'brush':  moveBrush(ctx,   x, y, color, sz);   break;
    case 'eraser': moveEraser(ctx,  x, y, sz * 3);      break;
    case 'spray':  moveSpray(ctx,   x, y, color, sz);   break;
    case 'line':        previewLine(octx,    x, y, color, sz, algo);               break;
    case 'rect':        previewRect(octx,    x, y, fgColor, bgColor, sz, false);   break;
    case 'rect-fill':   previewRect(octx,    x, y, fgColor, bgColor, sz, true);    break;
    case 'circle':      previewEllipse(octx, x, y, fgColor, bgColor, sz, false);   break;
    case 'circle-fill': previewEllipse(octx, x, y, fgColor, bgColor, sz, true);    break;
    case 'rounded':     previewRounded(octx, x, y, fgColor, bgColor, sz);          break;
    case 'triangle':    previewTriangle(octx,x, y, fgColor, bgColor, sz);          break;
    case 'arrow':       previewArrow(octx,   x, y, color, sz);                     break;
    case 'select':
      if (selMoving && selImageData) {
        const nx = x - selMoveOffX, ny = y - selMoveOffY;
        octx.clearRect(0, 0, octx.canvas.width, octx.canvas.height);
        octx.putImageData(selImageData, nx, ny);
        const box = document.getElementById('selectionBox');
        box.style.left = nx + 'px'; box.style.top = ny + 'px';
      } else {
        previewSelect(octx, x, y);
      }
      break;
  }
  const shapeTools = ['rect','rect-fill','circle','circle-fill','rounded','triangle','arrow','line'];
  if (shapeTools.includes(currentTool)) {
    document.getElementById('statusDims').textContent =
      `${Math.abs(x - startX)} × ${Math.abs(y - startY)}px`;
  }
});

overlayCanvas.addEventListener('mouseup', e => {
  if (!isDrawing) return;
  const {x, y} = getPos(e);
  const color = e.button === 2 ? bgColor : fgColor;
  const sz    = brushSize;
  const algo  = getAlgo();

  switch (currentTool) {
    case 'spray':       stopSpray(); break;
    case 'line':        commitLine(ctx,    octx, x, y, color, sz, algo);               break;
    case 'rect':        commitRect(ctx,    octx, x, y, fgColor, bgColor, sz, false);   break;
    case 'rect-fill':   commitRect(ctx,    octx, x, y, fgColor, bgColor, sz, true);    break;
    case 'circle':      commitEllipse(ctx, octx, x, y, fgColor, bgColor, sz, false);   break;
    case 'circle-fill': commitEllipse(ctx, octx, x, y, fgColor, bgColor, sz, true);    break;
    case 'rounded':     commitRounded(ctx, octx, x, y, fgColor, bgColor, sz);          break;
    case 'triangle':    commitTriangle(ctx,octx, x, y, fgColor, bgColor, sz);          break;
    case 'arrow':       commitArrow(ctx,   octx, x, y, color, sz);                     break;
    case 'select':
      if (selMoving && selImageData) {
        ctx.putImageData(selImageData, x - selMoveOffX, y - selMoveOffY);
        octx.clearRect(0, 0, octx.canvas.width, octx.canvas.height);
        selMoving = false;
      } else {
        commitSelect(ctx, octx, x, y);
      }
      break;
  }
  isDrawing = false;
  document.getElementById('statusDims').textContent = '';
});

overlayCanvas.addEventListener('mouseleave', () => {
  if (['pencil','eraser','brush','spray'].includes(currentTool)) {
    if (currentTool === 'spray') stopSpray();
    isDrawing = false;
  }
});
overlayCanvas.addEventListener('contextmenu', e => e.preventDefault());

// ── Color picker tool ─────────────────────
function pickColor(x, y) {
  const p = ctx.getImageData(x, y, 1, 1).data;
  const hex = '#' + [p[0],p[1],p[2]].map(v => v.toString(16).padStart(2,'0')).join('');
  updateFg(hex);
  setTool('pencil');
}

// ── Inline text tool ──────────────────────
let textX = 0, textY = 0, textColor = '#000';
const textInput = document.getElementById('textInput');

function startTextInput(x, y, color) {
  textX = x; textY = y; textColor = color;
  const fs = Math.max(brushSize * 4, 14);
  textInput.style.display   = 'block';
  textInput.style.left      = x + 'px';
  textInput.style.top       = (y - fs) + 'px';
  textInput.style.fontSize  = fs + 'px';
  textInput.style.color     = color;
  textInput.style.caretColor = color;
  textInput.value = '';
  textInput.focus();
}
function commitText() {
  const txt = textInput.value.trim();
  if (txt) {
    const fs = Math.max(brushSize * 4, 14);
    ctx.font      = `${fs}px Segoe UI, sans-serif`;
    ctx.fillStyle = textColor;
    ctx.fillText(txt, textX, textY);
  }
  textInput.style.display = 'none';
  textInput.value = '';
}
textInput.addEventListener('keydown', e => {
  if (e.key === 'Enter')  { e.preventDefault(); commitText(); }
  if (e.key === 'Escape') { textInput.style.display='none'; textInput.value=''; }
});
textInput.addEventListener('blur', () => {
  if (currentTool === 'text') commitText();
});

// ── Clear / Save ──────────────────────────
function clearCanvas() {
  pushUndo(); clearSelection();
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, mainCanvas.width, mainCanvas.height);
}
function saveCanvas() {
  const a = document.createElement('a');
  a.download = 'drawing.png';
  a.href = mainCanvas.toDataURL('image/png');
  a.click();
}

// ── Backend filters ───────────────────────
async function applyFilter(type) {
  pushUndo();
  const b64 = mainCanvas.toDataURL('image/png').split(',')[1];
  try {
    const res  = await fetch('/filter', {
      method: 'POST',
      headers: {'Content-Type':'application/json'},
      body: JSON.stringify({image: b64, filter: type})
    });
    const data = await res.json();
    if (data.image) {
      const img = new Image();
      img.onload = () => {
        ctx.clearRect(0, 0, mainCanvas.width, mainCanvas.height);
        ctx.drawImage(img, 0, 0);
      };
      img.src = 'data:image/png;base64,' + data.image;
    } else {
      alert('Filter error: ' + (data.error || '?'));
    }
  } catch(err) {
    alert('Backend error — is Flask running?\n' + err.message);
  }
}

// ── Paint menu ────────────────────────────
function togglePaintMenu() {
  document.getElementById('paint-menu').classList.toggle('hidden');
}
document.addEventListener('click', e => {
  if (!e.target.closest('#paint-orb') && !e.target.closest('#paint-menu'))
    document.getElementById('paint-menu').classList.add('hidden');
});

// ── Ribbon tabs ───────────────────────────
function switchTab(el, stripId) {
  document.querySelectorAll('.rtab').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.rstrip').forEach(s => s.classList.add('hidden'));
  el.classList.add('active');
  document.getElementById(stripId).classList.remove('hidden');
}

// ── Canvas resize ─────────────────────────
function showResizeDialog() {
  document.getElementById('resizeW').value = mainCanvas.width;
  document.getElementById('resizeH').value = mainCanvas.height;
  document.getElementById('resizeOverlay').classList.remove('hidden');
  document.getElementById('paint-menu').classList.add('hidden');
}
function closeResizeDialog() {
  document.getElementById('resizeOverlay').classList.add('hidden');
}
function doResize() {
  const nw   = parseInt(document.getElementById('resizeW').value);
  const nh   = parseInt(document.getElementById('resizeH').value);
  const keep = document.getElementById('resizeKeep').checked;
  if (!nw || !nh) return;
  pushUndo();
  const snap = keep ? ctx.getImageData(0, 0, mainCanvas.width, mainCanvas.height) : null;
  [mainCanvas, overlayCanvas].forEach(c => { c.width = nw; c.height = nh; });
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, nw, nh);
  if (snap) ctx.putImageData(snap, 0, 0);
  document.getElementById('canvasSize').textContent = `${nw} × ${nh}px`;
  closeResizeDialog();
  setZoom(zoomLevel);
  drawRulers();
}

// ── Grid ──────────────────────────────────
let gridCanvas = null;
function toggleGrid(on) {
  if (!gridCanvas) {
    gridCanvas = document.createElement('canvas');
    gridCanvas.id = 'gridCanvas';
    gridCanvas.style.cssText = 'position:absolute;top:0;left:0;pointer-events:none;z-index:30';
    document.getElementById('canvas-mount').appendChild(gridCanvas);
  }
  gridCanvas.width  = mainCanvas.width;
  gridCanvas.height = mainCanvas.height;
  gridCanvas.style.display = on ? 'block' : 'none';
  if (!on) return;
  const gc = gridCanvas.getContext('2d');
  gc.clearRect(0, 0, gridCanvas.width, gridCanvas.height);
  gc.strokeStyle = 'rgba(160,160,210,0.6)';
  gc.lineWidth = 0.5;
  for (let x = 0; x <= gridCanvas.width; x += 10) {
    gc.beginPath(); gc.moveTo(x, 0); gc.lineTo(x, gridCanvas.height); gc.stroke();
  }
  for (let y = 0; y <= gridCanvas.height; y += 10) {
    gc.beginPath(); gc.moveTo(0, y); gc.lineTo(gridCanvas.width, y); gc.stroke();
  }
}

// ── Rulers ────────────────────────────────
function drawRulers() {
  const rh = document.getElementById('rulerH');
  const rv = document.getElementById('rulerV');
  const ws = document.getElementById('workspace');
  const scale = zoomLevel / 100;

  rh.width  = ws.clientWidth  || 800;
  rv.height = ws.clientHeight || 600;

  const rhc = rh.getContext('2d');
  const rvc = rv.getContext('2d');
  rhc.clearRect(0, 0, rh.width, rh.height);
  rvc.clearRect(0, 0, rv.width, rv.height);

  rhc.fillStyle = rvc.fillStyle = '#d4d0c8';
  rhc.fillRect(0, 0, rh.width, rh.height);
  rvc.fillRect(0, 0, rv.width, rv.height);

  const step   = scale >= 2 ? 10 : scale >= 1 ? 20 : 50;
  const offset = 16 + 6; // ruler width + canvas-outer padding

  rhc.strokeStyle = rvc.strokeStyle = '#888';
  rhc.fillStyle   = rvc.fillStyle   = '#333';
  rhc.font        = rvc.font        = '8px Segoe UI';

  for (let px = 0; px <= mainCanvas.width; px += step) {
    const sx = Math.round(px * scale) + offset;
    rhc.beginPath();
    rhc.moveTo(sx, px % 100 === 0 ? 0 : 8);
    rhc.lineTo(sx, 16);
    rhc.stroke();
    if (px % 100 === 0) rhc.fillText(px, sx + 2, 10);
  }
  for (let py = 0; py <= mainCanvas.height; py += step) {
    const sy = Math.round(py * scale) + offset;
    rvc.beginPath();
    rvc.moveTo(py % 100 === 0 ? 0 : 8, sy);
    rvc.lineTo(16, sy);
    rvc.stroke();
    if (py % 100 === 0) {
      rvc.save();
      rvc.translate(10, sy + 2);
      rvc.rotate(-Math.PI / 2);
      rvc.fillText(py, 0, 0);
      rvc.restore();
    }
  }
}
function toggleRuler(on) {
  const rh = document.getElementById('rulerH');
  const rv = document.getElementById('rulerV');
  const rc = document.getElementById('ruler-corner');
  const rr = document.getElementById('ruler-row');
  [rh, rv, rc].forEach(el => el.style.display = on ? '' : 'none');
  if (rr) rr.style.display = on ? '' : 'none';
  if (on) drawRulers();
}

// ── Keyboard shortcuts ────────────────────
document.addEventListener('keydown', e => {
  if (e.target === textInput) return;
  if (e.ctrlKey) {
    if (e.key === 'z') { e.preventDefault(); undo(); }
    if (e.key === 'y') { e.preventDefault(); redo(); }
    if (e.key === 's') { e.preventDefault(); saveCanvas(); }
    return;
  }
  const map = {
    p:'pencil', e:'eraser', f:'fill', l:'line', r:'rect',
    c:'circle', b:'brush',  t:'text', k:'pick', s:'select', y:'spray'
  };
  if (map[e.key]) setTool(map[e.key]);
});

// ── Build color palette ───────────────────
const COLORS = [
  '#000000','#808080','#800000','#808000','#008000','#008080','#000080','#800080',
  '#808040','#004040','#0080ff','#004080','#8000ff','#804000',
  '#ffffff','#c0c0c0','#ff0000','#ffff00','#00ff00','#00ffff',
  '#0000ff','#ff00ff','#ffff80','#00ff80','#80ffff','#8080ff','#ff0080','#ff8040',
];
const pal = document.getElementById('palette');
COLORS.forEach(c => {
  const s = document.createElement('div');
  s.className = 'psw';
  s.style.background = c;
  s.dataset.color = c;
  s.title = c;
  s.addEventListener('click', () => updateFg(c));
  s.addEventListener('contextmenu', ev => { ev.preventDefault(); updateBg(c); });
  pal.appendChild(s);
});

// ── Init ──────────────────────────────────
setTool('pencil');
setZoom(100);
drawRulers();
document.getElementById('canvasSize').textContent =
  `${mainCanvas.width} × ${mainCanvas.height}px`;
