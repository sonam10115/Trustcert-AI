"""ELA (Error Level Analysis) -- compression-inconsistency signal used to
feed the tamper-detection CNN. Works directly on an in-memory PIL image
(no temp file on disk) so it drops cleanly into the existing /extract
flow, which already has the image as a PIL object.
"""

import io
from PIL import Image, ImageChops
import numpy as np


def compute_ela(pil_image: Image.Image, quality: int = 90, scale: int = 15) -> Image.Image:
    """Resaves the image in-memory at a fixed JPEG quality and returns the
    amplified pixel-wise difference. Tampered/edited regions show up as
    brighter patches because they carry less JPEG compression history than
    untouched regions.
    """
    original = pil_image.convert("RGB")

    buffer = io.BytesIO()
    original.save(buffer, "JPEG", quality=quality)
    buffer.seek(0)
    resaved = Image.open(buffer)

    diff = ImageChops.difference(original, resaved)
    diff_array = np.array(diff).astype(float)
    ela_array = np.clip(diff_array * scale, 0, 255).astype(np.uint8)

    return Image.fromarray(ela_array)


def convert_to_jpeg_if_needed(pil_image: Image.Image) -> Image.Image:
    """ELA is only reliable on JPEG (it relies on JPEG's lossy compression
    history). If the upload is PNG or another lossless format, this
    normalizes it to JPEG in-memory first -- the tamper signal will be
    weaker for such images (no original compression history to compare
    against), but the pipeline still runs instead of erroring out."""
    if pil_image.format == "JPEG":
        return pil_image

    buffer = io.BytesIO()
    pil_image.convert("RGB").save(buffer, "JPEG", quality=95)
    buffer.seek(0)
    return Image.open(buffer)
