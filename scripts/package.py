"""Build a browser-ready ZIP using only the Python standard library."""
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parent.parent
src = root / "extension"
version = json.loads((src / "manifest.json").read_text(encoding="utf-8"))["version"]
dest = root / "dist" / f"ZhihuLite-{version}.zip"
dest.parent.mkdir(exist_ok=True)
assets = sorted(p for p in src.rglob("*") if p.is_file() and
                p.suffix in {".js", ".json", ".html", ".css", ".png"})
with ZipFile(dest, "w") as archive:
    for asset in assets:
        name = asset.relative_to(src).as_posix()
        info = ZipInfo(name)
        info.create_system = 3
        info.external_attr = 0o100644 << 16
        archive.writestr(info, asset.read_bytes(), compress_type=ZIP_DEFLATED)
with ZipFile(dest) as archive:
    assert archive.testzip() is None
    assert json.loads(archive.read("manifest.json"))["version"] == version
    for asset in assets:
        assert archive.read(asset.relative_to(src).as_posix()) == asset.read_bytes()
print(dest.name)
