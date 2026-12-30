"""Exercise the local preview and measure Canvas draws in desktop Chromium."""
import argparse
from pathlib import Path
from time import monotonic
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--low', action='store_true')
parser.add_argument('--swap', action='store_true')
parser.add_argument('--offline', action='store_true')
args = parser.parse_args()
root = Path(__file__).resolve().parent
html = root / ('output/first-contact.html' if args.offline else 'index.html')
query = '?manual' + ('&low' if args.low else '') + ('&swap' if args.swap else '')

with sync_playwright() as pw:
    browser = pw.chromium.launch(args=['--disable-gpu'])
    page = browser.new_page(offline=True, service_workers='block',
                            viewport={'width': 390, 'height': 844}, device_scale_factor=2)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('request', lambda r: errors.append(r.url) if not r.url.startswith('file:') else None)
    start = monotonic()
    page.goto(html.as_uri() + query)
    while not page.evaluate('!!window.firstStage'):
        if errors or monotonic() - start > 60:
            raise RuntimeError(errors or 'Stage startup timeout')
        page.wait_for_timeout(80)
    print('Chromium', browser.version, 'ready in', round(monotonic()-start, 2), 's')
    stats = page.evaluate("""async () => {
      const stage=window.firstStage, canvas=document.querySelector('canvas');
      const context=canvas.getContext('2d'), clear=context.clearRect.bind(context);
      const times=[], wait=ms=>new Promise(done=>setTimeout(done,ms));
      context.clearRect=(...args)=>{times.push(performance.now());clear(...args)};
      function measure(){
        const deltas=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b);
        const fps=(times.length-1)*1000/(times.at(-1)-times[0]);
        times.length=0;
        return {frames:deltas.length+1,fps:+fps.toFixed(2),p95ms:+deltas[Math.floor(deltas.length*.95)].toFixed(1)}
      }
      function check(value,message){if(!value)throw Error(message)}
      const button=id=>document.getElementById(id);
      async function until(test){
        const start=performance.now();
        while(!test()){
          check(performance.now()-start<20000,'playback timeout');
          await wait(40)
        }
      }
      check(!stage.playing,'manual mode');
      button('play').click();
      await until(()=>stage.frame().wait&&stage.frame().t>.35);
      const opening=measure();
      const answer=button('answer');
      check(!answer.hidden && getComputedStyle(answer).opacity==='1' &&
            getComputedStyle(answer.parentElement).opacity==='1','hidden answer');
      button('play').click();
      const time=stage.frame().clock;
      await wait(180);
      check(stage.frame().clock===time,'pause');
      stage.step(125);
      check(stage.frame().id==='listening','wait expired');
      answer.click();
      check(answer.hidden&&!stage.signal('answer'),'double response');
      times.length=0;
      await until(()=>stage.frame().t>=4.6);
      const reaction=measure();
      await until(()=>stage.frame().final);
      await wait(450);
      const duo=measure();
      button('again').click();
      check(stage.frame().id==='inspect','restart');
      stage.pause();stage.step(7);canvas.click();
      check(stage.frame().id==='connected','tap');
      stage.dispose();
      return {resolution:[canvas.width,canvas.height],opening,reaction,duo}
    }""")
    print(stats)
    browser.close()
    if errors:
        raise RuntimeError(errors)
