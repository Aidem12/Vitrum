"""Vitrum settings, kept between sessions. Anything unknown or of the wrong type falls back to the default,
so a damaged or older file never breaks the interface."""
import json
import os
import re
import tempfile

# The pieces of the top bar that can be shown or hidden.
TOP_ITEMS = ("clock", "date", "battery", "wifi", "waves", "game", "avatar")

# Hidden menu entries are kept by Steam's own names for them (home, library… and tab numbers).
ENTRY = re.compile(r"^[a-z0-9_]{1,24}$")
MAX_ENTRIES = 32
LISTS = ("hide_main", "hide_quick")
# Plugins shown as Quick Access tabs and as STEAM menu entries, by their name as Decky lists them.
PLUGIN = re.compile(r"^[^\x00-\x1f]{1,64}$")
# The order of a side menu: Steam's entry names and "p:<plugin name>".
ORDER_ITEM = re.compile(r"^(p:[^\x00-\x1f]{1,64}|[a-z0-9_]{1,24})$")
ORDERS = ("order_main", "order_quick")


def default():
    return {
        "enabled": True,
        "safe_mode": True,
        "auto_contrast": True,
        "battery_percent": True,
        "battery_inside": False,
        "glass_settings": False,
        "toasts": True,
        "transitions": True,
        "menus": True,
        "pages": True,
        "quick_start": False,
        "quiet_friends": True,
        "hide_main": [],
        "hide_quick": [],
        "quick_plugins": [],
        "main_plugins": [],
        "order_main": [],
        "order_quick": [],
        "top": {"clock": True, "date": True, "battery": True, "wifi": True, "waves": True, "game": True, "avatar": False},
    }


def _flag(value, fallback):
    return value if isinstance(value, bool) else fallback


def _entries(value, pattern=ENTRY):
    if not isinstance(value, list):
        return []
    kept = []
    for item in value:
        if isinstance(item, str) and pattern.match(item) and item not in kept:
            kept.append(item)
    return kept[:MAX_ENTRIES]


def clean(data):
    settings = default()
    if not isinstance(data, dict):
        return settings
    for key in ("enabled", "safe_mode", "auto_contrast", "battery_percent", "battery_inside", "glass_settings", "toasts",
                "transitions", "menus", "pages", "quick_start", "quiet_friends"):
        settings[key] = _flag(data.get(key), settings[key])
    for key in LISTS:
        settings[key] = _entries(data.get(key))
    for key in ("quick_plugins", "main_plugins"):
        settings[key] = _entries(data.get(key), PLUGIN)
    for key in ORDERS:
        settings[key] = _entries(data.get(key), ORDER_ITEM)
    top = data.get("top")
    if isinstance(top, dict):
        for key in TOP_ITEMS:
            settings["top"][key] = _flag(top.get(key), settings["top"][key])
    return settings


def merge(current, changes):
    """The settings with `changes` applied on top (only known keys count)."""
    if not isinstance(changes, dict):
        return clean(current)
    merged = clean(current)
    for key, value in changes.items():
        if key == "top" and isinstance(value, dict):
            merged["top"] = {**merged["top"], **value}
        elif key in merged and key != "top":
            merged[key] = value
    return clean(merged)


def load(path):
    try:
        with open(path, encoding="utf-8") as file:
            return clean(json.load(file))
    except (OSError, ValueError):
        return default()


def save(path, data):
    """Written to a temporary file and then moved, so a crash never leaves half a file."""
    folder = os.path.dirname(path) or "."
    os.makedirs(folder, exist_ok=True)
    handle, temporary = tempfile.mkstemp(dir=folder, suffix=".tmp")
    try:
        with os.fdopen(handle, "w", encoding="utf-8") as file:
            json.dump(clean(data), file, indent=2)
        os.replace(temporary, path)
    finally:
        if os.path.exists(temporary):
            os.unlink(temporary)
