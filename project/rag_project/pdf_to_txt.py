from pathlib import Path
import re
from pypdf import PdfReader


PDF_PATH = Path("catan_rulebook.pdf")
OUTPUT_DIR = Path("data/catan")


def clean_text(text: str) -> str:
    """
    Basic cleanup for the CATAN PDF extraction.
    Keeps the PDF's line structure, but without extra blank lines.
    """

    # Normalize quote characters
    text = (
        text.replace("“", '"')
            .replace("”", '"')
            .replace("’", "'")
    )

    # Fix hyphenated words split across lines
    text = re.sub(
        r"(\w)-\s*\n\s*(\w)",
        r"\1\2",
        text
    )

    # Remove copyright text
    text = re.sub(
        r"©\s*2015\s*Catan\s*GmbH",
        "",
        text,
        flags=re.IGNORECASE
    )

    # Remove simple page-number lines
    text = re.sub(
        r"^\s*\d{1,2}\s*$",
        "",
        text,
        flags=re.MULTILINE
    )

    lines = []

    for line in text.splitlines():
        line = re.sub(r"[ \t]+", " ", line).strip()

        if line:
            lines.append(line)

    return "\n".join(lines)


def save_page(
    page_number: int,
    text: str,
    prefix: str
):
    filename = (
        OUTPUT_DIR /
        f"{prefix}_{page_number}.txt"
    )

    filename.write_text(
        text,
        encoding="utf-8"
    )

    print(
        f"Saved {filename}"
    )


def main():
    OUTPUT_DIR.mkdir(
        parents=True,
        exist_ok=True
    )

    reader = PdfReader(
        PDF_PATH
    )

    # Pages 2-5 = Game Rules
    # Pages 6-14 = Almanac
    for page_number in range(2, 15):

        page = reader.pages[
            page_number - 1
        ]

        raw_text = (
            page.extract_text() or ""
        )

        cleaned = clean_text(
            raw_text
        )

        if page_number <= 5:
            prefix = "game_rules"
        else:
            prefix = "almanac"

        save_page(
            page_number,
            cleaned,
            prefix
        )

    print()
    print("Done!")
    print(
        f"Files saved in: {OUTPUT_DIR}"
    )


if __name__ == "__main__":
    main()