#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Mozzo Navigator — Lightweight Python + GTK3 + WebKit2GTK Linux Browser."""

import ctypes
import gc
import os
import sys
from pathlib import Path

try:
    import gi

    gi.require_version("Gtk", "3.0")
    gi.require_version("Gdk", "3.0")
    for _wk_ver in ("4.5", "4.4", "4.3", "4.2", "4.1", "4.0"):
        try:
            gi.require_version("WebKit2", _wk_ver)
            break
        except ValueError:
            continue
    else:
        gi.require_version("WebKit2", "4.1")
    from gi.repository import Gdk, GdkPixbuf, Gio, GLib, Gtk, WebKit2
except (ImportError, ValueError) as exc:
    sys.stderr.write(
        "Missing GTK3 / WebKit2GTK system dependencies.\n"
        f"Detail: {exc}\n\n"
        "Install once via your Linux package manager:\n"
        "  Debian/Ubuntu/antiX/MX: sudo apt install python3-gi gir1.2-gtk-3.0 gir1.2-webkit2-4.1\n"
        "  Fedora:                 sudo dnf install python3-gobject gtk3 webkit2gtk4.1\n"
        "  Arch/Manjaro:           sudo pacman -S python-gobject gtk3 webkit2gtk-4.1\n"
        "  Alpine:                 doas apk add py3-gobject3 gtk+3.0 webkit2gtk-4.1\n"
    )
    sys.exit(1)


def _verify_webkit_runtime() -> None:
    """Eagerly touch core WebKit2 GTypes and diagnose broken shared-library links (e.g. Arch partial upgrades)."""
    try:
        for cls_name in ("WebContext", "WebView", "Settings", "UserContentManager"):
            getattr(WebKit2, cls_name)
        ctx = WebKit2.WebContext.get_default()
        if ctx is None:
            raise RuntimeError("WebKit2.WebContext.get_default() returned None")
    except Exception as exc:
        dl_detail = ""
        for so_name in ("libwebkit2gtk-4.1.so.0", "libwebkit2gtk-4.0.so.0"):
            try:
                ctypes.CDLL(so_name)
                break
            except OSError as so_exc:
                dl_detail = f"{so_name}: {so_exc}"
        sys.stderr.write(
            "Failed to initialize native WebKit2GTK shared library.\n"
            f"Detail: {exc}\n"
            + (f"Shared library check: {dl_detail}\n" if dl_detail else "")
            + "\nOn Arch Linux, ensure a full system sync & WebKit2GTK runtime match:\n"
            "  sudo pacman -Syu python-gobject gtk3 webkit2gtk-4.1\n"
        )
        sys.exit(1)


APP_DIR = Path(__file__).resolve().parent
DATA_DIR = Path.home() / ".local" / "share" / "mozzo-navigator"
CSS_FILE = APP_DIR / "navigator_90s.css"
FILTERS_FILE = APP_DIR / "filters.json"
ICON_FILE = APP_DIR / "mozzo-icon.svg"

UA_SAFARI_LINUX = (
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/605.1.15 "
    "(KHTML, like Gecko) Version/18.0 Safari/605.1.15"
)
UA_FIREFOX_LINUX = (
    "Mozilla/5.0 (X11; Linux x86_64; rv:128.0) Gecko/20100101 Firefox/128.0"
)

BOOKMARKS = [
    ("Gemini AI", "https://gemini.google.com/app"),
    ("ChatGPT", "https://chatgpt.com/"),
    ("Claude AI", "https://claude.ai/new"),
    ("DuckDuckGo Lite", "https://lite.duckduckgo.com/lite/"),
    ("RAM & Traffic", "about:memory"),
    ("About Mozzo", "about:mozzo"),
]


