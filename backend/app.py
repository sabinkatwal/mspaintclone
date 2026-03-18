# ==========================================
# app.py — Flask Entry Point
# Serves frontend files AND API routes
# ==========================================

from flask import Flask, send_from_directory
from flask_cors import CORS
from routes import register_routes
import os

# Resolve path to frontend folder (one level up)
FRONTEND = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'frontend'))

app = Flask(__name__, static_folder=FRONTEND, static_url_path='')
CORS(app)

register_routes(app)

@app.route('/')
def index():
    """Serve the main HTML page."""
    return send_from_directory(FRONTEND, 'index.html')

@app.route('/<path:path>')
def static_files(path):
    """Serve any frontend static file (JS, CSS)."""
    return send_from_directory(FRONTEND, path)

if __name__ == '__main__':
    print(f"\n✅  MS Paint Web → http://localhost:5000\n")
    app.run(debug=True, port=5000)
