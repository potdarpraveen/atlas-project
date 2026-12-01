"""Demonstrate YAML, Markdown sections, and CSV encoding behavior."""

import argparse
import csv
import re
from pathlib import Path

import yaml

FRONT_MATTER = re.compile(r"\A---\r?\n.*?\r?\n---\r?\n", re.DOTALL)


def markdown_sections(path: Path) -> list[tuple[str, str]]:
    text = path.read_text(encoding="utf-8")
    text = FRONT_MATTER.sub("", text, count=1)
    parts = re.split(r"^## +", text, flags=re.MULTILINE)
    sections = []
    for part in parts[1:]:
        heading, separator, body = part.partition("\n")
        if separator:
            sections.append((heading.strip(), body.strip()))
    return sections


def first_csv_column(path: Path, encoding: str) -> str:
    with path.open(encoding=encoding, newline="") as file:
        header = next(csv.reader(file), [])
    if not header:
        raise ValueError(f"CSV has no header: {path}")
    return header[0]


def main() -> None:
    project_data = Path(__file__).resolve().parents[2] / "data"
    parser = argparse.ArgumentParser(
        description="Inspect sources.yaml, a Markdown article, and CSV encodings."
    )
    parser.add_argument(
        "--data-dir",
        type=Path,
        default=project_data,
        help="data directory (default: project-root data/)",
    )
    parser.add_argument(
        "--article",
        default="vpn-setup.md",
        help="Markdown article filename from the configured KB directory",
    )
    args = parser.parse_args()

    config = yaml.safe_load(
        (args.data_dir / "sources.yaml").read_text(encoding="utf-8")
    )
    print("CSV config:", config["csv"])

    article_path = args.data_dir / config["markdown"]["path"] / args.article
    print(f"\nSections in {article_path.name}:")
    for heading, body in markdown_sections(article_path):
        print(f"- {heading}: {body}")

    csv_path = args.data_dir / config["csv"]["path"]
    print(f"\nFirst CSV column in {csv_path.name}:")
    for encoding in ("utf-8", "utf-8-sig"):
        print(f"{encoding}: {first_csv_column(csv_path, encoding)!r}")


if __name__ == "__main__":
    main()
