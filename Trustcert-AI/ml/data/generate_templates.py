"""
Procedural Randomized Certificate Template & Tamper Generator.
Generates 200+ distinct base templates across multiple design families with:
- Multiple font families (serif, sans, decorative, modern)
- Random color palettes, border ornaments, alignments, margins, text density
- Programmatic vector seals, ribbons, and signature lines
- Random student data & label wording variations
- Realistic in-place tampering (erase & retype, copy-move, font mismatch, patch splicing)
- Bounding box logging for patch/region supervision
- Reproducible seeding and manifest generation.
"""

import os
import json
import random
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

DESIGN_FAMILIES = [
    "classical_ornate",
    "modern_minimalist",
    "technical_marksheet",
    "corporate_award",
    "traditional_university",
]

# Common system fonts available on Windows and fallbacks
SERIF_FONTS = ["times.ttf", "georgia.ttf", "BASKVILL.TTF", "BELL.TTF", "ANTQUAB.TTF"]
SANS_FONTS = ["arial.ttf", "calibri.ttf", "tahoma.ttf", "verdana.ttf", "bahnschrift.ttf"]
MONO_FONTS = ["cour.ttf", "consola.ttf", "lucon.ttf"]
DECORATIVE_FONTS = ["ALGER.TTF", "AGENCYB.TTF", "ariblk.ttf", "BAUHS93.TTF"]

PALETTES = [
    {"bg": (253, 252, 248), "primary": (20, 35, 60), "secondary": (180, 140, 60), "border": (30, 45, 75)}, # Navy & Gold
    {"bg": (255, 255, 255), "primary": (15, 23, 42), "secondary": (14, 116, 144), "border": (51, 65, 85)}, # Slate & Cyan
    {"bg": (250, 248, 242), "primary": (40, 20, 20), "secondary": (160, 50, 40), "border": (100, 30, 25)}, # Burgundy & Parchment
    {"bg": (248, 250, 248), "primary": (10, 45, 30), "secondary": (40, 140, 90), "border": (20, 70, 45)}, # Emerald & Ivory
    {"bg": (252, 252, 254), "primary": (30, 30, 40), "secondary": (100, 100, 120), "border": (70, 70, 85)}, # Monochrome Modern
]

STUDENT_NAMES = [
    "Aarav Patel", "Priya Sharma", "Rohan Mehta", "Ananya Iyer", "Vikram Singh",
    "Sneha Rao", "Devendra Kumar", "Kavita Nair", "Aditya Verma", "Pooja Das",
    "Mohammed Zaid", "Neha Kulkarni", "Deepak Joshi", "Sunita Sengupta", "Rahul Reddy"
]

INSTITUTIONS = [
    "National Institute of Technology", "Delhi Technological University", "Anna University",
    "St. Xavier's College of Engineering", "Vellore Institute of Technology",
    "Indian Institute of Science & Technology", "Symbiosis International University",
    "Birla Institute of Technology", "Presidency College", "Jadavpur University"
]

COURSES = [
    "Bachelor of Technology in Computer Science", "Master of Business Administration",
    "Bachelor of Science in Data Analytics", "Bachelor of Engineering in Electronics",
    "Master of Science in Information Systems", "Bachelor of Commerce with Honors"
]

ROLL_PREFIXES = ["NIT", "DTU", "AU", "VIT", "SIT", "BITS", "IIT", "JU"]


def get_font(font_name: str, size: int) -> ImageFont.FreeTypeFont:
    """Safely loads a Windows font or falls back to standard default font."""
    font_path = os.path.join(r"C:\Windows\Fonts", font_name)
    if os.path.exists(font_path):
        try:
            return ImageFont.truetype(font_path, size)
        except Exception:
            pass
    # Fallback to default PIL font
    try:
        return ImageFont.truetype("arial.ttf", size)
    except Exception:
        return ImageFont.load_default()


def draw_seal(draw: ImageDraw.ImageDraw, cx: int, cy: int, radius: int, color: tuple):
    """Draws a procedural geometric seal with star or gear teeth."""
    num_points = 24
    outer_r = radius
    inner_r = radius * 0.88
    points = []
    for i in range(num_points * 2):
        angle = i * math.pi / num_points
        r = outer_r if i % 2 == 0 else inner_r
        x = cx + r * math.cos(angle)
        y = cy + r * math.sin(angle)
        points.append((x, y))
    
    draw.polygon(points, fill=color)
    draw.ellipse([cx - radius * 0.75, cy - radius * 0.75, cx + radius * 0.75, cy + radius * 0.75], fill=(255, 255, 255))
    draw.ellipse([cx - radius * 0.7, cy - radius * 0.7, cx + radius * 0.7, cy + radius * 0.7], outline=color, width=2)
    draw.text((cx - 24, cy - 8), "SEAL", fill=color, font=get_font("arial.ttf", 14))


