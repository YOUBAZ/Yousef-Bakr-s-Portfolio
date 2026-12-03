"""Small copies of the generated covers, for the home page's globe of work.

The covers in public/images/{projects,blog} are about 2500px wide. The globe
shows each one about 120px wide, several times over, so it loads these instead:
    public/images/thumbs/<kind>/<name>.png   480px wide

Run after brand-kit/tools/build_covers.py:  npm run thumbs:build
"""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent / "public" / "images"
WIDTH = 480


def main() -> None:
    count = 0
    for kind in ("projects", "blog"):
        out = ROOT / "thumbs" / kind
        out.mkdir(parents=True, exist_ok=True)
        for source in sorted((ROOT / kind).glob("*.png")):
            with Image.open(source) as image:
                size = (WIDTH, round(WIDTH * image.height / image.width))
                image.convert("RGB").resize(size, Image.LANCZOS).save(
                    out / source.name, optimize=True
                )
                count += 1
    print(f"{count} thumbnails in {ROOT / 'thumbs'}")


if __name__ == "__main__":
    main()
