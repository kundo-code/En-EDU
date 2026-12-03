from pathlib import Path
from urllib.request import urlretrieve
p=Path("ocr")
p.mkdir(exist_ok=True)
assets={
"tesseract.min.js":"https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js",
"worker.min.js":"https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/worker.min.js",
"tesseract-core.wasm.js":"https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1/tesseract-core.wasm.js",
"tesseract-core.wasm":"https://cdn.jsdelivr.net/npm/tesseract.js-core@5.1.1/tesseract-core.wasm",
"eng.traineddata.gz":"https://tessdata.projectnaptha.com/4.0.0_fast/eng.traineddata.gz",
"kor.traineddata.gz":"https://tessdata.projectnaptha.com/4.0.0_fast/kor.traineddata.gz"
}
for name,url in assets.items():
    urlretrieve(url,p/name)
