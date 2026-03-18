# ==========================================
# routes.py — Flask Route Definitions
# ==========================================

from flask import request, jsonify
from image_utils import apply_filter, base64_to_image, image_to_base64

def register_routes(app):

    @app.route('/health', methods=['GET'])
    def health():
        """Simple health check."""
        return jsonify({'status': 'ok'})

    @app.route('/filter', methods=['POST'])
    def filter_image():
        """
        POST /filter
        Body: { "image": "<base64 PNG>", "filter": "grayscale"|"invert"|"blur" }
        Returns: { "image": "<base64 PNG>" }
        """
        data = request.get_json()
        if not data or 'image' not in data or 'filter' not in data:
            return jsonify({'error': 'Missing image or filter'}), 400

        try:
            img = base64_to_image(data['image'])
            result = apply_filter(img, data['filter'])
            return jsonify({'image': image_to_base64(result)})
        except Exception as e:
            return jsonify({'error': str(e)}), 500
