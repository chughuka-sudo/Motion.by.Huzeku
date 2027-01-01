"""Run from any directory with Python 3, Playwright and Chromium installed."""

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from shutil import which
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def download(page, folder, kind):
    page.click("#export")
    page.click(f'[data-format="{kind}"]')
    if kind == "png":
        page.check("#alpha")
        page.select_option("#ratio", ".5625")
    with page.expect_download(timeout=90000) as event:
        page.click("#download")
    file = folder / event.value.suggested_filename
    event.value.save_as(file)
    assert file.stat().st_size > 1000
    return file


def verify(page, folder):
    page.set_default_timeout(6000)
    assert page.get_by_role("button", name="Воспроизвести").is_visible()
    assert page.locator("#duration").inner_text() == "00:12"
    assert page.locator("#shapes button").count() == 6

    # Pause, seek, drag and undo. A paused scene must still react to the UI.
    page.press("#timeline", "End")
    assert page.locator("#elapsed").inner_text() == "00:12"
    page.click("#restart")
    original = page.locator("#scene").evaluate("c => c.toDataURL()")
    box = page.locator("#scene").bounding_box()
    x, y = box["x"] + box["width"]/2, box["y"] + box["height"]/2
    page.mouse.move(x, y)
    page.mouse.down()
    page.mouse.move(x + 100, y + 30)
    page.mouse.up()
    assert page.locator("#scene").evaluate("c => c.toDataURL()") != original
    page.click("#undo")
    assert page.locator("#scene").evaluate("c => c.toDataURL()") == original
    page.click("#redo")
    page.click("#home")
    page.click("#bigger")
    assert page.locator("#zoom").inner_text() == "110%"
    page.click("#zoom")
    page.click("#expand")
    assert not page.locator("aside").is_visible()
    page.keyboard.press("Escape")
    assert page.locator("aside").is_visible()

    page.click('button[aria-label="Океан"]')
    assert page.locator("#palette-name").inner_text() == "Океан"
    page.click("#edit")
    page.locator("#custom input").first.fill("#123456")
    assert page.locator("#palette-name").inner_text() == "Своя"
    page.press("#count", "Home")
    page.press("#spread", "End")
    page.press("#speed", "End")
    assert page.locator("#duration").inner_text() == "00:04"
    page.click("#reset")
    assert page.input_value("#count") == "56000"
    assert page.input_value("#speed") == "1"
    assert page.input_value("#spread") == "12"

    # Every shape draws a non-empty image, and each cycle closes exactly.
    page.evaluate("""() => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 320;
      const scene = new Flux(canvas, { background: null, count: 8000 });
      const seen = new Set();
      for (const shape of Flux.shapes) {
        scene.set({shape});
        scene.render(0);
        const first = canvas.toDataURL();
        const data = canvas.getContext('2d').getImageData(0,0,320,320).data;
        if (!data.some((n,i) => i%4 === 3 && n > 100)) throw new Error('Empty ' + shape);
        if (seen.has(first)) throw new Error('Duplicate ' + shape);
        seen.add(first);
        scene.render(.2);
        if (first === canvas.toDataURL()) throw new Error('Still ' + shape);
        scene.render(1);
        if (first !== canvas.toDataURL()) throw new Error('Loop ' + shape);
      }
      scene.destroy();
    }""")

    page.get_by_role("button", name="Текст", exact=True).click()
    page.fill("#text", "Привет</script>")
    page.press("#text", "Enter")
    html = download(page, folder, "html")
    isolated = page.context.new_page()
    isolated.set_content(html.read_text(encoding="utf-8"))
    assert isolated.evaluate("scene.options.text") == "Привет</script>"
    assert isolated.evaluate("!scene.playing")
    assert isolated.locator("canvas").count() == 1
    isolated.close()
    png = download(page, folder, "png")
    data = png.read_bytes()
    assert data[:8] == b"\x89PNG\r\n\x1a\n"
    assert int.from_bytes(data[16:20], "big") == 1080
    assert int.from_bytes(data[20:24], "big") == 1920
    assert data[25] == 6  # RGBA

    page.click("#reset")
    page.press("#speed", "End")
    page.click("#cycle")
    page.press("#timeline", "End")
    page.click("#play")
    page.wait_for_function("document.querySelector('#title').textContent === 'Сфера'")
    page.click("#play")
    page.click("#cycle")
    page.click("#export")
    page.click('[data-format="video"]')
    available = page.is_enabled("#download")
    fixed_rate = "30 кадров" in page.locator("#description").inner_text()
    page.click("#close")
    if available:
        video = download(page, folder, "video")
        print("Saved", video.name, "bytes", video.stat().st_size)
        if fixed_rate:
            assert video.suffix == ".mp4"
            assert video.read_bytes()[4:8] == b"ftyp"
            page.evaluate("""() => {
              const input = document.createElement('input');
              input.type = 'file';
              input.id = 'video-file';
              input.hidden = true;
              document.body.append(input);
            }""")
            page.set_input_files("#video-file", video)
            info = page.evaluate("""() => new Promise((resolve,reject) => {
              const player = document.createElement('video');
              player.onloadeddata = () => {
                URL.revokeObjectURL(player.src);
                resolve([player.duration, player.videoWidth, player.videoHeight]);
              };
              player.onerror = () => reject(new Error('Cannot decode exported MP4'));
              player.src = URL.createObjectURL(document.querySelector('#video-file').files[0]);
            })""")
            assert info == [4, 720, 1280], info
    else:
        print("Skipping video (browser has no encoder)")

    for width, height in [(320, 568), (390, 844), (844, 390), (768, 1024), (1440, 900)]:
        page.set_viewport_size({"width": width, "height": height})
        page.wait_for_timeout(100)
        assert page.evaluate("""() => ['body','aside','header','.player','#shapes'].every(
          s => { const el = document.querySelector(s); return el.scrollWidth <= el.clientWidth + 1; }
        )"""), (width, height)


def main():
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(SimpleHTTPRequestHandler, directory=ROOT))
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with TemporaryDirectory() as folder, sync_playwright() as pw:
            browser = pw.chromium.launch(executable_path=which("chromium"))
            context = browser.new_context(viewport={"width": 1200, "height": 780}, reduced_motion="reduce")
            errors = []
            context.on("weberror", lambda event: errors.append(str(event.error)))
            page = context.new_page()
            page.goto(f"http://127.0.0.1:{server.server_port}/")
            verify(page, Path(folder))
            assert not errors, errors
            browser.close()
            print("All checks passed")
    finally:
        server.shutdown()
        server.server_close()


if __name__ == "__main__":
    main()
