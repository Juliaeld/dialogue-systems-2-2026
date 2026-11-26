from pathlib import Path
import json
import re
from pypdf import PdfReader

PDF_PATH = Path("catan_rulebook.pdf")
OUTPUT_PATH = Path("catan_chunks.json")

SECTIONS = [
    {
        "source_type": "game_rules",
        "section": "Starting Set-up for Beginners",
        "page": 2,
        "start": "Starting Set-up for Beginners",
        "end": None,
    },

    {
        "source_type": "game_rules",
        "section": "Starting Set-up for Experienced Players",
        "page": 3,
        "start": "Starting Set-up for Experienced Players",
        "end": "Setting Up the Game",
    },

    {
        "source_type": "game_rules",
        "section": "Setting Up the Game",
        "page": 3,
        "start": "Setting Up the Game",
        "end": None,
    },

    {
        "source_type": "game_rules",
        "section": "Turn Overview",
        "page": 4,
        "start": "Turn Overview",
        "end": "The Turn in Detail",
    },

    {
        "source_type": "game_rules",
        "section": "Resource Production",
        "page": 4,
        "start": "1. Resource Production",
        "end": "2. Trade",
    },

    {
        "source_type": "game_rules",
        "section": "Trade",
        "page": 4,
        "start": "2. Trade",
        "end": "3. Build",
    },

    {
        "source_type": "game_rules",
        "section": "Build - Roads",
        "page": 4,
        "start": "3. Build",
        "end": None,
    },

    {
        "source_type": "game_rules",
        "section": "Build - Settlements",
        "page": 5,
        "start": "b) Settlement",
        "end": "c) City",
    },

    {
        "source_type": "game_rules",
        "section": "Build - Cities",
        "page": 5,
        "start": "c) City",
        "end": "d) Buying a Development Card",
    },

    {
        "source_type": "game_rules",
        "section": "Buying Development Cards",
        "page": 5,
        "start": "d) Buying a Development Card",
        "end": "4. Special Cases",
    },

    {
        "source_type": "game_rules",
        "section": "Rolling a 7 and Activating the Robber",
        "page": 5,
        "start": "a) Rolling a",
        "end": "b) Playing Development Cards",
    },

    {
        "source_type": "game_rules",
        "section": "Playing Development Cards",
        "page": 5,
        "start": "b) Playing Development Cards",
        "end": "Ending the Game",
    },

    {
        "source_type": "game_rules",
        "section": "Ending the Game",
        "page": 5,
        "start": "Ending the Game",
        "end": None,
    },


    {
        "source_type": "almanac",
        "section": "Build",
        "page": 6,
        "start": "Build (Building)",
        "end": "Building Costs Cards",
    },

    {
        "source_type": "almanac",
        "section": "Building Costs Cards",
        "page": 6,
        "start": "Building Costs Cards",
        "end": "Cities",
    },

    {
        "source_type": "almanac",
        "section": "Cities",
        "page": 6,
        "start": "Cities",
        "end": "Coast",
    },

    {
        "source_type": "almanac",
        "section": "Coast",
        "page": 6,
        "start": "Coast",
        "end": "Combined Trade /Build Phase",
    },

    {
        "source_type": "almanac",
        "section": "Combined Trade Build Phase",
        "page": 6,
        "start": "Combined Trade /Build Phase",
        "end": None,
    },

    {
        "source_type": "almanac",
        "section": "Desert",
        "page": 7,
        "start": "Desert",
        "end": "Development Cards",
    },

    {
        "source_type": "almanac",
        "section": "Development Cards",
        "page": 7,
        "start": "Development Cards",
        "end": "Distance Rule",
    },

    {
        "source_type": "almanac",
        "section": "Distance Rule",
        "page": 7,
        "start": "Distance Rule",
        "end": "Domestic Trade",
    },

    {
        "source_type": "almanac",
        "section": "Domestic Trade",
        "page": 7,
        "start": "Domestic Trade",
        "end": "Ending the Game",
    },

    {
        "source_type": "almanac",
        "section": "Ending the Game",
        "page": 7,
        "start": "Ending the Game",
        "end": None,
    },

    {
        "source_type": "almanac",
        "section": "Game Play",
        "page": 8,
        "start": "Game Play",
        "end": "Harbors",
    },

    {
        "source_type": "almanac",
        "section": "Harbors",
        "page": 8,
        "start": "Harbors",
        "end": "Intersections",
    },

    {
        "source_type": "almanac",
        "section": "Intersections",
        "page": 8,
        "start": "Intersections",
        "end": "Knight Cards",
    },

    {
        "source_type": "almanac",
        "section": "Knight Cards",
        "page": 8,
        "start": "Knight Cards",
        "end": "Largest Army",
    },

    {
        "source_type": "almanac",
        "section": "Largest Army",
        "page": 8,
        "start": "Largest Army",
        "end": None,
    },

    {
        "source_type": "almanac",
        "section": "Longest Road",
        "page": 9,
        "start": "Longest Road",
        "end": "Maritime Trade",
    },

    {
        "source_type": "almanac",
        "section": "Maritime Trade",
        "page": 9,
        "start": "Maritime Trade",
        "end": None,
    },

    {
        "source_type": "almanac",
        "section": "Number Tokens",
        "page": 10,
        "start": "Number Tokens",
        "end": "Paths",
    },

    {
        "source_type": "almanac",
        "section": "Paths",
        "page": 10,
        "start": "Paths",
        "end": "Progress Cards",
    },

    {
        "source_type": "almanac",
        "section": "Progress Cards",
        "page": 10,
        "start": "Progress Cards",
        "end": "Resource Cards",
    },

    {
        "source_type": "almanac",
        "section": "Resource Cards",
        "page": 10,
        "start": "Resource Cards",
        "end": "Resource Production",
    },

    {
        "source_type": "almanac",
        "section": "Resource Production",
        "page": 10,
        "start": "Resource Production",
        "end": None,
    },

    {
        "source_type": "almanac",
        "section": "Resource Trade",
        "page": 11,
        "start": "Resource Trade",
        "end": "Roads",
    },

    {
        "source_type": "almanac",
        "section": "Roads",
        "page": 11,
        "start": "Roads",
        "end": "Robber",
    },

    {
        "source_type": "almanac",
        "section": "Robber",
        "page": 11,
        "start": "Robber",
        "end": 'Rolling a "7" and Activating the Robber',
    },

    {
        "source_type": "almanac",
        "section": "Rolling a 7 and Activating the Robber",
        "page": 11,
        "start": 'Rolling a "7" and Activating the Robber',
        "end": "Settlements",
    },

    {
        "source_type": "almanac",
        "section": "Settlements",
        "page": 11,
        "start": "Settlements",
        "end": None,
    },

    {
        "source_type": "almanac",
        "section": "Set-Up Phase",
        "page": 12,
        "start": "Set-Up Phase",
        "end": "Set-Up, Variable",
    },

    {
        "source_type": "almanac",
        "section": "Set-Up Variable",
        "page": 12,
        "start": "Set-Up, Variable",
        "end": None,
    },

    {
        "source_type": "almanac",
        "section": "Tactics",
        "page": 13,
        "start": "Tactics",
        "end": None,
    },

    {
        "source_type": "almanac",
        "section": "Trade",
        "page": 14,
        "start": "Trade",
        "end": "Victory Point Cards",
    },

    {
        "source_type": "almanac",
        "section": "Victory Point Cards",
        "page": 14,
        "start": "Victory Point Cards",
        "end": "Victory Points",
    },

    {
        "source_type": "almanac",
        "section": "Victory Points",
        "page": 14,
        "start": "Victory Points",
        "end": None,
    },
]

