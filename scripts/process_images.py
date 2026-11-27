#!/usr/bin/env python3
"""Export responsive WebP files and an ordered portfolio photo list."""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path


SUPPORTED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".tif", ".tiff", ".heic", ".webp"}
MEDIUM_WIDTH = 1200
THUMBNAIL_WIDTH = 720


def natural_sort_key(path: Path) -> list[object]:
    return [int(part) if part.isdigit() else part.casefold() for part in re.split(r"(\d+)", path.name)]


def run(command: list[str]) -> None:
    subprocess.run(command, check=True, stdout=subprocess.DEVNULL)


def image_dimensions(path: Path) -> tuple[int, int]:
    if not path.is_file():
        raise FileNotFoundError(path)
    result = subprocess.check_output(["sips", "-g", "pixelWidth", "-g", "pixelHeight", str(path)], text=True)
    dimensions = dict(line.strip().split(": ", 1) for line in result.splitlines()[1:] if ": " in line)
    try:
        width, height = int(dimensions["pixelWidth"]), int(dimensions["pixelHeight"])
    except (KeyError, ValueError) as error:
        raise ValueError(f"無法讀取圖檔尺寸：{path}") from error
    if width < 1 or height < 1:
        raise ValueError(f"無效的圖檔尺寸：{path}")
    return width, height


def next_image_number(category: dict, prefix: str, directories: tuple[Path, ...]) -> int:
    filenames = {photo["file"] for project in category["projects"] for photo in project["photos"]}
    filenames.update(path.name for directory in directories for path in directory.glob("*.webp"))
    pattern = re.compile(rf"{re.escape(prefix)}-(\d+)\.webp")
    numbers = (int(match[1]) for filename in filenames if (match := pattern.fullmatch(filename)))
    return max(numbers, default=0) + 1


def convert_image(
    source: Path,
    destination: Path,
    target_width: int,
    quality: int,
    temporary_directory: Path,
    fit_longest_edge: bool = False,
) -> None:
    intermediate = temporary_directory / f"{destination.stem}-{target_width}.png"
    resize_arguments = ["-Z", str(target_width)] if fit_longest_edge else ["--resampleWidth", str(target_width)]
    run([
        "sips",
        *resize_arguments,
        "-s",
        "format",
        "png",
        str(source),
        "--out",
        str(intermediate),
    ])
    run([
        "cwebp",
        "-quiet",
        "-q",
        str(quality),
        "-metadata",
        "icc",
        str(intermediate),
        "-o",
        str(destination),
    ])


def parse_arguments() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="依 portfolio.json 的分類設定，輸出 WebP 與含原圖尺寸的 photos 清單。"
    )
    parser.add_argument("source", type=Path, help="放置原始照片的資料夾")
    parser.add_argument("category", help="portfolio.json 內的分類代號，例如 event")
    parser.add_argument("--start", type=int, help="起始編號；省略時自動接續現有檔名")
    parser.add_argument("--max-width", type=int, default=1600, help="大圖最長邊上限（預設 1600）")
    parser.add_argument("--quality", type=int, default=85, help="WebP 品質 1–100（預設 85）")
    parser.add_argument("--medium-quality", type=int, default=82, help="中尺寸 WebP 品質 1–100（預設 82）")
    parser.add_argument("--thumbnail-quality", type=int, default=78, help="縮圖 WebP 品質 1–100（預設 78）")
    parser.add_argument("--overwrite", action="store_true", help="允許覆寫既有輸出檔")
    parser.add_argument("--dry-run", action="store_true", help="只顯示預計輸出的檔案")
    return parser.parse_args()


def fail(message: str) -> None:
    print(f"錯誤：{message}", file=sys.stderr)
    raise SystemExit(1)