def draw_border(draw: ImageDraw.ImageDraw, w: int, h: int, style: str, color: tuple, thickness: int = 3):
    margin = 30
    if style == "none":
        return
    elif style == "single":
        draw.rectangle([margin, margin, w - margin, h - margin], outline=color, width=thickness)
    elif style == "double":
        draw.rectangle([margin, margin, w - margin, h - margin], outline=color, width=thickness)
        draw.rectangle([margin + 8, margin + 8, w - margin - 8, h - margin - 8], outline=color, width=max(1, thickness - 1))
    elif style == "ornate":
        draw.rectangle([margin, margin, w - margin, h - margin], outline=color, width=thickness)
        # Draw 4 corner squares
        for cx, cy in [(margin, margin), (w - margin, margin), (margin, h - margin), (w - margin, h - margin)]:
            draw.rectangle([cx - 10, cy - 10, cx + 10, cy + 10], fill=color)
    elif style == "corner_only":
        clen = 45
        # Top-left
        draw.line([(margin, margin), (margin + clen, margin)], fill=color, width=thickness)
        draw.line([(margin, margin), (margin, margin + clen)], fill=color, width=thickness)
        # Top-right
        draw.line([(w - margin, margin), (w - margin - clen, margin)], fill=color, width=thickness)
        draw.line([(w - margin, margin), (w - margin, margin + clen)], fill=color, width=thickness)
        # Bottom-left
        draw.line([(margin, h - margin), (margin + clen, h - margin)], fill=color, width=thickness)
        draw.line([(margin, h - margin), (margin, h - margin - clen)], fill=color, width=thickness)
        # Bottom-right
        draw.line([(w - margin, h - margin), (w - margin - clen, h - margin)], fill=color, width=thickness)
        draw.line([(w - margin, h - margin), (w - margin, h - margin - clen)], fill=color, width=thickness)