# Text cleaning
def clean_text(text: str) -> str:

    # Normalize curly quotes
    text = (
        text.replace("“", '"')
            .replace("”", '"')
            .replace("’", "'")
    )

    # Remove copyright noise
    text = re.sub(
        r"©\s*2015\s*Catan\s*GmbH",
        " ",
        text,
        flags=re.IGNORECASE
    )

    # Remove illustration labels
    text = re.sub(
        r"Illustration\s+[A-Z]",
        " ",
        text,
        flags=re.IGNORECASE
    )

    # Remove random isolated Y cross-reference marker
    text = re.sub(r"\s+Y\b", "", text)

    # Fix broken words across lines
    text = re.sub(
        r"(\w)-\s*\n\s*(\w)",
        r"\1\2",
        text
    )

    # Replace line breaks with spaces
    text = text.replace("\n", " ")

    # Collapse whitespace
    text = re.sub(
        r"\s+",
        " ",
        text
    )

    return text.strip()


def normalize(text: str) -> str:
    """
    Used only for heading matching.
    Removes spacing and punctuation so things such as:

    'R esource T rade'
    'Resource Trade'
    'Set-Up P hase'

    can still match.
    """

    text = text.lower()

    text = (
        text.replace("“", '"')
            .replace("”", '"')
            .replace("’", "'")
    )

    return re.sub(
        r"[^a-z0-9]+",
        "",
        text
    )