def main() -> None:
    args = parse_arguments()
    repository_root = Path(__file__).resolve().parent.parent
    portfolio_path = repository_root / "portfolio.json"

    if not args.source.is_dir():
        fail(f"找不到原始照片資料夾：{args.source}")
    if not portfolio_path.is_file():
        fail(f"找不到 {portfolio_path}")
    if args.start is not None and args.start < 1:
        fail("--start 必須大於 0")
    if args.max_width < 1:
        fail("圖片尺寸必須大於 0")
    if not all(1 <= quality <= 100 for quality in (args.quality, args.medium_quality, args.thumbnail_quality)):
        fail("WebP 品質必須介於 1–100")

    portfolio = json.loads(portfolio_path.read_text(encoding="utf-8"))
    if portfolio.get("version") != 2:
        fail("請先將 portfolio.json 轉換成含 photos 的第 2 版資料")
    categories = portfolio.get("categories", {})
    if args.category not in categories:
        fail(f"portfolio.json 沒有分類「{args.category}」")

    category = categories[args.category]
    image_directory = category.get("imageDirectory")
    if not image_directory or "projects" not in category:
        fail(f"分類「{args.category}」不是照片分類")

    sources = sorted(
        (
            path
            for path in args.source.iterdir()
            if path.is_file() and path.suffix.casefold() in SUPPORTED_EXTENSIONS
        ),
        key=natural_sort_key,
    )
    if not sources:
        fail("資料夾內沒有支援的照片格式")

    output_directory = repository_root / str(image_directory)
    medium_directory = output_directory / category["mediumDirectory"]
    thumbnail_directory = output_directory / category["thumbnailDirectory"]
    directories = (output_directory, medium_directory, thumbnail_directory)
    start = args.start if args.start is not None else next_image_number(category, args.category, directories)

    outputs = []
    for offset, _source in enumerate(sources):
        number = start + offset
        filename = f"{args.category}-{number:02d}.webp"
        outputs.append(tuple(directory / filename for directory in directories))

    conflicts = [path for variants in outputs for path in variants if path.exists()]
    if conflicts and not args.overwrite:
        preview = "\n".join(f"  - {path.relative_to(repository_root)}" for path in conflicts[:8])
        fail("以下輸出已存在；確認後加上 --overwrite：\n" + preview)

    print(f"分類：{args.category}")
    print(f"來源：{args.source.resolve()}")
    print(f"編號：{start:02d}–{start + len(sources) - 1:02d}")
    print(f"大圖：最長邊 {args.max_width}px，WebP 品質 {args.quality}")
    print(f"中尺寸：寬度 {MEDIUM_WIDTH}px，WebP 品質 {args.medium_quality}")
    print(f"縮圖：寬度 {THUMBNAIL_WIDTH}px，WebP 品質 {args.thumbnail_quality}")

    if args.dry_run:
        for source, variants in zip(sources, outputs):
            for path in variants:
                print(f"{source.name} -> {path.relative_to(repository_root)}")
        return

    missing_commands = [command for command in ("sips", "cwebp") if shutil.which(command) is None]
    if missing_commands:
        fail("缺少必要工具：" + "、".join(missing_commands))

    for directory in directories:
        directory.mkdir(parents=True, exist_ok=True)

    photos = []
    with tempfile.TemporaryDirectory(prefix=".portfolio-images-", dir=output_directory) as temporary:
        temporary_directory = Path(temporary)
        staged = []
        for source, (full, medium, thumbnail) in zip(sources, outputs):
            print(f"處理 {source.name} -> {full.name}")
            staged_full = temporary_directory / f"full-{full.name}"
            staged_medium = temporary_directory / f"medium-{full.name}"
            staged_thumbnail = temporary_directory / f"thumb-{full.name}"
            convert_image(source, staged_full, args.max_width, args.quality, temporary_directory, fit_longest_edge=True)
            convert_image(source, staged_medium, MEDIUM_WIDTH, args.medium_quality, temporary_directory)
            convert_image(source, staged_thumbnail, THUMBNAIL_WIDTH, args.thumbnail_quality, temporary_directory)
            width, height = image_dimensions(staged_full)
            photos.append({"file": full.name, "w": width, "h": height})
            staged.extend(((staged_full, full), (staged_medium, medium), (staged_thumbnail, thumbnail)))

        created = []
        try:
            for source, destination in staged:
                if args.overwrite:
                    source.replace(destination)
                else:
                    os.link(source, destination)
                    created.append(destination)
        except OSError as error:
            for path in created:
                path.unlink()
            fail(str(error))

    snippet = {
        "id": "new-project",
        "year": "YYYY",
        "type": "作品類型",
        "title": "作品名稱",
        "photos": photos,
    }
    print("\n完成。請將這筆資料調整後加入 portfolio.json 的 projects：")
    print(json.dumps(snippet, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
