"""Export the reusable observatory portrait. Requires Python 3 and Playwright Chromium."""
from base64 import b64decode
from pathlib import Path
from playwright.sync_api import sync_playwright
import argparse

root=Path(__file__).resolve().parent
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('folder',type=Path,nargs='?',default=root)
parser.add_argument('--preview',action='store_true')
parser.add_argument('--extras',action='store_true',help='also export the standalone badge')
args=parser.parse_args()
args.folder.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    browser=pw.chromium.launch(args=['--disable-gpu'])
    page=browser.new_page(offline=True,service_workers='block')
    errors,requests=[],[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('request',lambda r:requests.append(r.url))
    page.set_content('<!doctype html><script>'+ (root/'chat.js').read_text(encoding='utf-8')+'</script>')
    if errors or requests: raise RuntimeError((errors,requests))
    def save(name, opts):
        data=page.evaluate("opt => ChatPortrait.render(opt).toDataURL().split(',')[1]",opts)
        (args.folder/(name+'.png')).write_bytes(b64decode(data))
        print(name, flush=True)
    save('Chat-reference',{'paper':True})
    if args.extras:
        (args.folder/'Station-badge.png').write_bytes(b64decode(page.evaluate("ChatPortrait.emblem().toDataURL().split(',')[1]")))
    if not args.preview:
        save('Chat-transparent',{})
        (args.folder/'layers').mkdir(exist_ok=True)
        for i,name in enumerate(page.evaluate("ChatPortrait.plates"),1):
            save(f'layers/{i:02}-{name}',{'layers':[name]})
    print(browser.version, len(requests), 'requests')
    browser.close()
