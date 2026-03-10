#!/usr/bin/env python3
"""
Quick script to create a PDF matching images to prompt numbers
"""

from reportlab.lib.pagesizes import letter, A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import inch
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, PageBreak, Image
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
import os
import glob
from PIL import Image as PILImage

def create_image_prompt_manifest(image_dir=None):
    """Create a PDF manifest matching images to prompts
    
    Args:
        image_dir: Optional directory path containing image files named like '1.jpg', '2.jpg', etc.
    """
    
    # Image descriptions mapped to prompt numbers based on visual analysis
    matches = [
        (1, "Full body shot, standing with left hand in pocket, holding light blue cup in right hand. Grey wool overcoat, navy v-neck, burgundy tie, light wash jeans, white cap with blue brim, white sneakers. Urban setting with grey stone wall."),
        (2, "Close-up, cream baseball cap with 'COURTLAND PARK CHICAGO, IL' logo, gold earring, cream fluffy garment. Warm reddish-orange background."),
        (3, "Leaning against stone wall, light blue wool overcoat, white knitted scarf, white cap with 'SF' logo backwards, sunglasses on brim. Holding cup and phone."),
        (4, "Standing, greyish-blue overcoat, white knitted scarf, White Sox cap, holding blue coffee cup, dark-rimmed glasses. Urban setting with textured stone wall."),
        (5, "Walking on city street, taupe coat, looking at phone, STUDIO NICHOLSON building in background. Black bag on shoulder."),
        (6, "Standing, brown trench coat over brown collared shirt, black relaxed-fit trousers, black dress shoes. STUDIO NICHOLSON storefront. European street setting."),
        (7, "Seated on asphalt, holding iPhone horizontally, taupe wool coat, chunky brown knit sweater, dark jeans, black boots. Silver watch and rings visible."),
        (8, "Three-quarter shot, striped polo shirt (gray/beige), tote bag on shoulder, tan jacket over arm, holding smartphone. Urban setting with stone facade."),
        (9, "Side angle, waist down, striped knit sweater (beige/brown), black wide-leg trousers, black boots. Tote bag and jacket over arm. Stone wall background."),
        (10, "Seated in wooden chair, black top and pants, outdoor winter landscape with snow-covered mountains, pine trees, frozen lake. Clear blue sky."),
        (11, "In car driver's seat, black beanie, grey/green puffer jacket, gold hoop earring, snowy mountain landscape visible through window. Aspen, Colorado."),
        (12, "Close-up, Prada beanie with red/white logo, futuristic ski goggles, grey/white pinstriped ski jacket. Snowy mountain range background."),
        (13, "Three-quarter shot, back to camera, black long-sleeved shirt, dark wash jeans, modern bathroom with white subway tiles, mirror visible."),
        (14, "Leaning on Polaris snowmobile, light grey puffer jacket, black hoodie, black pants. Rustic wooden cabin, snowy mountains. Aspen, Colorado."),
        (15, "Three-quarter shot, black Prada jacket with logo, warm-toned wooden elevator interior. Rich wood paneling, brass handrail."),
        (16, "Standing with horse, light grey/sage green puffer jacket, black top and pants. Touching horse's nose. Snowy mountain environment, wooden cabin. Aspen, Colorado."),
        (17, "Medium shot portrait, dark puffer jacket with high collar, snow-capped mountains and pine trees in background. Aspen, Colorado."),
        (18, "Looking over shoulder, dark grey/black Prada ski jacket with red stripe, black ski goggles on forehead, holding snowboard. Alpine ski slope, Aspen, Colorado."),
        (19, "Leaning against log cabin wall, black fitted shirt and trousers, black beanie, watch visible. Looking through doorway at snowy landscape. Aspen, Colorado."),
        (20, "Medium close-up, dark brown leather jacket, holding white coffee cup with blue lid. Indoor cafe setting, warm lighting, blurred background."),
        (21, "Medium shot, dark brown leather jacket, holding white coffee cup, dark sunglasses. Urban setting, Hamburg, Germany. Dark textured building facade."),
        (22, "Seated on orange velvet bench, all-black outfit, silver watch, black sunglasses. Upscale clothing store, Hamburg, Germany. Racks of clothes in background."),
        (23, "Close-up of hand holding black leather dress shoe. Black leather watch with gold buckle, gold bracelet. Retail store with shoe shelves in background."),
        (24, "Standing on cobblestone street, dark brown leather jacket, wide-leg dark grey trousers, holding white coffee cup. European street, Hamburg, Germany. Brick buildings, storefronts."),
        (25, "Full body shot, dark blue wool overcoat, hoodie with hood up, sunglasses, light wash jeans, black patent leather loafers. Urban street, Hamburg, Germany. Building with '53' and 'Stingers' storefront."),
        (26, "Medium shot, dark brown leather jacket, holding white cup with brown lid. Urban street, Hamburg, Germany. Building with large glass windows."),
        (27, "Three-quarter shot, brown leather jacket, dark grey cargo pants, dark sunglasses. Urban streetscape, Hamburg, Germany. Evening lighting, multi-story buildings."),
        (28, "Full body shot, black wool trench coat, black turtleneck, dark sunglasses. Outdoor winter setting, snow-covered ground, snow-laden evergreen trees. Suburban neighborhood."),
        (29, "Three-quarter shot, black turtleneck, black wool trench coat, slight smile. Snowy environment, large snow-covered evergreen tree in background. Winter landscape."),
        (30, "Full body shot, striped polo shirt, high-waisted wide-leg trousers, brown leather clutch bag, loafers. Indoor setting, light grey concrete floor and wall.")
    ]
    
    # Create PDF
    filename = "Image_Prompt_Manifest.pdf"
    doc = SimpleDocTemplate(filename, pagesize=letter,
                            rightMargin=0.75*inch, leftMargin=0.75*inch,
                            topMargin=0.75*inch, bottomMargin=0.75*inch)
    
    # Container for the 'Flowable' objects
    elements = []
    
    # Define styles
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        'CustomTitle',
        parent=styles['Heading1'],
        fontSize=24,
        textColor='#000000',
        spaceAfter=30,
        alignment=TA_CENTER
    )
    
    heading_style = ParagraphStyle(
        'CustomHeading',
        parent=styles['Heading2'],
        fontSize=16,
        textColor='#1a1a1a',
        spaceAfter=12,
        spaceBefore=12
    )
    
    prompt_style = ParagraphStyle(
        'PromptStyle',
        parent=styles['Normal'],
        fontSize=11,
        textColor='#333333',
        spaceAfter=15,
        leftIndent=20,
        rightIndent=20
    )
    
    # Title
    elements.append(Paragraph("Image to Prompt Number Manifest", title_style))
    elements.append(Spacer(1, 0.3*inch))
    elements.append(Paragraph("Quick Reference Guide", styles['Normal']))
    elements.append(Spacer(1, 0.2*inch))
    
    # Add matches
    for prompt_num, description in matches:
        # Prompt number header
        elements.append(Paragraph(f"<b>PROMPT {prompt_num}</b>", heading_style))
        
        # Try to add image if image_dir is provided
        if image_dir:
            image_path = None
            # Try common image extensions and naming patterns
            for ext in ['.jpg', '.jpeg', '.png', '.heic', '.JPG', '.JPEG', '.PNG', '.HEIC']:
                # Try pattern: batch-image-1.png, batch-image-2.png, etc. (with or without parentheses)
                pattern = os.path.join(image_dir, f"batch-image-{prompt_num}*{ext}")
                matches = glob.glob(pattern)
                if matches:
                    # Use the first match (or could sort by modification time)
                    image_path = sorted(matches)[0]
                    break
                # Try pattern: 1.jpg, 2.jpg, etc.
                test_path = os.path.join(image_dir, f"{prompt_num}{ext}")
                if os.path.exists(test_path):
                    image_path = test_path
                    break
                # Try pattern: image_1.jpg, img_1.jpg, etc.
                for prefix in ['image_', 'img_', 'photo_', '']:
                    test_path = os.path.join(image_dir, f"{prefix}{prompt_num}{ext}")
                    if os.path.exists(test_path):
                        image_path = test_path
                        break
                if image_path:
                    break
            
            if image_path:
                try:
                    # Convert HEIC to JPEG if needed
                    if image_path.lower().endswith('.heic'):
                        pil_img = PILImage.open(image_path)
                        # Convert to RGB if needed
                        if pil_img.mode != 'RGB':
                            pil_img = pil_img.convert('RGB')
                        # Save as temporary JPEG
                        temp_path = image_path.replace('.heic', '_temp.jpg').replace('.HEIC', '_temp.jpg')
                        pil_img.save(temp_path, 'JPEG')
                        image_path = temp_path
                    
                    # Create Image object with max width
                    img = Image(image_path, width=5*inch, height=7*inch, kind='proportional')
                    elements.append(img)
                    elements.append(Spacer(1, 0.1*inch))
                except Exception as e:
                    print(f"Warning: Could not add image for prompt {prompt_num}: {e}")
        
        # Description
        elements.append(Paragraph(description, prompt_style))
        elements.append(Spacer(1, 0.2*inch))
    
    # Build PDF
    doc.build(elements)
    print(f"✓ PDF created: {filename}")
    return filename

if __name__ == "__main__":
    import sys
    image_directory = sys.argv[1] if len(sys.argv) > 1 else None
    if image_directory and not os.path.isdir(image_directory):
        print(f"Warning: Image directory '{image_directory}' not found. Creating PDF without images.")
        image_directory = None
    create_image_prompt_manifest(image_dir=image_directory)