def generate_base_template(template_id: int, base_id: str, seed: int):
    """
    Renders a unique base certificate and records all field bounding boxes.
    """
    rng = random.Random(seed)
    
    # 5 Families
    family = DESIGN_FAMILIES[template_id % len(DESIGN_FAMILIES)]
    palette = rng.choice(PALETTES)
    
    # Dimensions: 800x560 (fast to generate, compact on disk, ideal for 224x224 CNN input)
    w = 800
    h = 560

    img = Image.new("RGB", (w, h), color=palette["bg"])
    draw = ImageDraw.Draw(img)

    # Sub-pixel subtle background noise texture
    noise_level = rng.randint(0, 15)
    if noise_level > 0:
        np_noise = np.random.RandomState(seed).normal(0, noise_level, (h, w, 3)).astype(np.int16)
        base_arr = np.array(img, dtype=np.int16)
        blended = np.clip(base_arr + np_noise, 0, 255).astype(np.uint8)
        img = Image.fromarray(blended)
        draw = ImageDraw.Draw(img)

    # Border
    border_style = rng.choice(["single", "double", "ornate", "corner_only"])
    draw_border(draw, w, h, border_style, palette["border"], thickness=rng.choice([2, 3, 4]))

    # Fonts
    title_font_name = rng.choice(SERIF_FONTS if family in ["classical_ornate", "traditional_university"] else SANS_FONTS)
    body_font_name = rng.choice(SANS_FONTS if family in ["modern_minimalist", "technical_marksheet"] else SERIF_FONTS)
    
    title_font = get_font(title_font_name, rng.choice([20, 22, 24]))
    sub_font = get_font(title_font_name, rng.choice([13, 14, 15]))
    body_font = get_font(body_font_name, rng.choice([11, 12, 13]))
    bold_body_font = get_font(body_font_name, rng.choice([11, 12, 13]))

    # Institution and Heading
    inst_name = rng.choice(INSTITUTIONS)
    heading_title = rng.choice(["CERTIFICATE OF MERIT", "DEGREE CERTIFICATE", "STATEMENT OF ACADEMIC RECORD", "CERTIFICATE OF EXCELLENCE"])

    draw.text((w // 2, 55), inst_name.upper(), fill=palette["primary"], font=title_font, anchor="mm")
    draw.text((w // 2, 88), heading_title, fill=palette["secondary"], font=sub_font, anchor="mm")

    # Body data
    student_name = rng.choice(STUDENT_NAMES)
    roll_no = f"{rng.choice(ROLL_PREFIXES)}/{rng.randint(2020, 2024)}/{rng.randint(1000, 9999)}"
    marks_val = f"{rng.randint(65, 98)}.{rng.randint(0, 9)}%"
    date_str = f"{rng.randint(10, 28)}/0{rng.randint(1, 9)}/{rng.randint(2022, 2024)}"
    course_name = rng.choice(COURSES)

    # Label variations
    roll_label = rng.choice(["Roll No", "Enrollment No", "Registration No", "Seat No", "PRN"])
    name_label = rng.choice(["Candidate Name", "Name of Student", "Student Name", "Conferred upon"])
    marks_label = rng.choice(["Marks Obtained", "Percentage", "Total Marks", "Grade Score"])
    date_label = rng.choice(["Date of Issue", "Issued On", "Date", "Passing Date"])

    fields_bbox = {}

    if family == "technical_marksheet":
        # Table style layout with diverse styles: full_grid, striped, no_border, horizontal_only
        table_style = rng.choice(["full_grid", "striped", "no_border", "horizontal_only", "boxed"])
        line_width = rng.choice([1, 2, 3]) if table_style in ["full_grid", "horizontal_only", "boxed"] else 1
        cell_padding_y = rng.choice([28, 32, 36])
        border_col = palette["border"]
        
        # Mixed font selection for marksheet table cells
        marksheet_font_choice = rng.choice(["cour.ttf", "consola.ttf", "arial.ttf", "tahoma.ttf", "calibri.ttf"])
        table_val_font = get_font(marksheet_font_choice, rng.choice([11, 12]))
        
        start_y = rng.choice([135, 145])
        draw.text((60, start_y), "Official Academic Statement / Transcript of Record:", fill=palette["primary"], font=body_font)
        
        # Table headers
        y = start_y + 28
        table_left = rng.choice([45, 55])
        table_right = w - table_left
        label_col_w = rng.choice([160, 180, 200])
        val_x = table_left + label_col_w + 15
        
        rows = [
            (f"{name_label}:", student_name, "studentName", 180),
            (f"{roll_label}:", roll_no, "rollNumber", 170),
            ("Course:", course_name, None, 0),
            (f"{marks_label}:", marks_val, "marks", 90),
        ]
        
        for idx, (lbl, val, f_key, f_w) in enumerate(rows):
            row_y1 = y
            row_y2 = y + cell_padding_y
            
            # Row styling: striped or filled
            if table_style == "striped" and idx % 2 == 1:
                stripe_bg = (min(255, palette["bg"][0] - 8), min(255, palette["bg"][1] - 8), min(255, palette["bg"][2] - 8))
                draw.rectangle([table_left, row_y1, table_right, row_y2], fill=stripe_bg)
            
            # Borders based on style
            if table_style in ["full_grid", "boxed"]:
                draw.rectangle([table_left, row_y1, table_right, row_y2], outline=border_col, width=line_width)
                if table_style == "full_grid":
                    draw.line([(val_x - 10, row_y1), (val_x - 10, row_y2)], fill=border_col, width=line_width)
            elif table_style == "horizontal_only":
                draw.line([(table_left, row_y2), (table_right, row_y2)], fill=border_col, width=line_width)
            # "no_border" draws no lines at all, relying on alignment and spacing
            
            # Draw labels and values
            draw.text((table_left + 15, row_y1 + (cell_padding_y // 2)), lbl, fill=palette["primary"], font=bold_body_font, anchor="lm")
            draw.text((val_x, row_y1 + (cell_padding_y // 2)), val, fill=palette["primary"], font=table_val_font, anchor="lm")
            
            if f_key:
                fields_bbox[f_key] = [val_x - 4, row_y1 + 4, val_x + f_w, row_y2 - 4]
                
            y += cell_padding_y + (0 if table_style in ["full_grid", "horizontal_only"] else 4)

        # Separate Issue Date field below or on row
        date_y = y + 8
        draw.text((table_left + 15, date_y), f"{date_label}:", fill=palette["primary"], font=bold_body_font)
        date_x = table_left + 150
        draw.text((date_x, date_y), date_str, fill=palette["primary"], font=table_val_font)
        fields_bbox["issueDate"] = [date_x - 4, date_y - 2, date_x + 100, date_y + 18]

    else:
        # Standard certificate / paragraph & key-value style
        draw.text((w // 2, 145), "This is to proudly certify that", fill=palette["primary"], font=body_font, anchor="mm")
        
        # Student Name prominent
        draw.text((w // 2, 185), student_name, fill=palette["secondary"], font=title_font, anchor="mm")
        fields_bbox["studentName"] = [w // 2 - 130, 170, w // 2 + 130, 200]

        draw.text((w // 2, 230), f"bearing {roll_label}: {roll_no}", fill=palette["primary"], font=body_font, anchor="mm")
        fields_bbox["rollNumber"] = [w // 2 - 100, 220, w // 2 + 100, 245]

        draw.text((w // 2, 275), f"has successfully completed the requirements for {course_name}", fill=palette["primary"], font=body_font, anchor="mm")
        draw.text((w // 2, 310), f"securing an aggregate of {marks_val} ({marks_label})", fill=palette["primary"], font=body_font, anchor="mm")
        fields_bbox["marks"] = [w // 2 - 80, 298, w // 2 + 80, 324]

        draw.text((w // 2, 355), f"{date_label}: {date_str}", fill=palette["primary"], font=body_font, anchor="mm")
        fields_bbox["issueDate"] = [w // 2 - 70, 345, w // 2 + 70, 368]

    # Geometric Seal & Signatures
    seal_x = rng.choice([110, w - 110])
    draw_seal(draw, seal_x, h - 110, radius=rng.randint(30, 36), color=palette["secondary"])

    # Signatures
    draw.line([(120, h - 60), (270, h - 60)], fill=palette["primary"], width=1)
    draw.text((195, h - 48), "Registrar / Dean", fill=palette["primary"], font=body_font, anchor="mm")

    draw.line([(w - 270, h - 60), (w - 120, h - 60)], fill=palette["primary"], width=1)
    draw.text((w - 195, h - 48), "Controller of Examinations", fill=palette["primary"], font=body_font, anchor="mm")

    metadata = {
        "base_id": base_id,
        "template_id": template_id,
        "family": family,
        "palette": palette,
        "studentName": student_name,
        "rollNumber": roll_no,
        "marks": marks_val,
        "issueDate": date_str,
        "fields_bbox": fields_bbox,
        "seed": seed,
        "width": w,
        "height": h,
    }

    return img, metadata


def generate_tampered_copy(base_img: Image.Image, meta: dict, tamper_type: str, tamper_seed: int):
    """
    Applies realistic tampering to a copy of the base certificate:
    - edit marks/name/date/roll
    - font / size mismatch
    - copy-move
    - patch splice
    - erase + retype
    Returns: (tampered_img, tamper_bbox, tamper_details)
    """
    rng = random.Random(tamper_seed)
    tampered = base_img.copy()
    draw = ImageDraw.Draw(tampered)
    
    target_field = rng.choice(["marks", "studentName", "rollNumber", "issueDate"])
    bbox = meta["fields_bbox"].get(target_field)
    if not bbox:
        target_field = "marks"
        bbox = meta["fields_bbox"].get("marks", [200, 400, 400, 450])

    x1, y1, x2, y2 = bbox
    bg_color = meta["palette"]["bg"]
    primary_color = meta["palette"]["primary"]

    if tamper_type == "erase_retype":
        # 1. Erase with background color patch with subtle edge blur
        patch = Image.new("RGB", (x2 - x1, y2 - y1), color=bg_color)
        tampered.paste(patch, (x1, y1))
        
        # Retype forged text
        new_text = "99.8%" if target_field == "marks" else "Kunal Singhania" if target_field == "studentName" else "DTU/2020/9999"
        font = get_font("arial.ttf", 18)
        draw.text((x1 + 6, y1 + 4), new_text, fill=primary_color, font=font)

    elif tamper_type == "font_mismatch":
        # Overwrite with an obviously mismatched font and style
        draw.rectangle([x1, y1, x2, y2], fill=bg_color)
        new_text = "100%" if target_field == "marks" else "Rajesh Malhotra"
        font = get_font("cour.ttf", 22) # Courier font mismatch
        draw.text((x1 + 4, y1 + 2), new_text, fill=(10, 10, 10), font=font)

    elif tamper_type == "copy_move":
        # Copy a region from another part of certificate (e.g. date or digits) and paste over target
        source_crop = tampered.crop((100, 100, 100 + (x2 - x1), 100 + (y2 - y1)))
        tampered.paste(source_crop, (x1, y1))

    else: # patch_splice
        # Splice a patch with slightly mismatched illumination/tint
        tinted_bg = (min(255, bg_color[0] + rng.randint(5, 15)), max(0, bg_color[1] - rng.randint(5, 10)), bg_color[2])
        draw.rectangle([x1, y1, x2, y2], fill=tinted_bg)
        new_text = "98.5%" if target_field == "marks" else "Sunil Grover"
        font = get_font("times.ttf", 19)
        draw.text((x1 + 5, y1 + 4), new_text, fill=primary_color, font=font)

    return tampered, bbox, {"target_field": target_field, "tamper_type": tamper_type}


def generate_dataset(output_dir="ml/data/generated", num_templates=260, seed=42):
    """
    Generates 260 distinct base templates (each with genuine and tampered pairs = 520 images,
    yielding >= 104 images per design family) and saves manifest.json.
    """
    os.makedirs(output_dir, exist_ok=True)
    images_dir = os.path.join(output_dir, "images")
    os.makedirs(images_dir, exist_ok=True)

    manifest = []
    print(f"Generating {num_templates} procedural base templates and tampered pairs...")

    tamper_types = ["erase_retype", "font_mismatch", "copy_move", "patch_splice"]

    for i in range(num_templates):
        base_id = f"base_{i:04d}"
        template_id = i
        base_seed = seed + i * 101

        # 1. Base genuine
        base_img, meta = generate_base_template(template_id, base_id, seed=base_seed)
        gen_filename = f"{base_id}_genuine.jpg"
        base_img.save(os.path.join(images_dir, gen_filename), format="JPEG", quality=92)

        manifest.append({
            "image_id": f"{base_id}_gen",
            "filename": gen_filename,
            "base_id": base_id,
            "template_id": template_id,
            "family": meta["family"],
            "label": 0, # 0 = genuine
            "tamper_type": "none",
            "tamper_bbox": None,
            "seed": base_seed
        })

        # 2. Tampered version from identical base
        tamper_type = tamper_types[i % len(tamper_types)]
        tamp_img, bbox, t_details = generate_tampered_copy(base_img, meta, tamper_type, tamper_seed=base_seed + 1)
        tamp_filename = f"{base_id}_tampered.jpg"
        tamp_img.save(os.path.join(images_dir, tamp_filename), format="JPEG", quality=92)

        manifest.append({
            "image_id": f"{base_id}_tamp",
            "filename": tamp_filename,
            "base_id": base_id,
            "template_id": template_id,
            "family": meta["family"],
            "label": 1, # 1 = tampered
            "tamper_type": tamper_type,
            "tamper_bbox": bbox,
            "seed": base_seed + 1
        })

    manifest_path = os.path.join(output_dir, "manifest.json")
    with open(manifest_path, "w") as f:
        json.dump(manifest, f, indent=2)

    print(f"Dataset generated: {len(manifest)} images recorded in {manifest_path}")
    return manifest


def create_contact_sheet(manifest, output_image_path="ml/reports/template_samples.png", samples=40):
    """Saves a visual contact sheet grid of random templates."""
    os.makedirs(os.path.dirname(output_image_path), exist_ok=True)
    images_dir = "ml/data/generated/images"
    
    # Pick genuine samples across templates
    gen_items = [m for m in manifest if m["label"] == 0][:samples]
    
    cols = 8
    rows = math.ceil(len(gen_items) / cols)
    thumb_w, thumb_h = 160, 115

    sheet = Image.new("RGB", (cols * thumb_w, rows * thumb_h), (20, 20, 20))

    for idx, item in enumerate(gen_items):
        fpath = os.path.join(images_dir, item["filename"])
        if os.path.exists(fpath):
            img = Image.open(fpath).resize((thumb_w - 4, thumb_h - 4))
            r = idx // cols
            c = idx % cols
            sheet.paste(img, (c * thumb_w + 2, r * thumb_h + 2))

    sheet.save(output_image_path)
    print(f"Visual contact sheet saved to {output_image_path}")


if __name__ == "__main__":
    manifest = generate_dataset(num_templates=210)
    create_contact_sheet(manifest)
