# 🎨 MS Paint Web

A browser-based MS Paint clone with classic Windows aesthetics, pure JavaScript canvas drawing, and a minimal Flask backend for image filters.

---

## 📁 Project Structure

```
mspaint/
├── backend/
│   ├── app.py          # Flask entry point
│   ├── routes.py       # Route definitions (/filter, /health)
│   ├── image_utils.py  # Pillow: base64 ↔ image, filters
│   └── requirements.txt
├── frontend/
│   ├── index.html      # App shell + toolbar UI
│   ├── style.css       # Retro Windows-style stylesheet
│   ├── algorithms.js   # DDA, Bresenham, Midpoint Circle, Flood Fill
│   ├── tools.js        # Tool handlers (pencil, line, rect, circle)
│   └── app.js          # Canvas setup, events, palette, backend calls
└── README.md
```

---

## 🚀 Quick Start

### 1. Backend (Flask)

```bash
cd backend
pip install -r requirements.txt
python app.py
# → Running on http://localhost:5000
```

### 2. Frontend

Open `frontend/index.html` directly in your browser — **no build step needed**.

> The backend is only required for image filters (grayscale, invert, blur).  
> Drawing tools work 100% offline.

---

## 🎯 Features

| Category | Feature |
|---|---|
| **Tools** | Pencil, Eraser, Line, Rectangle, Circle, Fill |
| **Color** | Color picker + 24-color palette |
| **Brush** | Adjustable size (1–50px) |
| **Algorithms** | DDA Line, Bresenham Line (toggle), Midpoint Circle, Flood Fill |
| **Filters** | Grayscale, Invert, Blur (via Flask + Pillow) |
| **Export** | Save as PNG |

---

## 🧠 Graphics Algorithms

| Algorithm | File | Description |
|---|---|---|
| DDA Line | `algorithms.js` | Steps along longest axis, floating-point increments |
| Bresenham Line | `algorithms.js` | Integer-only, decision-parameter based |
| Midpoint Circle | `algorithms.js` | 8-way symmetry, only 1/8 octant computed |
| Flood Fill | `algorithms.js` | BFS from seed pixel, replaces target color |

---

## 🔌 API Endpoints

| Method | Route | Description |
|---|---|---|
| GET | `/health` | Server status |
| POST | `/filter` | Apply image filter |

### POST /filter

**Request:**
```json
{ "image": "<base64 PNG>", "filter": "grayscale" }
```

**Response:**
```json
{ "image": "<base64 PNG>" }
```

**Filters:** `grayscale` · `invert` · `blur`
