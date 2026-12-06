import os
import random
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import cv2
import albumentations as A

# Realistic augmentation pipeline to bridge the synthetic-to-real domain gap
def get_realistic_augmentation():
    return A.Compose([
        A.OneOf([
            A.GaussianBlur(blur_limit=(3, 7), p=0.6),
            A.MotionBlur(blur_limit=(3, 7), p=0.4),
        ], p=0.7),
        A.ImageCompression(quality_lower=30, quality_upper=90, p=0.8),
        A.GaussNoise(var_limit=(10.0, 50.0), p=0.6),
        A.Perspective(scale=(0.02, 0.08), keep_size=True, p=0.6),
        A.Rotate(limit=5, border_mode=cv2.BORDER_REPLICATE, p=0.7),
        A.RandomBrightnessContrast(brightness_limit=0.2, contrast_limit=0.2, p=0.7),
        A.RandomGamma(gamma_limit=(80, 120), p=0.5),
        A.ColorJitter(brightness=0.1, contrast=0.1, saturation=0.1, p=0.4),
        A.ToGray(p=0.15),
    ])

def generate_base_certificate(student_name="Rahul Sharma", roll_no="CS202301", marks="88", date_str="15/06/2023", inst="Delhi Technical University"):
    """Creates a synthetic certificate with standard font layout."""
    img = Image.new("RGB", (1000, 700), color=(248, 247, 242))
    draw = ImageDraw.Draw(img)

    # Decorative border
    draw.rectangle([20, 20, 980, 680], outline=(40, 60, 90), width=4)
    draw.rectangle([28, 28, 972, 672], outline=(180, 150, 90), width=2)

    # Header / Institution
    draw.text((320, 70), inst.upper(), fill=(20, 35, 60))
    draw.text((390, 120), "CERTIFICATE OF MERIT", fill=(160, 110, 40))
    
    # Body
    draw.text((150, 220), "This is to certify that the student named below has successfully completed", fill=(40, 40, 40))
    draw.text((150, 250), "the prescribed degree requirements with outstanding academic performance.", fill=(40, 40, 40))

    draw.text((180, 320), f"Student Name:   {student_name}", fill=(20, 20, 20))
    draw.text((180, 370), f"Roll No:        {roll_no}", fill=(20, 20, 20))
    draw.text((180, 420), f"Marks / Grade:  {marks}%", fill=(20, 20, 20))
    draw.text((180, 470), f"Date of Issue:  {date_str}", fill=(20, 20, 20))

    # Footer
    draw.text((180, 580), "Controller of Examinations", fill=(50, 50, 50))
    draw.text((680, 580), "Dean / Registrar", fill=(50, 50, 50))

    return img

def tamper_image(pil_image: Image.Image) -> Image.Image:
    """Tamper image by pasting spliced/altered text or modifying pixels."""
    tampered = pil_image.copy()
    draw = ImageDraw.Draw(tampered)
    
    # Tamper mode 1: alter marks region
    # Overwrite 88% with 99% using mismatched font color/patch
    draw.rectangle([340, 415, 480, 445], fill=(240, 240, 235))
    draw.text((345, 420), "99.5%", fill=(10, 10, 80))

    # Or add digital patch
    return tampered
