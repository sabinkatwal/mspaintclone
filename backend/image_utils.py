# ==========================================
# image_utils.py — Pillow Image Processing
# ==========================================

import base64
import io
from PIL import Image, ImageFilter, ImageOps

def base64_to_image(b64_str: str) -> Image.Image:
    """Decode base64 PNG string → PIL Image (RGBA)."""
    raw = base64.b64decode(b64_str)
    return Image.open(io.BytesIO(raw)).convert('RGBA')

def image_to_base64(img: Image.Image) -> str:
    """Encode PIL Image → base64 PNG string."""
    buf = io.BytesIO()
    img.save(buf, format='PNG')
    return base64.b64encode(buf.getvalue()).decode('utf-8')

def apply_filter(img: Image.Image, filter_type: str) -> Image.Image:
    """
    Apply one of three simple filters:
      grayscale — convert to grey, preserve alpha
      invert    — invert RGB channels
      blur      — Gaussian blur radius 3
    """
    if filter_type == 'grayscale':
        # Convert RGB to greyscale, keep alpha channel
        rgb = img.convert('RGB')
        grey = ImageOps.grayscale(rgb)               # single-channel L
        grey_rgba = grey.convert('RGBA')
        # Restore original alpha
        r, g, b, a = img.split()
        grey_rgba.putalpha(a)
        return grey_rgba

    elif filter_type == 'invert':
        # Invert only RGB, not alpha
        rgb = img.convert('RGB')
        inverted = ImageOps.invert(rgb)
        inverted_rgba = inverted.convert('RGBA')
        r, g, b, a = img.split()
        inverted_rgba.putalpha(a)
        return inverted_rgba

    elif filter_type == 'blur':
        # Gaussian blur, radius 3
        return img.filter(ImageFilter.GaussianBlur(radius=3))

    else:
        raise ValueError(f"Unknown filter: {filter_type}")
