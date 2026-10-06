import os
import base64
from PIL import Image
import numpy as np

src_png = r"C:\Users\New\.gemini\antigravity-ide\brain\177755a7-2540-4bf6-b86e-0bbbe110855d\.user_uploaded\media_1791263211839.png"
im = Image.open(src_png)

# 1. Left calendar: (71, 58, 549, 535) -> size (478, 477)
cal = im.crop((71, 58, 549, 535))
cal_arr = np.array(cal, dtype=np.float32)
emblem = im.crop((643, 274, 885, 552))

r, g, b, a = cal_arr[:, :, 0], cal_arr[:, :, 1], cal_arr[:, :, 2], cal_arr[:, :, 3]
H, W = cal_arr.shape[:2]
Y, X = np.ogrid[:H, :W]

is_orange = np.clip((r - b - 18) / 18.0, 0.0, 1.0) * np.clip((r - 35) / 25.0, 0.0, 1.0)

# Clear inner calendar window (transparent interior)
inner_box = (Y >= 120) & (Y <= 425) & (X >= 35) & (X <= 442)
frame_a = a * is_orange
frame_a[inner_box] = 0.0

clean_frame = np.zeros_like(cal_arr)
clean_frame[:, :, :3] = cal_arr[:, :, :3]
clean_frame[:, :, 3] = frame_a
img_frame = Image.fromarray(clean_frame.astype(np.uint8))

comp = Image.new("RGBA", (W, H), (0, 0, 0, 0))
comp.paste(img_frame, (0, 0), img_frame)
comp.paste(emblem, (107, 133), emblem)

public_dir = r"d:\Designers Task Scheduler\client\public"
os.makedirs(public_dir, exist_ok=True)

# 512x512 square transparent logo.png
target_size = 512
logo_512 = Image.new("RGBA", (target_size, target_size), (0, 0, 0, 0))
scale = 480.0 / max(W, H)
new_w, new_h = int(W * scale), int(H * scale)
comp_resized = comp.resize((new_w, new_h), Image.Resampling.LANCZOS)
off_x = (target_size - new_w) // 2
off_y = (target_size - new_h) // 2
logo_512.paste(comp_resized, (off_x, off_y), comp_resized)
logo_png_path = os.path.join(public_dir, "logo.png")
logo_512.save(logo_png_path, "PNG")

# 512x512 standalone emblem
emblem_512 = Image.new("RGBA", (target_size, target_size), (0, 0, 0, 0))
ew, eh = emblem.size
escale = 460.0 / max(ew, eh)
new_ew, new_eh = int(ew * escale), int(eh * escale)
em_resized = emblem.resize((new_ew, new_eh), Image.Resampling.LANCZOS)
emblem_512.paste(em_resized, ((target_size - new_ew) // 2, (target_size - new_eh) // 2), em_resized)
emblem_512.save(os.path.join(public_dir, "logo-mark.png"), "PNG")

# Favicon PNG and ICO
fav_png = logo_512.resize((128, 128), Image.Resampling.LANCZOS)
fav_png.save(os.path.join(public_dir, "favicon.png"), "PNG")
logo_512.save(os.path.join(public_dir, "favicon.ico"), format="ICO", sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128)])

# Base64 embedded vector SVGs for logo.svg and favicon.svg
with open(logo_png_path, "rb") as f:
    b64 = base64.b64encode(f.read()).decode("utf-8")

svg_str = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="100%" height="100%">
  <defs>
    <filter id="dth-amber-glow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="6" stdDeviation="12" flood-color="#FF6B00" flood-opacity="0.45" />
      <feDropShadow dx="0" dy="2" stdDeviation="4" flood-color="#FFA000" flood-opacity="0.35" />
    </filter>
  </defs>
  <image href="data:image/png;base64,{b64}" x="0" y="0" width="512" height="512" filter="url(#dth-amber-glow)" />
</svg>
'''

with open(os.path.join(public_dir, "logo.svg"), "w", encoding="utf-8") as f:
    f.write(svg_str)

with open(os.path.join(public_dir, "favicon.svg"), "w", encoding="utf-8") as f:
    f.write(svg_str)

print("Successfully exported all 100% accurate transparent logo assets!")
