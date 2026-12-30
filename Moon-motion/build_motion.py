"""Build a portable Moon portrait viewer, optionally recording a silent WebM."""
import argparse
from base64 import b64decode
from pathlib import Path
import subprocess

SHARED = Path(__file__).resolve().parent


def standalone(root, name, folder):
    html = (root / f'{name}-motion.html').read_text(encoding='utf-8')
    assets = [
        (root / f'{name.lower()}.js', 'script'),
        (SHARED / 'motion.js', 'script'),
        (SHARED / 'viewer.js', 'script'),
        (SHARED / 'viewer.css', 'style'),
    ]
    for path, tag in assets:
        url = path.name if path.parent == root else f'../{SHARED.name}/{path.name}'
        ref = (f'<script src="{url}"></script>' if tag == 'script'
               else f'<link rel="stylesheet" href="{url}">')
        content = path.read_text(encoding='utf-8')
        if html.count(ref) != 1 or f'</{tag}' in content.lower():
            raise ValueError(f'Cannot inline {url}')
        html = html.replace(ref, f'<{tag}>{content}</{tag}>')
    (folder / f'{name}-motion-offline.html').write_text(html, encoding='utf-8')


def movie(root, name, folder, ffmpeg):
    from playwright.sync_api import sync_playwright

    fps = 30
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--disable-gpu'])
        page = browser.new_page(offline=True, service_workers='block')
        page.set_content('<!doctype html><canvas id="scene"></canvas>')
        page.add_script_tag(path=root / f'{name.lower()}.js')
        page.add_script_tag(path=SHARED / 'motion.js')
        seconds = page.evaluate(f"""async () => {{
            const motion = MoonMotion.forPortrait({name}Portrait);
            window.actor = await motion.create(document.querySelector('#scene'), {{width: 864}});
            return motion.duration;
        }}""")
        dest = folder / f'{name}-motion.webm'
        temp = folder / f'{name}-motion.partial.webm'
        command = [
            ffmpeg, '-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe',
            '-framerate', str(fps), '-c:v', 'mjpeg', '-i', 'pipe:0', '-an',
            '-c:v', 'libvpx-vp9', '-threads', '4', '-row-mt', '1', '-cpu-used', '4',
            '-pix_fmt', 'yuv420p', '-crf', '20', '-b:v', '0', str(temp)
        ]
        try:
            with subprocess.Popen(command, stdin=subprocess.PIPE) as proc:
                for i in range(round(seconds * fps)):
                    data = page.evaluate("""t => {
                        actor.frame(t);
                        return document.querySelector('#scene').toDataURL('image/jpeg', .97).split(',')[1];
                    }""", i / fps)
                    proc.stdin.write(b64decode(data))
            if proc.returncode:
                raise subprocess.CalledProcessError(proc.returncode, command)
            temp.replace(dest)
        finally:
            temp.unlink(missing_ok=True)
            browser.close()


def main(root):
    name = root.name.removeprefix('Moon-')
    if name not in ('Chat', 'Work'):
        raise ValueError('Run export_motion.py from Moon-Chat or Moon-Work')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('folder', type=Path, nargs='?', default=root)
    parser.add_argument('--video', action='store_true')
    parser.add_argument('--ffmpeg', default='ffmpeg')
    args = parser.parse_args()
    args.folder.mkdir(parents=True, exist_ok=True)
    standalone(root, name, args.folder)
    if args.video:
        movie(root, name, args.folder, args.ffmpeg)