class MozzoNavigatorWindow(Gtk.ApplicationWindow):
    def __init__(self, app: Gtk.Application):
        super().__init__(application=app, title="Mozzo Navigator")
        self.set_default_size(1080, 720)
        if ICON_FILE.exists():
            try:
                self.set_icon_from_file(str(ICON_FILE))
            except GLib.Error:
                pass

        # Runtime state: starts in Modern GTK3 by default
        self.retro_mode = False
        self.adblock_enabled = True
        self.images_enabled = True
        self.webgl_enabled = False
        self.firefox_ua_enabled = False
        self.is_loading = False
        self.current_uri = "about:mozzo"

        self.css_provider = Gtk.CssProvider()
        self.content_filter = None

        self._ensure_data_dir()
        self.web_context = self._build_web_context()
        self.user_content = WebKit2.UserContentManager()
        self.webview = self._build_webview()

        self._build_ui()
        self._compile_content_filter()
        self._load_about_mozzo()

        GLib.timeout_add_seconds(120, self._periodic_gc)

    def _ensure_data_dir(self) -> None:
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        try:
            os.chmod(DATA_DIR, 0o700)
        except OSError:
            pass

    def _build_web_context(self) -> WebKit2.WebContext:
        ctx = None
        try:
            data_mgr = WebKit2.WebsiteDataManager(
                base_data_directory=str(DATA_DIR / "data"),
                base_cache_directory=str(DATA_DIR / "cache"),
            )
            ctx = WebKit2.WebContext.new_with_website_data_manager(data_mgr)
        except (TypeError, ValueError, GLib.Error):
            ctx = WebKit2.WebContext.get_default()

        ctx.set_process_model(WebKit2.ProcessModel.SHARED_SECONDARY_PROCESS)
        ctx.set_cache_model(WebKit2.CacheModel.DOCUMENT_VIEWER)
        ctx.set_tls_errors_policy(WebKit2.TLSErrorsPolicy.FAIL)

        if hasattr(ctx, "set_sandbox_enabled"):
            try:
                ctx.set_sandbox_enabled(True)
            except Exception:
                pass

        if hasattr(WebKit2, "MemoryPressureSettings"):
            try:
                mps = WebKit2.MemoryPressureSettings.new()
                mps.set_memory_limit(384)
                mps.set_conservative_threshold(0.35)
                mps.set_strict_threshold(0.60)
                mps.set_kill_threshold(0.85)
                ctx.set_memory_pressure_settings(mps)
            except Exception:
                pass

        try:
            cookies = ctx.get_cookie_manager()
        except Exception:
            cookies = None
        if cookies is None and hasattr(ctx, "get_website_data_manager"):
            try:
                cookies = ctx.get_website_data_manager().get_cookie_manager()
            except Exception:
                cookies = None
        if cookies is not None:
            try:
                cookies.set_persistent_storage(
                    str(DATA_DIR / "cookies.sqlite"),
                    WebKit2.CookiePersistentStorage.SQLITE,
                )
                cookies.set_accept_policy(WebKit2.CookieAcceptPolicy.NO_THIRD_PARTY)
            except Exception:
                pass
        return ctx

    def _build_webview(self) -> WebKit2.WebView:
        try:
            wv = WebKit2.WebView(
                web_context=self.web_context,
                user_content_manager=self.user_content,
            )
        except TypeError:
            wv = WebKit2.WebView.new_with_context(self.web_context)

        s = wv.get_settings()
        s.set_user_agent(UA_SAFARI_LINUX)
        s.set_enable_javascript(True)
        s.set_enable_page_cache(False)
        s.set_enable_offline_web_application_cache(False)
        s.set_enable_webgl(self.webgl_enabled)
        s.set_enable_smooth_scrolling(False)
        s.set_auto_load_images(self.images_enabled)
        s.set_javascript_can_open_windows_automatically(False)
        s.set_enable_hyperlink_auditing(False)
        if hasattr(s, "set_enable_media_stream"):
            s.set_enable_media_stream(False)
        if hasattr(s, "set_enable_webrtc"):
            s.set_enable_webrtc(False)
        if hasattr(s, "set_enable_dns_prefetching"):
            s.set_enable_dns_prefetching(False)

        wv.connect("load-changed", self._on_load_changed)
        wv.connect("notify::uri", self._on_uri_changed)
        wv.connect("notify::title", self._on_title_changed)
        wv.connect("permission-request", self._on_permission_request)
        wv.connect("load-failed-with-tls-errors", self._on_tls_error)
        wv.connect("decide-policy", self._on_decide_policy)
        return wv

    def _compile_content_filter(self) -> None:
        if not FILTERS_FILE.exists():
            return
        try:
            store = WebKit2.UserContentFilterStore(str(DATA_DIR / "filters"))
            raw = GLib.Bytes.new(FILTERS_FILE.read_bytes())
            store.save(
                "mozzo-adblock",
                raw,
                None,
                self._on_filter_saved,
                None,
            )
        except Exception:
            pass

    def _on_filter_saved(self, store, result, _user_data) -> None:
        try:
            self.content_filter = store.save_finish(result)
            if self.adblock_enabled and self.content_filter is not None:
                self.user_content.add_filter(self.content_filter)
        except Exception:
            pass

    def _build_ui(self) -> None:
        root = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=0)
        self.add(root)

        # Menu Bar (File, Edit, View, Go, Communicator | Help)
        menu_row = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=0)
        menu_row.get_style_context().add_class("mozzo-menubar-row")
        left_menubar = self._build_menubar()
        right_menubar = self._build_help_menubar()
        menu_row.pack_start(left_menubar, True, True, 0)
        menu_row.pack_end(right_menubar, False, False, 0)
        root.pack_start(menu_row, False, False, 0)

        # Bar 1: Navigation Toolbar
        self.nav_bar = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=4)
        self.nav_bar.get_style_context().add_class("mozzo-bar")
        self.nav_bar.pack_start(self._make_v_grippy("nav", "Navigation Toolbar"), False, False, 0)

        nav_btns = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=2)
        self.btn_back = self._make_tool_btn("Back", "go-previous-symbolic", lambda *_: self.webview.go_back())
        self.btn_fwd = self._make_tool_btn("Forward", "go-next-symbolic", lambda *_: self.webview.go_forward())
        self.btn_reload = self._make_tool_btn("Reload", "view-refresh-symbolic", lambda *_: self.webview.reload())
        self.btn_home = self._make_tool_btn("Home", "go-home-symbolic", lambda *_: self.open_uri("about:mozzo"))
        self.btn_search = self._make_tool_btn("Search", "system-search-symbolic", lambda *_: self.open_uri("https://lite.duckduckgo.com/lite/"))
        self.btn_mozzo = self._make_tool_btn("Mozzo", "utilities-system-monitor-symbolic", lambda *_: self.open_uri("about:memory"))
        self.btn_print = self._make_tool_btn("Print", "document-print-symbolic", self._on_print)
        self.btn_sec = self._make_tool_btn("Security", "security-high-symbolic", self._on_page_info)
        self.btn_stop = self._make_tool_btn("Stop", "process-stop-symbolic", lambda *_: self.webview.stop_loading())
        for b in (
            self.btn_back,
            self.btn_fwd,
            self.btn_reload,
            self.btn_home,
            self.btn_search,
            self.btn_mozzo,
            self.btn_print,
            self.btn_sec,
            self.btn_stop,
        ):
            nav_btns.pack_start(b, False, False, 0)

        self.nav_bar.pack_start(nav_btns, True, True, 0)

        throbber_btn = Gtk.Button()
        throbber_btn.set_tooltip_text("About Mozzo Navigator")
        throbber_btn.get_style_context().add_class("mozzo-throbber")
        throbber_btn.connect("clicked", lambda *_: self.open_uri("about:mozzo"))
        if ICON_FILE.exists():
            try:
                pb = GdkPixbuf.Pixbuf.new_from_file_at_scale(str(ICON_FILE), 24, 24, True)
                throbber_btn.add(Gtk.Image.new_from_pixbuf(pb))
            except GLib.Error:
                throbber_btn.set_label("M")
        else:
            throbber_btn.set_label("M")
        self.nav_bar.pack_end(throbber_btn, False, False, 2)
        root.pack_start(self.nav_bar, False, False, 0)

        # Bar 2: Location Toolbar
        self.location_bar = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=4)
        self.location_bar.get_style_context().add_class("mozzo-bar")
        self.location_bar.pack_start(self._make_v_grippy("location", "Location Toolbar"), False, False, 0)

        bm_btn = Gtk.MenuButton(label="Bookmarks")
        bm_btn.get_style_context().add_class("mozzo-toolbtn")
        bm_menu = Gtk.Menu()
        for label, uri in BOOKMARKS:
            item = Gtk.MenuItem(label=label)
            item.connect("activate", lambda _w, u=uri: self.open_uri(u))
            bm_menu.append(item)
        bm_menu.show_all()
        bm_btn.set_popup(bm_menu)
        self.location_bar.pack_start(bm_btn, False, False, 0)

        loc_lbl = Gtk.Label(label="Location:")
        self.location_bar.pack_start(loc_lbl, False, False, 2)

        self.url_entry = Gtk.Entry()
        self.url_entry.get_style_context().add_class("mozzo-location")
        self.url_entry.connect("activate", self._on_url_activate)
        self.location_bar.pack_start(self.url_entry, True, True, 0)

        ai_btn = Gtk.Button(label="AI Chats")
        ai_btn.get_style_context().add_class("mozzo-toolbtn")
        ai_btn.connect("clicked", lambda *_: self.open_uri("https://gemini.google.com/app"))
        self.location_bar.pack_end(ai_btn, False, False, 0)
        root.pack_start(self.location_bar, False, False, 0)

        # Bar 3: Personal / AI Quick Toolbar
        self.personal_bar = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=4)
        self.personal_bar.get_style_context().add_class("mozzo-bar")
        self.personal_bar.pack_start(self._make_v_grippy("personal", "Personal Toolbar"), False, False, 0)
        for label, uri in BOOKMARKS:
            btn = Gtk.Button(label=label)
            btn.get_style_context().add_class("mozzo-toolbtn")
            btn.connect("clicked", lambda _w, u=uri: self.open_uri(u))
            self.personal_bar.pack_start(btn, False, False, 0)
        root.pack_start(self.personal_bar, False, False, 0)

        # Single Shared Dock Row for Collapsed Bars (side-by-side ▶ chips)
        self.dock_row = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=4)
        self.dock_row.get_style_context().add_class("mozzo-dock-row")
        self.dock_chips = {
            "nav": self._make_h_chip("nav", "Nav"),
            "location": self._make_h_chip("location", "Location"),
            "personal": self._make_h_chip("personal", "AI Bar"),
        }
        for chip in self.dock_chips.values():
            self.dock_row.pack_start(chip, False, False, 0)
        root.pack_start(self.dock_row, False, False, 0)

        # Inline Find Bar (hidden by default)
        self.find_bar = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=6)
        self.find_bar.set_border_width(4)
        self.find_bar.pack_start(Gtk.Label(label="Find:"), False, False, 2)
        self.find_entry = Gtk.Entry()
        self.find_entry.connect("changed", self._on_find_changed)
        self.find_entry.connect("activate", lambda *_: self.webview.get_find_controller().search_next())
        self.find_bar.pack_start(self.find_entry, False, False, 0)
        close_find = Gtk.Button(label="×")
        close_find.connect("clicked", lambda *_: self._toggle_find_bar(False))
        self.find_bar.pack_end(close_find, False, False, 0)
        root.pack_start(self.find_bar, False, False, 0)

        # WebView Scrolled / Main Content
        root.pack_start(self.webview, True, True, 0)

        # Classic Bottom Status Bar
        status_row = Gtk.Box(orientation=Gtk.Orientation.HORIZONTAL, spacing=8)
        status_row.get_style_context().add_class("mozzo-statusbar")
        self.status_label = Gtk.Label(label="Document: Done.")
        self.status_label.set_xalign(0.0)
        status_row.pack_start(self.status_label, True, True, 2)

        self.mode_badge = Gtk.Label(label="GTK3 · Adblock ON · LowRAM")
        status_row.pack_end(self.mode_badge, False, False, 4)
        root.pack_end(status_row, False, False, 0)

        self.show_all()
        self.dock_row.hide()
        for chip in self.dock_chips.values():
            chip.hide()
        self.find_bar.hide()

        # Keyboard shortcuts
        accel = Gtk.AccelGroup()
        self.add_accel_group(accel)
        self._bind_accel(accel, "<Control>l", lambda *_: self._focus_location())
        self._bind_accel(accel, "<Control>f", lambda *_: self._toggle_find_bar(True))
        self._bind_accel(accel, "<Control>u", lambda *_: self._on_page_source())
        self._bind_accel(accel, "<Control>i", lambda *_: self._on_page_info())
        self._bind_accel(accel, "<Alt>r", lambda *_: self.webview.reload())
        self._bind_accel(accel, "Escape", lambda *_: self.webview.stop_loading())

    def _bind_accel(self, accel: Gtk.AccelGroup, key_str: str, cb) -> None:
        key, mod = Gtk.accelerator_parse(key_str)
        if key:
            accel.connect(key, mod, Gtk.AccelFlags.VISIBLE, cb)

    def _make_tool_btn(self, label: str, icon_name: str, cb) -> Gtk.Button:
        btn = Gtk.Button()
        btn.get_style_context().add_class("mozzo-toolbtn")
        box = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=1)
        box.pack_start(Gtk.Image.new_from_icon_name(icon_name, Gtk.IconSize.SMALL_TOOLBAR), False, False, 0)
        lbl = Gtk.Label(label=label)
        box.pack_start(lbl, False, False, 0)
        btn.add(box)
        btn.connect("clicked", cb)
        return btn

    def _make_v_grippy(self, key: str, tooltip: str) -> Gtk.Button:
        btn = Gtk.Button(label="▾")
        btn.set_tooltip_text(f"Collapse {tooltip}")
        btn.get_style_context().add_class("mozzo-grippy-v")
        btn.connect("clicked", lambda *_: self._set_bar_visible(key, False))
        return btn

    def _make_h_chip(self, key: str, short_label: str) -> Gtk.Button:
        btn = Gtk.Button(label=f"▸ {short_label}")
        btn.set_tooltip_text(f"Expand {short_label}")
        btn.get_style_context().add_class("mozzo-grippy-h")
        btn.connect("clicked", lambda *_: self._set_bar_visible(key, True))
        return btn

    def _set_bar_visible(self, key: str, visible: bool) -> None:
        bars = {"nav": self.nav_bar, "location": self.location_bar, "personal": self.personal_bar}
        menu_checks = {
            "nav": self.mi_show_nav,
            "location": self.mi_show_loc,
            "personal": self.mi_show_pers,
        }
        bar = bars[key]
        chip = self.dock_chips[key]
        if visible:
            bar.show()
            chip.hide()
        else:
            bar.hide()
            chip.show()

        if menu_checks[key].get_active() != visible:
            menu_checks[key].set_active(visible)

        any_hidden = any(not b.get_visible() for b in bars.values())
        if any_hidden:
            self.dock_row.show()
        else:
            self.dock_row.hide()

    def _build_menubar(self) -> Gtk.MenuBar:
        mb = Gtk.MenuBar()

        # File
        file_m = Gtk.Menu()
        self._add_mi(file_m, "New Window", lambda *_: MozzoNavigatorWindow(self.get_application()))
        self._add_mi(file_m, "Open Page... (Ctrl+L)", lambda *_: self._focus_location())
        self._add_mi(file_m, "Print...", self._on_print)
        file_m.append(Gtk.SeparatorMenuItem())
        self._add_mi(file_m, "Restore All Toolbars", lambda *_: [self._set_bar_visible(k, True) for k in ("nav", "location", "personal")])
        self._add_mi(file_m, "Quit", lambda *_: self.close())
        mb.append(self._wrap_menu("File", file_m))

        # Edit
        edit_m = Gtk.Menu()
        self._add_mi(edit_m, "Copy Location", self._on_copy_url)
        self._add_mi(edit_m, "Find in Page... (Ctrl+F)", lambda *_: self._toggle_find_bar(True))
        edit_m.append(Gtk.SeparatorMenuItem())
        self._add_mi(edit_m, "Clear Cache (Free RAM)", self._on_clear_cache)
        self._add_mi(edit_m, "Memory & Traffic Info", lambda *_: self.open_uri("about:memory"))
        mb.append(self._wrap_menu("Edit", edit_m))

        # View
        view_m = Gtk.Menu()
        self.mi_show_nav = self._add_check(view_m, "Navigation Toolbar", True, lambda w: self._set_bar_visible("nav", w.get_active()))
        self.mi_show_loc = self._add_check(view_m, "Location Toolbar", True, lambda w: self._set_bar_visible("location", w.get_active()))
        self.mi_show_pers = self._add_check(view_m, "Personal Toolbar", True, lambda w: self._set_bar_visible("personal", w.get_active()))
        view_m.append(Gtk.SeparatorMenuItem())
        self._add_check(view_m, "Classic 90s Navigator CSS", False, self._on_toggle_retro)
        self._add_mi(view_m, "Increase Font", lambda *_: self._zoom_delta(0.1))
        self._add_mi(view_m, "Decrease Font", lambda *_: self._zoom_delta(-0.1))
        view_m.append(Gtk.SeparatorMenuItem())
        self._add_mi(view_m, "Reload (Alt+R)", lambda *_: self.webview.reload())
        self._add_check(view_m, "Show Images (Alt+I)", True, self._on_toggle_images)
        self._add_mi(view_m, "Stop Loading (Esc)", lambda *_: self.webview.stop_loading())
        view_m.append(Gtk.SeparatorMenuItem())
        self._add_mi(view_m, "Page Source (Ctrl+U)", self._on_page_source)
        self._add_mi(view_m, "Page Info & Security (Ctrl+I)", self._on_page_info)
        view_m.append(Gtk.SeparatorMenuItem())
        self._add_check(view_m, "Built-in Adblock Filter", True, self._on_toggle_adblock)
        self._add_check(view_m, "Enable WebGL (Higher RAM)", False, self._on_toggle_webgl)
        self._add_check(view_m, "User-Agent: Firefox 128 Linux", False, self._on_toggle_ua)
        mb.append(self._wrap_menu("View", view_m))

        # Go
        go_m = Gtk.Menu()
        self._add_mi(go_m, "Back", lambda *_: self.webview.go_back())
        self._add_mi(go_m, "Forward", lambda *_: self.webview.go_forward())
        self._add_mi(go_m, "Home (about:mozzo)", lambda *_: self.open_uri("about:mozzo"))
        go_m.append(Gtk.SeparatorMenuItem())
        self._add_mi(go_m, "Memory & Traffic (about:memory)", lambda *_: self.open_uri("about:memory"))
        mb.append(self._wrap_menu("Go", go_m))

        # Communicator
        comm_m = Gtk.Menu()
        for label, uri in BOOKMARKS:
            self._add_mi(comm_m, label, lambda _w, u=uri: self.open_uri(u))
        comm_m.append(Gtk.SeparatorMenuItem())
        self._add_mi(comm_m, "Security & Cert Info", self._on_page_info)
        mb.append(self._wrap_menu("Communicator", comm_m))

        return mb

    def _build_help_menubar(self) -> Gtk.MenuBar:
        mb = Gtk.MenuBar()
        help_m = Gtk.Menu()
        self._add_mi(help_m, "About Mozzo Navigator", lambda *_: self.open_uri("about:mozzo"))
        self._add_mi(help_m, "Memory & Low-RAM Status", lambda *_: self.open_uri("about:memory"))
        mb.append(self._wrap_menu("Help", help_m))
        return mb

    @staticmethod
    def _wrap_menu(label: str, submenu: Gtk.Menu) -> Gtk.MenuItem:
        top = Gtk.MenuItem(label=label)
        top.set_submenu(submenu)
        return top

    @staticmethod
    def _add_mi(menu: Gtk.Menu, label: str, cb) -> Gtk.MenuItem:
        item = Gtk.MenuItem(label=label)
        item.connect("activate", cb)
        menu.append(item)
        return item

    @staticmethod
    def _add_check(menu: Gtk.Menu, label: str, active: bool, cb) -> Gtk.CheckMenuItem:
        item = Gtk.CheckMenuItem(label=label)
        item.set_active(active)
        item.connect("toggled", cb)
        menu.append(item)
        return item

    def _on_toggle_retro(self, widget: Gtk.CheckMenuItem) -> None:
        self.retro_mode = widget.get_active()
        screen = Gdk.Screen.get_default()
        if self.retro_mode and CSS_FILE.exists():
            self.css_provider.load_from_path(str(CSS_FILE))
            Gtk.StyleContext.add_provider_for_screen(
                screen, self.css_provider, Gtk.STYLE_PROVIDER_PRIORITY_USER
            )
        else:
            Gtk.StyleContext.remove_provider_for_screen(screen, self.css_provider)
        self._refresh_status_badge()
        if self.current_uri == "about:mozzo":
            self._load_about_mozzo()

    def _on_toggle_images(self, widget: Gtk.CheckMenuItem) -> None:
        self.images_enabled = widget.get_active()
        self.webview.get_settings().set_auto_load_images(self.images_enabled)
        self._refresh_status_badge()

    def _on_toggle_adblock(self, widget: Gtk.CheckMenuItem) -> None:
        self.adblock_enabled = widget.get_active()
        if self.content_filter is not None:
            if self.adblock_enabled:
                self.user_content.add_filter(self.content_filter)
            else:
                self.user_content.remove_filter(self.content_filter)
        self._refresh_status_badge()

    def _on_toggle_webgl(self, widget: Gtk.CheckMenuItem) -> None:
        self.webgl_enabled = widget.get_active()
        self.webview.get_settings().set_enable_webgl(self.webgl_enabled)
        self._refresh_status_badge()

    def _on_toggle_ua(self, widget: Gtk.CheckMenuItem) -> None:
        self.firefox_ua_enabled = widget.get_active()
        ua = UA_FIREFOX_LINUX if self.firefox_ua_enabled else UA_SAFARI_LINUX
        self.webview.get_settings().set_user_agent(ua)
        self.status_label.set_text(
            "User-Agent: Firefox 128 Linux" if self.firefox_ua_enabled else "User-Agent: Safari/WebKit Linux"
        )

    def _zoom_delta(self, delta: float) -> None:
        z = max(0.7, min(2.0, self.webview.get_zoom_level() + delta))
        self.webview.set_zoom_level(z)

    def _refresh_status_badge(self) -> None:
        theme = "90s CSS" if self.retro_mode else "GTK3"
        adb = "Adblock ON" if self.adblock_enabled else "Adblock OFF"
        img = "Img ON" if self.images_enabled else "NoImg"
        self.mode_badge.set_text(f"{theme} · {adb} · {img} · LowRAM")

    def _focus_location(self) -> None:
        self._set_bar_visible("location", True)
        self.url_entry.grab_focus()
        self.url_entry.select_region(0, -1)

    def _toggle_find_bar(self, show: bool) -> None:
        if show:
            self.find_bar.show()
            self.find_entry.grab_focus()
        else:
            self.find_bar.hide()
            self.webview.get_find_controller().search_finish()

    def _on_find_changed(self, entry: Gtk.Entry) -> None:
        q = entry.get_text()
        fc = self.webview.get_find_controller()
        if q:
            fc.search(q, WebKit2.FindOptions.CASE_INSENSITIVE | WebKit2.FindOptions.WRAP_AROUND, 128)
        else:
            fc.search_finish()

    def _on_url_activate(self, entry: Gtk.Entry) -> None:
        self.open_uri(entry.get_text())

    def open_uri(self, raw: str) -> None:
        text = raw.strip()
        if not text or text == "about:mozzo":
            self._load_about_mozzo()
            return
        if text == "about:memory":
            self._load_about_memory()
            return
        if "://" not in text:
            if "." in text and " " not in text:
                text = f"https://{text}"
            else:
                text = f"https://lite.duckduckgo.com/lite/?q={GLib.uri_escape_string(text, None, True)}"
        self.current_uri = text
        self.url_entry.set_text(text)
        self.webview.load_uri(text)

    def _load_about_mozzo(self) -> None:
        self.current_uri = "about:mozzo"
        self.url_entry.set_text("about:mozzo")
        bg = "#c0c0c0" if self.retro_mode else "#ffffff"
        fg = "#000000" if self.retro_mode else "#0f172a"
        font = "'Times New Roman', Georgia, serif" if self.retro_mode else "system-ui, sans-serif"
        icon_border = "0" if not self.retro_mode else "1px solid #404040"
        icon_radius = "12px" if not self.retro_mode else "0"
        icon_tag = (
            f'<img src="file://{ICON_FILE}" width="84" height="84" style="background:#093B42;border:{icon_border};border-radius:{icon_radius};display:block;" />'
            if ICON_FILE.exists()
            else '<div style="width:84px;height:84px;background:#093B42;color:#fff;font-size:48px;display:flex;align-items:center;justify-content:center;">M</div>'
        )
        html = f"""<!doctype html>
<html><head><meta charset="utf-8"><title>Mozzo Navigator</title></head>
<body style="background:{bg};color:{fg};font-family:{font};max-width:720px;margin:28px auto;padding:0 18px;line-height:1.5;">
  <div style="display:flex;gap:20px;align-items:center;padding-bottom:14px;">
    {icon_tag}
    <div>
      <h1 style="margin:0;font-size:22px;">Mozzo Navigator (Linux GTK3)</h1>
      <p style="margin:4px 0 0;font-size:13px;">Lightweight WebKit2GTK browser for older Linux PCs &amp; modern AI chats.</p>
    </div>
  </div>
  <hr style="border:0;border-top:1px solid #808080;border-bottom:1px solid #ffffff;margin:6px 0 14px;" />
  <p style="font-size:13px;">Copyright &copy; 2026 Mozzo Navigator Project &mdash; Python + GTK3 + WebKit2GTK.</p>
  <ul style="font-size:13px;padding-left:18px;">
    <li><strong>Low-RAM Engine:</strong> Shared WebKit2 process, minimal document-viewer cache, WebGL off by default.</li>
    <li><strong>90s Theme:</strong> Toggle <em>View &rarr; Classic 90s Navigator CSS</em> anytime.</li>
    <li><strong>Toolbar Grippies:</strong> Click ▾ on any bar to collapse it into the slim ▸ dock row.</li>
  </ul>
  <p style="font-size:13px;">Quick links: <a href="https://gemini.google.com/app">Gemini</a> · <a href="https://chatgpt.com/">ChatGPT</a> · <a href="https://claude.ai/new">Claude</a> · <a href="about:memory">Memory &amp; Security</a> · <a href="https://github.com/legacy-craft/mozzo-navigator">GitHub</a></p>
</body></html>"""
        self.webview.load_html(html, "about:mozzo")

    def _load_about_memory(self) -> None:
        self.current_uri = "about:memory"
        self.url_entry.set_text("about:memory")
        ua = UA_FIREFOX_LINUX if self.firefox_ua_enabled else UA_SAFARI_LINUX
        html = f"""<!doctype html>
<html><head><meta charset="utf-8"><title>Mozzo Memory &amp; Security</title></head>
<body style="font-family:system-ui,sans-serif;max-width:700px;margin:24px auto;padding:0 16px;color:#0f172a;">
  <h2>Memory, Traffic &amp; Security Status</h2>
  <table border="1" cellspacing="0" cellpadding="8" style="border-collapse:collapse;width:100%;font-size:13px;">
    <tr><td><strong>Process Model</strong></td><td>SHARED_SECONDARY_PROCESS (1 WebKit process)</td></tr>
    <tr><td><strong>Cache Model</strong></td><td>DOCUMENT_VIEWER (page cache disabled)</td></tr>
    <tr><td><strong>Adblock Filter</strong></td><td>{"Active (filters.json)" if self.adblock_enabled else "Paused"}</td></tr>
    <tr><td><strong>Images / WebGL</strong></td><td>Images {"ON" if self.images_enabled else "Blocked"} · WebGL {"ON" if self.webgl_enabled else "OFF"}</td></tr>
    <tr><td><strong>TLS &amp; Sandbox</strong></td><td>TLSErrorsPolicy.FAIL · Sandbox Enabled · No-Third-Party Cookies</td></tr>
    <tr><td><strong>HTTP User-Agent</strong></td><td style="font-family:monospace;font-size:12px;">{GLib.markup_escape_text(ua)}</td></tr>
  </table>
</body></html>"""
        self.webview.load_html(html, "about:memory")

    def _on_decide_policy(self, _wv, decision, decision_type) -> bool:
        if decision_type == WebKit2.PolicyDecisionType.NAVIGATION_ACTION:
            uri = decision.get_navigation_action().get_request().get_uri()
            if uri == "about:memory":
                decision.ignore()
                GLib.idle_add(self._load_about_memory)
                return True
            if uri == "about:mozzo" and self.current_uri != "about:mozzo":
                decision.ignore()
                GLib.idle_add(self._load_about_mozzo)
                return True
        return False

    def _on_load_changed(self, _wv, event) -> None:
        if event == WebKit2.LoadEvent.STARTED:
            self.is_loading = True
            self.btn_stop.set_sensitive(True)
            self.status_label.set_text(f"Transferring data from {self.current_uri}...")
        elif event == WebKit2.LoadEvent.FINISHED:
            self.is_loading = False
            self.btn_stop.set_sensitive(False)
            self.status_label.set_text("Document: Done.")

    def _on_uri_changed(self, wv, _pspec) -> None:
        uri = wv.get_uri()
        if uri and not uri.startswith("about:blank"):
            self.current_uri = uri
            self.url_entry.set_text(uri)

    def _on_title_changed(self, wv, _pspec) -> None:
        title = wv.get_title()
        self.set_title(f"{title} — Mozzo Navigator" if title else "Mozzo Navigator")

    def _on_permission_request(self, _wv, request) -> bool:
        request.deny()
        self.status_label.set_text("Blocked sensitive site permission request.")
        return True

    def _on_tls_error(self, _wv, failing_uri: str, _cert, errors) -> bool:
        dlg = Gtk.MessageDialog(
            transient_for=self,
            flags=0,
            message_type=Gtk.MessageType.ERROR,
            buttons=Gtk.ButtonsType.OK,
            text="Untrusted HTTPS Certificate Blocked",
        )
        dlg.format_secondary_text(f"Mozzo blocked {failing_uri} due to TLS error flags: {errors}.")
        dlg.run()
        dlg.destroy()
        return True

    def _on_copy_url(self, *_) -> None:
        cb = Gtk.Clipboard.get(Gdk.SELECTION_CLIPBOARD)
        cb.set_text(self.url_entry.get_text(), -1)
        self.status_label.set_text("Copied URL to clipboard.")

    def _on_clear_cache(self, *_) -> None:
        self.web_context.get_website_data_manager().clear(
            WebKit2.WebsiteDataTypes.DISK_CACHE | WebKit2.WebsiteDataTypes.MEMORY_CACHE,
            0,
            None,
            None,
            None,
        )
        gc.collect()
        self.status_label.set_text("Cache cleared and gc.collect() completed.")

    def _on_print(self, *_) -> None:
        op = WebKit2.PrintOperation.new(self.webview)
        op.run_dialog(self)

    def _on_page_info(self, *_) -> None:
        ua = UA_FIREFOX_LINUX if self.firefox_ua_enabled else UA_SAFARI_LINUX
        dlg = Gtk.MessageDialog(
            transient_for=self,
            flags=0,
            message_type=Gtk.MessageType.INFO,
            buttons=Gtk.ButtonsType.OK,
            text="Page Info & Security",
        )
        dlg.format_secondary_text(
            f"Location: {self.current_uri}\n"
            f"TLS Policy: STRICT FAIL\n"
            f"Sandbox: Enabled · 3rd-party cookies blocked\n"
            f"Adblock: {'ON' if self.adblock_enabled else 'OFF'}\n"
            f"User-Agent: {ua}"
        )
        dlg.run()
        dlg.destroy()

    def _on_page_source(self, *_) -> None:
        res = self.webview.get_main_resource()
        if res is None:
            return
        res.get_data(None, self._show_source_dialog, None)

    def _show_source_dialog(self, res, result, _user_data) -> None:
        try:
            raw = res.get_data_finish(result)
            text = raw.decode("utf-8", errors="replace")
        except Exception as exc:
            text = f"Unable to read page source: {exc}"

        win = Gtk.Window(title=f"Page Source — {self.current_uri}")
        win.set_transient_for(self)
        win.set_default_size(720, 480)
        sw = Gtk.ScrolledWindow()
        tv = Gtk.TextView()
        tv.set_editable(False)
        tv.set_monospace(True)
        tv.get_buffer().set_text(text)
        sw.add(tv)
        win.add(sw)
        win.show_all()

    @staticmethod
    def _periodic_gc() -> bool:
        gc.collect()
        return True


class MozzoApplication(Gtk.Application):
    def __init__(self):
        super().__init__(
            application_id="org.mozzo.Navigator",
            flags=Gio.ApplicationFlags.HANDLES_OPEN,
        )

    def do_activate(self) -> None:
        win = self.props.active_window
        if not win:
            win = MozzoNavigatorWindow(self)
        win.present()

    def do_open(self, files, _n_files: int, _hint: str) -> None:
        win = self.props.active_window
        if not win:
            win = MozzoNavigatorWindow(self)
        if files:
            uri = files[0].get_uri()
            if uri:
                win.open_uri(uri)
        win.present()


if __name__ == "__main__":
    _verify_webkit_runtime()
    app = MozzoApplication()
    sys.exit(app.run(sys.argv))
