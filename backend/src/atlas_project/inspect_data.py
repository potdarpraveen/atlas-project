"""List files in a data directory and count ticket CSV lines."""

import argparse
from collections.abc import Iterator
from pathlib import Path


def list_files(data_dir: Path) -> None:
    paths = sorted(path for path in data_dir.rglob("*") if path.is_file())
    for path in paths:
        relative_path = path.relative_to(data_dir).as_posix()
        print(f"{relative_path:<32} {path.suffix:<8} {path.stat().st_size:>12,} bytes")


def iter_lines(path: Path) -> Iterator[str]:
    with path.open(encoding="utf-8-sig", newline="") as file:
        for line in file:  # noqa: UP028
            yield line


def count_lines(path: Path) -> int:
    return sum(1 for _ in iter_lines(path))


def main() -> None:
    project_data = Path(__file__).resolve().parents[3] / "data"
    parser = argparse.ArgumentParser(
        description="List generated data files and count tickets.csv lines."
    )
    parser.add_argument(
        "data_dir",
        nargs="?",
        type=Path,
        default=project_data,
        help="data directory (default: project-root data/)",
    )
    args = parser.parse_args()

    list_files(args.data_dir)
    print(f"\n{count_lines(args.data_dir / 'tickets.csv'):,} lines in tickets.csv")


if __name__ == "__main__":
    main()