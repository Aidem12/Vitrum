import asyncio
import importlib
import json
import os
import sys
import tempfile
import types
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from backend import settings  # noqa: E402


class SettingsTest(unittest.TestCase):
    def test_defaults_for_anything_broken(self):
        self.assertEqual(settings.clean(None), settings.default())
        self.assertEqual(settings.clean({"safe_mode": "yes", "top": {"clock": 1}}), settings.default())

    def test_keeps_known_values_only(self):
        value = settings.clean({"safe_mode": False, "extra": True, "top": {"avatar": True, "other": False}})
        self.assertFalse(value["safe_mode"])
        self.assertTrue(value["top"]["avatar"])
        self.assertNotIn("extra", value)
        self.assertNotIn("other", value["top"])

    def test_menus_switch_is_kept(self):
        self.assertTrue(settings.default()["menus"])
        self.assertFalse(settings.clean({"menus": False})["menus"])
        self.assertTrue(settings.clean({"menus": "no"})["menus"])
        self.assertTrue(settings.default()["pages"])
        self.assertFalse(settings.clean({"pages": False})["pages"])

    def test_notifications_and_pages_switches(self):
        value = settings.clean({"toasts": False, "transitions": 0})
        self.assertFalse(value["toasts"])
        self.assertTrue(value["transitions"])

    def test_hidden_entries_are_cleaned(self):
        self.assertEqual(settings.default()["hide_main"], [])
        value = settings.clean({"hide_main": ["media", "media", "Bad Key", 3, "power"], "hide_quick": "5"})
        self.assertEqual(value["hide_main"], ["media", "power"])
        self.assertEqual(value["hide_quick"], [])
        merged = settings.merge(value, {"hide_quick": ["5", "7"]})
        self.assertEqual(merged["hide_quick"], ["5", "7"])
        self.assertEqual(merged["hide_main"], ["media", "power"])

    def test_quick_plugins_keep_names(self):
        value = settings.clean({"quick_plugins": ["MAKO - Frame Generation", "", "bad\nname", "MAKO - Frame Generation", 5]})
        self.assertEqual(value["quick_plugins"], ["MAKO - Frame Generation"])

    def test_quick_start_is_off_by_default(self):
        self.assertFalse(settings.clean({})["quick_start"])
        self.assertTrue(settings.clean({"quick_start": True})["quick_start"])
        self.assertFalse(settings.clean({"quick_start": "yes"})["quick_start"])

    def test_glass_settings_is_off_by_default(self):
        self.assertFalse(settings.clean({})["glass_settings"])
        self.assertTrue(settings.clean({"glass_settings": True})["glass_settings"])
        self.assertFalse(settings.clean({"glass_settings": "yes"})["glass_settings"])

    def test_battery_inside_is_off_by_default(self):
        self.assertFalse(settings.clean({})["battery_inside"])
        self.assertTrue(settings.clean({"battery_inside": True})["battery_inside"])
        self.assertFalse(settings.clean({"battery_inside": 1})["battery_inside"])

    def test_quiet_friends_is_on_by_default(self):
        self.assertTrue(settings.clean({})["quiet_friends"])
        self.assertFalse(settings.clean({"quiet_friends": False})["quiet_friends"])
        self.assertTrue(settings.clean({"quiet_friends": 0})["quiet_friends"])

    def test_orders_keep_entries_and_plugins(self):
        value = settings.clean({"order_quick": ["5", "3", "p:Waves", "p:", "BAD KEY", "3"], "order_main": "home"})
        self.assertEqual(value["order_quick"], ["5", "3", "p:Waves"])
        self.assertEqual(value["order_main"], [])

    def test_main_plugins_keep_names(self):
        value = settings.clean({"main_plugins": ["Waves", "Waves", "", 3]})
        self.assertEqual(value["main_plugins"], ["Waves"])
        self.assertEqual(settings.clean({})["main_plugins"], [])

    def test_merge_changes_one_item(self):
        value = settings.merge(settings.default(), {"top": {"wifi": False}})
        self.assertFalse(value["top"]["wifi"])
        self.assertTrue(value["top"]["clock"])

    def test_save_and_load(self):
        with tempfile.TemporaryDirectory() as folder:
            path = os.path.join(folder, "settings.json")
            self.assertEqual(settings.load(path), settings.default())
            settings.save(path, {"auto_contrast": False})
            self.assertFalse(settings.load(path)["auto_contrast"])
            Path(path).write_text("{broken")
            self.assertEqual(settings.load(path), settings.default())
            self.assertEqual(os.listdir(folder), ["settings.json"])


class PluginTest(unittest.TestCase):
    def test_set_settings_saves(self):
        decky = types.ModuleType("decky")
        decky.logger = types.SimpleNamespace(info=lambda *args: None)
        sys.modules["decky"] = decky
        main = importlib.import_module("main")
        with tempfile.TemporaryDirectory() as folder:
            plugin = main.Plugin()
            plugin._setup(folder)
            answer = asyncio.run(plugin.set_settings({"top": {"avatar": True}, "unknown": 1}))
            self.assertTrue(answer["top"]["avatar"])
            saved = json.loads(Path(folder, "settings.json").read_text())
            self.assertTrue(saved["top"]["avatar"])
            self.assertNotIn("unknown", saved)


if __name__ == "__main__":
    unittest.main()
