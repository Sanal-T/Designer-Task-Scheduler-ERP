import base64
import os
from PIL import Image

workspace_root = r"d:\Designers Task Scheduler"
public_dir = os.path.join(workspace_root, "client", "public")
src_png = r"C:\Users\New\.gemini\antigravity-ide\brain\177755a7-2540-4bf6-b86e-0bbbe110855d\.user_uploaded\media_1791263211839.png"
src_jpg = r"C:\Users\New\.gemini\antigravity-ide\brain\177755a7-2540-4bf6-b86e-0bbbe110855d\.user_uploaded\media_1791263211866.jpg"

os.makedirs(public_dir, exist_ok=True)

# 1. Process source PNG
im = Image.open(src_png)

# Calendar crop: bbox is roughly (70, 56, 550, 536)
cal_crop = im.crop((70, 56, 550, 536))
target_size = 512
logo_png = Image.new("RGBA", (target_size, target_size), (0, 0, 0, 0))
w, h = cal_crop.size
scale = 480.0 / max(w, h)
new_w, new_h = int(w * scale), int(h * scale)
cal_resized = cal_crop.resize((new_w, new_h), Image.Resampling.LANCZOS)
offset_x = (target_size - new_w) // 2
offset_y = (target_size - new_h) // 2
logo_png.paste(cal_resized, (offset_x, offset_y), cal_resized)
logo_png_path = os.path.join(public_dir, "logo.png")
logo_png.save(logo_png_path, "PNG")

# Emblem standalone crop
emblem_crop = im.crop((640, 270, 890, 555))
we, he = emblem_crop.size
scale_e = 480.0 / max(we, he)
new_we, new_he = int(we * scale_e), int(he * scale_e)
emblem_resized = emblem_crop.resize((new_we, new_he), Image.Resampling.LANCZOS)
mark_png = Image.new("RGBA", (target_size, target_size), (0, 0, 0, 0))
mark_png.paste(emblem_resized, ((target_size - new_we) // 2, (target_size - new_he) // 2), emblem_resized)
mark_png_path = os.path.join(public_dir, "logo-mark.png")
mark_png.save(mark_png_path, "PNG")

# Square JPEG version
im2 = Image.open(src_jpg)
logo_square_path = os.path.join(public_dir, "logo-square.jpg")
im2.save(logo_square_path, "JPEG", quality=95)

# Favicons
fav_png_path = os.path.join(public_dir, "favicon.png")
fav_png = logo_png.resize((128, 128), Image.Resampling.LANCZOS)
fav_png.save(fav_png_path, "PNG")

fav_ico_path = os.path.join(public_dir, "favicon.ico")
logo_png.save(fav_ico_path, format="ICO", sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128)])

# Base64 SVGs for favicon.svg and logo.svg
with open(logo_png_path, "rb") as f:
    b64_logo = base64.b64encode(f.read()).decode("utf-8")

svg_content = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%">
  <defs>
    <filter id="dth-glow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="6" stdDeviation="12" flood-color="#f97316" flood-opacity="0.35" />
      <feDropShadow dx="0" dy="2" stdDeviation="4" flood-color="#ea580c" flood-opacity="0.25" />
    </filter>
  </defs>
  <image href="data:image/png;base64,{b64_logo}" x="0" y="0" width="512" height="512" filter="url(#dth-glow)" />
</svg>
'''

with open(os.path.join(public_dir, "logo.svg"), "w", encoding="utf-8") as f:
    f.write(svg_content)

with open(os.path.join(public_dir, "favicon.svg"), "w", encoding="utf-8") as f:
    f.write(svg_content)

print("All logo public assets successfully created in:", public_dir)
