import cv2
import numpy as np
import asyncio
import logging

logger = logging.getLogger(__name__)

def _apply_watermark_and_blur_sync(image_bytes: bytes) -> bytes:
    """CPU Bound task applying OpenCV manipulations natively"""
    # Decode bytes to OpenCV matrix
    nparr = np.frombuffer(image_bytes, np.uint8)
    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
    
    if img is None:
        raise ValueError("Failed to decode image bytes for OpenCV")
        
    # Resize down to max 800px width 
    height, width = img.shape[:2]
    if width > 800:
        ratio = 800 / width
        img = cv2.resize(img, (800, int(height * ratio)), interpolation=cv2.INTER_AREA)

    # Apply Gaussian Blur (kernel must be odd)
    blurred = cv2.GaussianBlur(img, (99, 99), 30)

    # Add Text Watermark
    h, w = blurred.shape[:2]
    text = "PHOTO MARKETPLACE AI"
    font = cv2.FONT_HERSHEY_SIMPLEX
    font_scale = w / 400.0
    thickness = max(1, int(font_scale * 2))
    text_size = cv2.getTextSize(text, font, font_scale, thickness)[0]
    
    text_x = (w - text_size[0]) // 2
    text_y = (h + text_size[1]) // 2
    
    # Put text with semi-transparent effect
    overlay = blurred.copy()
    cv2.putText(overlay, text, (text_x, text_y), font, font_scale, (255, 255, 255), thickness, cv2.LINE_AA)
    
    # Blend
    alpha = 0.5
    cv2.addWeighted(overlay, alpha, blurred, 1 - alpha, 0, blurred)
    
    # Encode back to WebP format for fast web delivery
    success, encoded = cv2.imencode('.webp', blurred, [int(cv2.IMWRITE_WEBP_QUALITY), 60])
    
    if not success:
        raise ValueError("Failed to encode OpenCV image to WebP")
        
    return encoded.tobytes()

async def apply_watermark_and_blur(image_bytes: bytes) -> bytes:
    """
    Executes OpenCV image processing matrix math in a separate thread pool.
    """
    return await asyncio.to_thread(_apply_watermark_and_blur_sync, image_bytes)
