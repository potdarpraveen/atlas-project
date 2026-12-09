"""Clean the ticket export and write outputs under data/clean/."""

import argparse
import json
from pathlib import Path

import pandas as pd

PRIORITY_MAP = {"hi": "high", "urgent": "high", "med": "medium", "lo": "low"}


def clean_tickets(data_dir: Path) -> dict[str, int]:
    tickets_path = data_dir / "tickets.csv"
    tickets = pd.read_csv(
        tickets_path,
        encoding="utf-8-sig",
        dtype={"id": "string"},
        na_values=["", "n/a", "-"],
    )
    input_rows = len(tickets)
    tickets = tickets.rename(
        columns=lambda column: column.strip().lower().replace(" ", "_")
    )

    tickets = tickets.drop_duplicates(subset="id", keep="last")
    duplicate_rows = input_rows - len(tickets)

    titles = tickets["title"].astype("string").str.strip()
    valid_titles = titles.str.len().ge(3).fillna(False)
    dropped_titles = int((~valid_titles).sum())
    clean = tickets.loc[valid_titles].copy()
    clean["title"] = titles.loc[valid_titles]

    clean["priority"] = (
        clean["priority"]
        .astype("string")
        .str.strip()
        .str.lower()
        .replace(PRIORITY_MAP)
        .astype("category")
    )
    clean["id"] = pd.to_numeric(clean["id"], errors="coerce").astype("Int64")
    clean["created_at"] = pd.to_datetime(
        clean["created_at"], errors="coerce", utc=True, format="mixed"
    )
    clean["closed_at"] = pd.to_datetime(
        clean["closed_at"], errors="coerce", utc=True, format="mixed"
    )

    output_dir = data_dir / "clean"
    output_dir.mkdir(parents=True, exist_ok=True)
    clean.to_csv(output_dir / "tickets_clean.csv", index=False)
    clean.to_parquet(output_dir / "tickets.parquet", index=False)

    return {
        "input_rows": input_rows,
        "duplicate_rows_dropped": duplicate_rows,
        "invalid_titles_dropped": dropped_titles,
        "rows_written": len(clean),
        "invalid_ids_retained_as_missing": int(clean["id"].isna().sum()),
        "invalid_created_at_retained_as_missing": int(clean["created_at"].isna().sum()),
    }


def clean_json_and_text(data_dir: Path) -> dict[str, int]:
    output_dir = data_dir / "clean"
    output_dir.mkdir(parents=True, exist_ok=True)

    articles = json.loads((data_dir / "articles.json").read_text(encoding="utf-8"))
    if not isinstance(articles, list) or any(
        not isinstance(item, dict) for item in articles
    ):
        raise ValueError("articles.json must contain a JSON array of objects")
    (output_dir / "articles_clean.json").write_text(
        json.dumps(articles, indent=2, ensure_ascii=False) + "\n",
        encoding="utf-8",
    )

    valid_events = []
    rejected_events = []
    with (data_dir / "events.jsonl").open(encoding="utf-8") as file:
        for line_number, line in enumerate(file, start=1):
            if not line.strip():
                continue
            try:
                event = json.loads(line)
            except json.JSONDecodeError as error:
                rejected_events.append(
                    {
                        "line": line_number,
                        "error": error.msg,
                        "raw": line.rstrip("\r\n"),
                    }
                )
                continue
            if not isinstance(event, dict):
                rejected_events.append(
                    {
                        "line": line_number,
                        "error": "JSONL record must be an object",
                        "raw": line.rstrip("\r\n"),
                    }
                )
                continue
            valid_events.append(event)

    (output_dir / "events_clean.jsonl").write_text(
        "".join(json.dumps(event, ensure_ascii=False) + "\n" for event in valid_events),
        encoding="utf-8",
    )
    (output_dir / "events_rejects.jsonl").write_text(
        "".join(
            json.dumps(reject, ensure_ascii=False) + "\n" for reject in rejected_events
        ),
        encoding="utf-8",
    )

    text = (data_dir / "legacy_titles.txt").read_bytes().decode("latin-1")
    clean_lines = [line.rstrip() for line in text.splitlines()]
    clean_text = "\n".join(clean_lines)
    if clean_text:
        clean_text += "\n"
    (output_dir / "legacy_titles_clean.txt").write_text(
        clean_text,
        encoding="utf-8",
        newline="\n",
    )

    return {
        "articles_records_written": len(articles),
        "events_records_written": len(valid_events),
        "events_records_rejected": len(rejected_events),
        "text_lines_written": len(clean_lines),
    }


def main() -> None:
    project_data = Path(__file__).resolve().parents[3] / "data"
    parser = argparse.ArgumentParser(
        description="Clean the ticket, JSON, JSONL, and text data files."
    )
    parser.add_argument(
        "--data-dir",
        type=Path,
        default=project_data,
        help="data directory (default: project-root data/)",
    )
    args = parser.parse_args()

    report = clean_tickets(args.data_dir)
    report.update(clean_json_and_text(args.data_dir))
    print("Cleaned data:")
    for label, value in report.items():
        print(f"  {label.replace('_', ' ')}: {value:,}")
    print(f"  output directory: {(args.data_dir / 'clean').resolve()}")


if __name__ == "__main__":
    main()