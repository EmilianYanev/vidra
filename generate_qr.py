import qrcode
from qrcode.image.styledpil import StyledPilImage
from qrcode.image.styles.moduledrawers.pil import CircleModuleDrawer
from PIL import Image, ImageDraw

def generate_custom_qr(data, logo_path, qr_path, logo_size_ratio=0.2, border_radius=15, padding=12, error_correction=qrcode.constants.ERROR_CORRECT_H):
    """
    Generates a QR code with a central logo, rounded corners, and a padded white background.
    """
    # 1. Configure the QR code
    qr = qrcode.QRCode(
        version=None,
        error_correction=error_correction,
        box_size=10,
        border=4,
    )
    qr.add_data(data)
    qr.make(fit=True)

    # 2. Generate the QR image 
    # (Uncomment the standard line and comment the styled lines if you prefer standard square blocks)
    
    # --- VERCEL DOT STYLE ---
    qr_img = qr.make_image(
        image_factory=StyledPilImage, 
        module_drawer=CircleModuleDrawer()
    ).convert('RGB')
    
    # --- STANDARD BLOCK STYLE ---
    # qr_img = qr.make_image(fill_color="black", back_color="white").convert('RGB')

    qr_width, qr_height = qr_img.size

    # 3. Open and resize the logo
    logo = Image.open(logo_path).convert("RGBA")
    logo_max_size = int(qr_width * logo_size_ratio)
    logo.thumbnail((logo_max_size, logo_max_size), Image.Resampling.LANCZOS)
    lw, lh = logo.size

    # 4. Create the padded white background layer
    pad_w, pad_h = lw + (padding * 2), lh + (padding * 2)
    
    # Mask for the white padding (making the outer white box rounded too)
    pad_mask = Image.new('L', (pad_w, pad_h), 0)
    pad_draw = ImageDraw.Draw(pad_mask)
    # We make the outer radius slightly larger than the inner logo for a uniform look
    pad_draw.rounded_rectangle((0, 0, pad_w - 1, pad_h - 1), radius=border_radius + (padding // 2), fill=255)
    
    # Solid white image for the background
    white_bg = Image.new("RGBA", (pad_w, pad_h), (255, 255, 255, 255))
    
    # Paste the white background onto the exact center of the QR code
    pad_pos = ((qr_width - pad_w) // 2, (qr_height - pad_h) // 2)
    qr_img.paste(white_bg, pad_pos, pad_mask)

    # 5. Create the rounded logo layer
    logo_mask = Image.new('L', (lw, lh), 0)
    logo_draw = ImageDraw.Draw(logo_mask)
    logo_draw.rounded_rectangle((0, 0, lw - 1, lh - 1), radius=border_radius, fill=255)

    rounded_logo = Image.new("RGBA", (lw, lh), (0, 0, 0, 0))
    rounded_logo.paste(logo, (0, 0), logo_mask)

    # Paste the rounded logo perfectly in the center of the white padding
    logo_pos = ((qr_width - lw) // 2, (qr_height - lh) // 2)
    qr_img.paste(rounded_logo, logo_pos, logo_mask)

    # 6. Save the final image
    qr_img.save(qr_path)
    print(f"✅ Success! Vercel-style QR code saved to {qr_path}")

if __name__ == "__main__":
    # Your project paths
    project_root = "/home/victor/enduro/vidra-ui/public/"
    logo_filename = project_root + "vidra-logo.png"
    qr_output_filename = project_root + "vidra_qr_custom.png"
    
    # The Vercel URL you are targeting
    qr_data = "https://vidra-ui.vercel.app" 

    # Adjust padding to increase/decrease the white space!
    generate_custom_qr(
        data=qr_data, 
        logo_path=logo_filename, 
        qr_path=qr_output_filename, 
        border_radius=15, 
        padding=15  # <--- Change this number to tweak the white border thickness
    )