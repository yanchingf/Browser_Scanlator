
import base64
import io
import os

import easyocr
import numpy as np
from argostranslate import package, translate
from dotenv import load_dotenv
from fastapi import FastAPI
from PIL import Image
from pydantic import BaseModel

load_dotenv()  # reads .env for any local config/secrets you add later

# Set gpu=False unless you have a working local CUDA setup
reader = easyocr.Reader(['ko', 'en'], gpu=False)

app = FastAPI()


@app.get("/")
async def root():
    return {"message": "Hello World"}


@app.get("/health")
async def check_health():
    return {"status": "ok"}


def argos_setup(from_code="ko", to_code="en"):
    package.update_package_index()
    available_packages = package.get_available_packages()
    available_package = list(
        filter(
            lambda x: x.from_code == from_code and x.to_code == to_code,
            available_packages,
        )
    )[0]
    download_path = available_package.download()
    package.install_from_path(download_path)


def argos_translate(s, from_code="ko", to_code="en"):
    installed_languages = translate.get_installed_languages()
    from_lang = list(filter(lambda x: x.code == from_code, installed_languages))[0]
    to_lang = list(filter(lambda x: x.code == to_code, installed_languages))[0]
    translation = from_lang.get_translation(to_lang)
    return translation.translate(s)


argos_setup(from_code="ko", to_code="en")


class ImageRequest(BaseModel):
    image_base64: str
    lang_og: str = "ko"
    lang_t: str = "en"


class Textbox(BaseModel):
    text_og: str
    text_t: str
    lang_og: str
    lang_t: str
    x_min: int
    x_max: int
    y_min: int
    y_max: int


class ImageResponse(BaseModel):
    boxes: list[Textbox]


def polygon_to_rect(polygon):
    x = [p[0] for p in polygon]
    y = [p[1] for p in polygon]
    return int(min(x)), int(min(y)), int(max(x)), int(max(y))


CONFIDENCE_THRESHOLD = 0.3


def ocr_to_textboxes(ocr_result, lang_og="ko", lang_t="en"):
    boxes = []
    for polygon, text, confidence in ocr_result:
        if confidence < CONFIDENCE_THRESHOLD:
            continue
        x_min, y_min, x_max, y_max = polygon_to_rect(polygon)
        translated = argos_translate(text, from_code=lang_og, to_code=lang_t)
        boxes.append(
            Textbox(
                text_og=text,
                text_t=translated,
                lang_og=lang_og,
                lang_t=lang_t,
                x_min=x_min,
                y_min=y_min,
                x_max=x_max,
                y_max=y_max,
            )
        )
    return boxes


@app.post("/translate", response_model=ImageResponse)
async def translate_image(req: ImageRequest):
    img_bytes = base64.b64decode(req.image_base64)
    img = Image.open(io.BytesIO(img_bytes)).convert("RGB")
    img_np = np.array(img)

    ocr_result = reader.readtext(img_np, detail=1)
    boxes = ocr_to_textboxes(ocr_result, lang_og=req.lang_og, lang_t=req.lang_t)
    return ImageResponse(boxes=boxes)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)