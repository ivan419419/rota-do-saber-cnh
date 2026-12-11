#!/usr/bin/env python3
"""Render store graphics, Android launcher/splash assets, and real app screenshots."""
from __future__ import annotations

import argparse
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
ASSETS = PROJECT / "assets"
ANDROID_RES = PROJECT / "android" / "app" / "src" / "main" / "res"


def render_svg(browser, svg_path: Path, output_path: Path, size: int, transparent: bool = False) -> None:
    svg = svg_path.read_text(encoding="utf-8")
    page = browser.new_page(viewport={"width": size, "height": size}, device_scale_factor=1)
    page.set_content(f'<html><body style="margin:0">{svg}</body></html>')
    page.locator("svg").screenshot(path=str(output_path), omit_background=transparent, scale="css")
    page.close()


def render_feature_graphic(browser) -> None:
    output = ASSETS / "feature-graphic-1024x500.png"
    page = browser.new_page(viewport={"width": 1024, "height": 500}, device_scale_factor=1)
    page.goto((ASSETS / "feature-graphic.html").as_uri(), wait_until="load")
    page.locator("#graphic").screenshot(path=str(output), animations="disabled")
    page.close()
    image = Image.open(output).convert("RGB")
    if image.size != (1024, 500):
        raise RuntimeError(f"Feature graphic has unexpected dimensions: {image.size}")
    image.save(output, optimize=True)


def render_icons_and_splash(browser) -> None:
    ASSETS.mkdir(parents=True, exist_ok=True)
    store_icon = ASSETS / "app-icon-512.png"
    foreground = ASSETS / "app-icon-foreground.png"
    render_svg(browser, ASSETS / "icon.svg", store_icon, 512)
    render_svg(browser, ASSETS / "icon-foreground.svg", foreground, 512, transparent=True)

    master = Image.open(store_icon).convert("RGBA")
    master.save(store_icon, optimize=True)
    fg = Image.open(foreground).convert("RGBA")
    fg.save(foreground, optimize=True)
    density_sizes = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
    for density, factor in density_sizes.items():
        folder = ANDROID_RES / f"mipmap-{density}"
        folder.mkdir(parents=True, exist_ok=True)
        launcher_size = int(48 * factor)
        foreground_size = int(108 * factor)
        master.resize((launcher_size, launcher_size), Image.Resampling.LANCZOS).save(folder / "ic_launcher.png", optimize=True)
        master.resize((launcher_size, launcher_size), Image.Resampling.LANCZOS).save(folder / "ic_launcher_round.png", optimize=True)
        fg.resize((foreground_size, foreground_size), Image.Resampling.LANCZOS).save(folder / "ic_launcher_foreground.png", optimize=True)

    for splash_path in ANDROID_RES.glob("drawable*/splash.png"):
        width, height = Image.open(splash_path).size
        size = int(min(width, height) * 0.58)
        mark = master.resize((size, size), Image.Resampling.LANCZOS)
        base = Image.new("RGB", (width, height), "#0B2742")
        base.paste(mark, ((width - size) // 2, (height - size) // 2), mark)
        base.save(splash_path, optimize=True)

    render_feature_graphic(browser)


def render_store_screenshots(browser, url: str) -> None:
    out = ASSETS / "screenshots"
    out.mkdir(parents=True, exist_ok=True)
    page = browser.new_page(viewport={"width": 432, "height": 864}, device_scale_factor=2.5, is_mobile=True, has_touch=True)
    page.goto(url, wait_until="networkidle", timeout=60000)
    page.screenshot(path=str(out / "01-home.png"), full_page=False)
    page.locator(".grid .btn").first.click()
    page.wait_for_timeout(200)
    page.screenshot(path=str(out / "02-modulo.png"), full_page=False)
    page.locator(".choice").nth(1).click()
    page.wait_for_timeout(200)
    page.screenshot(path=str(out / "03-feedback.png"), full_page=False)
    page.close()


def render_footer_screenshot(browser, url: str, output_path: Path) -> None:
    page = browser.new_page(viewport={"width": 390, "height": 844}, device_scale_factor=2)
    page.goto(url, wait_until="networkidle", timeout=60000)
    page.locator("footer").scroll_into_view_if_needed()
    page.wait_for_timeout(200)
    page.locator("footer").screenshot(path=str(output_path), animations="disabled")
    page.close()


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", help="Published or local file URL for real app screenshots")
    parser.add_argument("--store-screenshots", action="store_true")
    parser.add_argument("--footer-output", type=Path, help="Path to a cropped screenshot of the footer")
    parser.add_argument("--skip-assets", action="store_true")
    args = parser.parse_args()

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path="/usr/bin/chromium", args=["--no-sandbox"])
        if not args.skip_assets:
            render_icons_and_splash(browser)
        if args.store_screenshots:
            if not args.url:
                parser.error("--store-screenshots requires --url")
            render_store_screenshots(browser, args.url)
        if args.footer_output:
            if not args.url:
                parser.error("--footer-output requires --url")
            args.footer_output.parent.mkdir(parents=True, exist_ok=True)
            render_footer_screenshot(browser, args.url, args.footer_output)
        browser.close()


if __name__ == "__main__":
    main()
