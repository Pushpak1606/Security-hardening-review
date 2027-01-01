"""Centralized backend localization (English, Hindi, Gujarati)."""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any

from fastapi import Request

SUPPORTED_LOCALES = ("en", "hi", "gu")
DEFAULT_LOCALE = "en"
_LOCALES_DIR = Path(__file__).resolve().parent.parent / "locales"


@lru_cache
def _load_catalogs() -> dict[str, dict[str, str]]:
    catalogs: dict[str, dict[str, str]] = {}
    for code in SUPPORTED_LOCALES:
        path = _LOCALES_DIR / f"{code}.json"
        if path.exists():
            catalogs[code] = json.loads(path.read_text(encoding="utf-8"))
        else:
            catalogs[code] = {}
    return catalogs


def normalize_locale(raw: str | None) -> str:
    """Resolve an Accept-Language or query locale to a supported language code."""
    if not raw:
        return DEFAULT_LOCALE
    # Parse values like "hi-IN,hi;q=0.9,en-US;q=0.8"
    for part in raw.split(","):
        token = part.split(";")[0].strip().lower()
        primary = token.split("-")[0]
        if primary in SUPPORTED_LOCALES:
            return primary
    return DEFAULT_LOCALE


def resolve_request_locale(request: Request | None) -> str:
    """Determine locale for a request from ?lang= query or Accept-Language header."""
    if request is None:
        return DEFAULT_LOCALE
    query_lang = request.query_params.get("lang")
    if query_lang:
        return normalize_locale(query_lang)
    header_lang = request.headers.get("accept-language")
    return normalize_locale(header_lang)


def translate(key: str, locale: str = DEFAULT_LOCALE, **params: Any) -> str:
    """Translate a catalog key with English fallback and safe formatting."""
    catalogs = _load_catalogs()
    lang = locale if locale in SUPPORTED_LOCALES else DEFAULT_LOCALE
    template = catalogs.get(lang, {}).get(key) or catalogs.get(DEFAULT_LOCALE, {}).get(key) or key
    if params:
        try:
            return template.format(**params)
        except (KeyError, ValueError):
            return template
    return template


def get_catalog(locale: str) -> dict[str, str]:
    """Return full translation catalog for a language with English fallback merged."""
    catalogs = _load_catalogs()
    base = dict(catalogs.get(DEFAULT_LOCALE, {}))
    lang = locale if locale in SUPPORTED_LOCALES else DEFAULT_LOCALE
    if lang != DEFAULT_LOCALE:
        base.update(catalogs.get(lang, {}))
    return base
