#!/usr/bin/env python3
"""Convert numbered portfolio projects to explicit photo lists."""

import argparse
import json
import sys
import tempfile
from pathlib import Path
from subprocess import CalledProcessError

from process_images import image_dimensions


REPOSITORY_ROOT = Path(__file__).resolve().parent.parent


def migrate(portfolio: dict) -> dict:
    if portfolio.get("version") != 1:
        raise ValueError("只支援含 start / count 的第 1 版 portfolio.json")

    for category in portfolio["categories"].values():
        if "projects" not in category:
            continue

        directory = REPOSITORY_ROOT / category["imageDirectory"]
        prefix = category.pop("imagePrefix")
        extension = category.pop("extension", "webp")
        category.pop("layout", None)
        category.pop("dimensions", None)

        for project in category["projects"]:
            start = project.pop("start")
            count = project.pop("count")
            photos = []
            for number in range(start, start + count):
                filename = f"{prefix}-{number:02d}.{extension}"
                for key in ("thumbnailDirectory", "mediumDirectory"):
                    if category.get(key):
                        variant = directory / category[key] / filename
                        if not variant.is_file():
                            raise FileNotFoundError(variant)
                width, height = image_dimensions(directory / filename)
                photos.append({"file": filename, "w": width, "h": height})
            project["photos"] = photos

    portfolio["version"] = 2
    return portfolio


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("input", type=Path, nargs="?", default=REPOSITORY_ROOT / "portfolio.json")
    parser.add_argument("--write", action="store_true", help="覆寫輸入檔；預設將結果輸出到 stdout")
    args = parser.parse_args()

    try:
        portfolio = json.loads(args.input.read_text(encoding="utf-8"))
        result = json.dumps(migrate(portfolio), ensure_ascii=False, indent=2) + "\n"
        if args.write:
            destination = args.input.resolve()
            with tempfile.TemporaryDirectory(prefix=".portfolio-migration-", dir=destination.parent) as temporary:
                output = Path(temporary) / destination.name
                output.write_text(result, encoding="utf-8")
                output.chmod(destination.stat().st_mode)
                output.replace(destination)
        else:
            sys.stdout.write(result)
    except (OSError, CalledProcessError, KeyError, ValueError) as error:
        parser.exit(1, f"轉換失敗：{error}\n")


if __name__ == "__main__":
    main()
