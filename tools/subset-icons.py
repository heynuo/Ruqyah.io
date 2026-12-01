#!/usr/bin/env python3
"""Rebuild the subset Material Symbols font from the icons the site uses.

The full Material Symbols Outlined font is ~516 KiB. Most pages use only a
small fraction of its glyphs, so this script scans the HTML/JS/CSS sources,
keeps just those icons, and writes `material-symbols-outlined-subset.woff2`.

Requirements:
    python -m pip install fonttools brotli
"""
from __future__ import annotations

import os
import re
import tempfile
from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SOURCE_FONT = os.path.join(ROOT, "assets", "fonts", "material-symbols-outlined.woff2")
OUTPUT_FONT = os.path.join(ROOT, "assets", "fonts", "material-symbols-outlined-subset.woff2")

SKIP_DIRECTORIES = {".git", "node_modules", ".vscode", "assets"}
SOURCE_EXTENSIONS = {".html", ".js", ".mjs", ".css"}
DIGITS = {
    "zero": "0", "one": "1", "two": "2", "three": "3", "four": "4",
    "five": "5", "six": "6", "seven": "7", "eight": "8", "nine": "9",
}
ICONISH_LINE = re.compile(
    r"icon|material-symbols|volume|play|pause|bookmark|star|check|expand|menu|"
    r"close|download|visibility|record|picture|search|rss|history|add|remove|copy|toast",
    re.IGNORECASE,
)
QUOTED_NAME = re.compile(r"['\"`]([a-z][a-z0-9_]{1,40})['\"`]")
ICON_MAP = re.compile(r"(?:icon|Icon)\s*[:=]\s*['\"`]([a-z][a-z0-9_]{1,40})['\"`]")
ICON_SPAN = re.compile(r"material-symbols-(?:outlined|rounded)[^>]*>\s*([a-z][a-z0-9_]{1,40})\s*<")


def component_character(glyph_name: str) -> str:
    if glyph_name == "underscore":
        return "_"
    if glyph_name.startswith("digit_"):
        return DIGITS.get(glyph_name[6:], "_")
    return DIGITS.get(glyph_name, glyph_name)


def load_ligatures() -> dict[str, str]:
    font = TTFont(SOURCE_FONT)
    ligatures: dict[str, str] = {}

    def visit(subtable) -> None:
        if getattr(subtable, "ligatures", None):
            for first, entries in subtable.ligatures.items():
                for entry in entries:
                    name = "".join(
                        component_character(part) for part in [first, *entry.Component]
                    )
                    ligatures.setdefault(name, entry.LigGlyph)
        if getattr(subtable, "ExtSubTable", None):
            visit(subtable.ExtSubTable)

    for lookup in font["GSUB"].table.LookupList.Lookup:
        for subtable in lookup.SubTable:
            visit(subtable)
    return ligatures


def iter_source_text():
    for root, directories, files in os.walk(ROOT):
        directories[:] = [
            name for name in directories
            if name not in SKIP_DIRECTORIES
        ]
        for name in files:
            if name.endswith(".min.js") or name.endswith(".min.css"):
                continue
            if os.path.splitext(name)[1].lower() not in SOURCE_EXTENSIONS:
                continue
            path = os.path.join(root, name)
            try:
                with open(path, "r", encoding="utf-8", errors="ignore") as handle:
                    yield path, handle.read()
            except OSError:
                continue


def used_icons(available: set[str]) -> list[str]:
    used: set[str] = set()

    def add(name: str) -> None:
        if name in available:
            used.add(name)

    for _, text in iter_source_text():
        for match in ICON_SPAN.finditer(text):
            add(match.group(1))
        for line in text.splitlines():
            if ICONISH_LINE.search(line):
                for match in QUOTED_NAME.finditer(line):
                    add(match.group(1))
        for match in ICON_MAP.finditer(text):
            add(match.group(1))
    return sorted(used)


def main() -> None:
    if not os.path.exists(SOURCE_FONT):
        raise SystemExit(f"Missing source font: {SOURCE_FONT}")

    ligatures = load_ligatures()
    icons = used_icons(set(ligatures))
    if not icons:
        raise SystemExit("No icon names were found in the site sources.")

    glyphs = set()
    for icon in icons:
        glyphs.add(ligatures[icon])
    # Map each typed character back to the glyph name used by the ligature
    # components instead of guessing from the character itself.
    font = TTFont(SOURCE_FONT)
    character_glyphs: dict[str, str] = {}

    def visit(subtable) -> None:
        if getattr(subtable, "ligatures", None):
            for first, entries in subtable.ligatures.items():
                for entry in entries:
                    for part in [first, *entry.Component]:
                        character_glyphs.setdefault(component_character(part), part)
        if getattr(subtable, "ExtSubTable", None):
            visit(subtable.ExtSubTable)

    for lookup in font["GSUB"].table.LookupList.Lookup:
        for subtable in lookup.SubTable:
            visit(subtable)

    for icon in icons:
        for character in icon:
            glyph = character_glyphs.get(character)
            if glyph:
                glyphs.add(glyph)
    glyphs.add(".notdef")

    with tempfile.NamedTemporaryFile("w", encoding="utf-8", suffix=".txt", delete=False) as handle:
        handle.write("\n".join(sorted(glyphs)))
        glyph_list_path = handle.name

    try:
        subset.main([
            SOURCE_FONT,
            f"--output-file={OUTPUT_FONT}",
            f"--glyphs-file={glyph_list_path}",
            "--layout-features=rlig,rclt",
            "--no-layout-closure",
            "--flavor=woff2",
            "--no-hinting",
            "--desubroutinize",
            "--name-IDs=*",
            "--name-languages=*",
            "--drop-tables+=DSIG",
        ])
    finally:
        os.unlink(glyph_list_path)

    print(f"Subset {len(icons)} icons into {os.path.relpath(OUTPUT_FONT, ROOT)}")
    print(f"  {os.path.getsize(SOURCE_FONT) / 1024:.1f} KiB -> {os.path.getsize(OUTPUT_FONT) / 1024:.1f} KiB")


if __name__ == "__main__":
    main()
