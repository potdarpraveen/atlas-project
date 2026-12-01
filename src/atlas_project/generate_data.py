"""Generate the Day 3 sample files under a local data directory."""

import argparse
import csv
import json
import random
from datetime import UTC, datetime, timedelta
from pathlib import Path

ARTICLES = {
    "vpn-setup": (
        "it-ops",
        ["vpn", "network"],
        ["Before you start", "Install the client", "Troubleshooting"],
    ),
    "password-reset": (
        "service-desk",
        ["identity", "sso"],
        ["Self-service reset", "Locked accounts"],
    ),
    "expense-claims": (
        "finance",
        ["expenses"],
        ["What you can claim", "Deadlines", "Receipts"],
    ),
}
PRIORITY_VARIANTS = [
    "high",
    "High",
    " HIGH ",
    "hi",
    "urgent",
    "medium",
    "Medium",
    "med",
    "low",
    "Low",
    " low",
]
CATEGORIES = ["network", "identity", "hardware", "billing", "software"]
TAGS = [
    "vpn",
    "wifi",
    "sso",
    "mfa",
    "laptop",
    "printer",
    "invoice",
    "refund",
    "outlook",
    "teams",
]
FIELDS = [
    "id",
    "title",
    "priority",
    "category",
    "created_at",
    "closed_at",
    "customer_id",
    "tags",
]


def generate_data(data_dir: Path, seed: int = 7) -> list[Path]:
    rng = random.Random(seed)
    kb_dir = data_dir / "kb"
    clean_dir = data_dir / "clean"
    kb_dir.mkdir(parents=True, exist_ok=True)
    clean_dir.mkdir(parents=True, exist_ok=True)

    for slug, (owner, tags, sections) in ARTICLES.items():
        body = "\n\n".join(
            f"## {heading}\n{heading} for {slug.replace('-', ' ')}: "
            f"follow the steps in order and contact {owner} if stuck."
            for heading in sections
        )
        (kb_dir / f"{slug}.md").write_text(
            f"---\nowner: {owner}\ntags: {tags}\n"
            f"updated: 2026-11-{rng.randint(1, 20):02d}\n---\n"
            f"# {slug.replace('-', ' ').title()}\n\n{body}\n",
            encoding="utf-8",
        )

    now = datetime.now(UTC)

    def format_date(value: datetime) -> str:
        return rng.choice(
            [
                value.strftime("%Y-%m-%d %H:%M:%S"),
                value.strftime("%Y-%m-%dT%H:%M:%SZ"),
                value.strftime("%Y-%m-%d"),
                value.strftime("%Y/%m/%d %H:%M"),
            ]
        )

    titles = [
        "VPN drops every hour",
        "Cannot reset password",
        "Laptop fan noise",
        "Invoice mismatch",
        "Teams crashes on start",
        "Printer offline",
        "MFA code not arriving",
        "Refund not received",
    ]
    rows = []
    for index in range(1, 1181):
        created = now - timedelta(days=rng.randint(2, 330), hours=rng.randint(0, 23))
        closed = (
            created + timedelta(days=rng.randint(0, 9)) if rng.random() < 0.6 else None
        )
        rows.append(
            {
                "id": str(1000 + index),
                "title": rng.choice(titles),
                "priority": rng.choice(PRIORITY_VARIANTS),
                "category": rng.choice(CATEGORIES),
                "created_at": format_date(created),
                "closed_at": closed.strftime("%Y-%m-%d %H:%M:%S") if closed else "",
                "customer_id": f"C-{rng.randint(1, 60):03d}",
                "tags": "; ".join(rng.sample(TAGS, rng.randint(1, 3))),
            }
        )

    for row in rng.sample(rows, 12):
        row["title"] = ""
    for row in rng.sample(rows, 6):
        row["title"] = "ok"
    for row in rng.sample(rows, 5):
        row["id"] += "a"
    for row in rng.sample(rows, 8):
        row["created_at"] = rng.choice(["not a date", "31/02/2026", ""])
    for row in rng.sample(rows, 4):
        row["closed_at"] = "2020-01-01 00:00:00"
    for row in rng.sample(rows, 7):
        row["customer_id"] = "C-999"

    rows.extend(dict(row, priority="high") for row in rng.sample(rows, 24))
    rng.shuffle(rows)

    with (data_dir / "tickets.csv").open("w", newline="", encoding="utf-8-sig") as file:
        writer = csv.DictWriter(file, fieldnames=FIELDS)
        writer.writeheader()
        writer.writerows(rows)

    with (data_dir / "customers.csv").open("w", newline="", encoding="utf-8") as file:
        writer = csv.writer(file)
        writer.writerow(["customer_id", "customer_name", "plan"])
        for customer_number in range(1, 61):
            writer.writerow(
                [
                    f"C-{customer_number:03d}",
                    f"Customer {customer_number}",
                    rng.choice(["basic", "pro", "enterprise"]),
                ]
            )

    articles = [
        {
            "slug": slug,
            "owner": owner,
            "views": rng.randint(50, 5000),
            "published": True,
            "reviewed_by": None,
        }
        for slug, (owner, _, _) in ARTICLES.items()
    ]
    (data_dir / "articles.json").write_text(
        json.dumps(articles, indent=2), encoding="utf-8"
    )

    events = [json.dumps({"event": "login", "user": f"u{index}"}) for index in range(5)]
    events.insert(3, '{"event": "logout", "user": ')
    (data_dir / "events.jsonl").write_text("\n".join(events) + "\n", encoding="utf-8")

    (data_dir / "legacy_titles.txt").write_bytes(
        "Caf\u00e9 wifi down\n".encode("latin-1") + b"Printer jam\n"
    )
    (data_dir / "sources.yaml").write_text(
        "markdown:\n  path: kb\ncsv:\n  path: tickets.csv\n  encoding: utf-8-sig\n"
        "api:\n  page_size: 20\nregion: NO   # PyYAML reads this as False\n",
        encoding="utf-8",
    )

    with (data_dir / "tickets_export.csv").open("w", encoding="utf-8") as file:
        for index in range(200_000):
            file.write(f"{index},Ticket {index},medium,network\n")

    return sorted(path for path in data_dir.rglob("*") if path.is_file())


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Generate the Day 3 sample data files."
    )
    parser.add_argument(
        "--output",
        type=Path,
        default=Path(__file__).resolve().parents[2] / "data",
        help="destination folder (default: data/ in the project root)",
    )
    parser.add_argument(
        "--seed", type=int, default=7, help="random seed for repeatable sample values"
    )
    args = parser.parse_args()

    generated = generate_data(args.output, args.seed)
    print(f"Generated {len(generated)} files in {args.output.resolve()}:")
    for path in generated:
        print(f"  {path.relative_to(args.output).as_posix()}")


if __name__ == "__main__":
    main()