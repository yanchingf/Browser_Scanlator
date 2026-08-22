
import easyocr
import os

current_dir = os.path.dirname(os.path.abspath(__file__))
parent_dir = os.path.dirname(current_dir)

image_path = os.path.join(parent_dir, "images", "image.png")

reader = easyocr.Reader(['ch_sim','en'], gpu=True)

result = reader.readtext(image_path, paragraph=True)
print(result)