# Page extraction

def extract_pages(pdf_path: Path):

    reader = PdfReader(pdf_path)

    pages = {}

    for page_number, page in enumerate(
        reader.pages,
        start=1
    ):

        text = page.extract_text() or ""

        pages[page_number] = text

    return pages


# Fuzzy heading matching

def find_heading(text: str, heading: str):

    """
    Find a heading even when pypdf inserts weird spaces.

    We do this by scanning the original string and comparing
    normalized substrings.
    """

    target = normalize(heading)

    if not target:
        return None

    # First try direct text search
    direct = text.lower().find(
        heading.lower()
    )

    if direct != -1:
        return direct, direct + len(heading)

    # Otherwise scan windows of text
    max_window = len(heading) * 3 + 30

    for start in range(len(text)):

        for end in range(
            start + len(heading),
            min(len(text), start + max_window)
        ):

            candidate = text[start:end]

            normalized_candidate = normalize(
                candidate
            )

            if normalized_candidate == target:
                return start, end

            # Once it becomes much longer than the target,
            # stop expanding this window
            if len(normalized_candidate) > len(target) + 3:
                break

    return None


# Section extraction

def extract_section(
    raw_page_text: str,
    start_heading: str,
    end_heading: str | None
):

    start_match = find_heading(
        raw_page_text,
        start_heading
    )

    if start_match is None:
        return None

    start_pos = start_match[1]

    if end_heading:

        remainder = raw_page_text[
            start_pos:
        ]

        end_match = find_heading(
            remainder,
            end_heading
        )

        if end_match:

            end_pos = (
                start_pos
                + end_match[0]
            )

        else:
            end_pos = len(
                raw_page_text
            )

    else:
        end_pos = len(
            raw_page_text
        )

    section_text = raw_page_text[
        start_pos:end_pos
    ]

    return clean_text(
        section_text
    )


# Chunk creation

def slugify(text: str) -> str:

    text = text.lower()

    text = re.sub(
        r"[^a-z0-9]+",
        "_",
        text
    )

    return text.strip("_")


def build_chunks(pages):

    chunks = []

    counts = {}

    for spec in SECTIONS:

        raw_text = pages[
            spec["page"]
        ]

        extracted = extract_section(
            raw_page_text=raw_text,
            start_heading=spec["start"],
            end_heading=spec["end"]
        )

        if extracted is None:

            print(
                f"WARNING: could not find "
                f"{spec['source_type']} / "
                f"{spec['section']} "
                f"on page {spec['page']}"
            )

            continue

        word_count = len(
            extracted.split()
        )

        if word_count < 10:

            print(
                f"WARNING: very short chunk "
                f"{spec['section']} "
                f"({word_count} words)"
            )

            continue

        base_id = (
            f"{spec['source_type']}_"
            f"{slugify(spec['section'])}"
        )

        counts.setdefault(
            base_id,
            0
        )

        counts[base_id] += 1

        chunk_id = (
            f"{base_id}_"
            f"{counts[base_id]:02d}"
        )

        chunks.append({
            "chunk_id": chunk_id,
            "source_type": spec["source_type"],
            "section": spec["section"],
            "pages": [spec["page"]],
            "text": extracted
        })

    return chunks

# Save

def save_chunks(chunks):

    with open(
        OUTPUT_PATH,
        "w",
        encoding="utf-8"
    ) as file:

        json.dump(
            chunks,
            file,
            ensure_ascii=False,
            indent=2
        )

# Summary

def print_summary(chunks):

    print()
    print("=" * 80)
    print("CATAN CHUNKS")
    print("=" * 80)

    for chunk in chunks:

        print(
            f"{chunk['chunk_id']:<55}"
            f"{len(chunk['text'].split()):>5} words"
        )

    print()
    print(
        f"Total chunks: "
        f"{len(chunks)}"
    )



def main():

    print(
        f"Reading {PDF_PATH}"
    )

    pages = extract_pages(
        PDF_PATH
    )

    print(
        f"Extracted {len(pages)} pages."
    )

    chunks = build_chunks(
        pages
    )

    save_chunks(
        chunks
    )

    print_summary(
        chunks
    )

    print()
    print(
        f"Saved to {OUTPUT_PATH}"
    )


if __name__ == "__main__":
    main()