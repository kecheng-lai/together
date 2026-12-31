import {english,tr} from './language.mjs?v=camp1'
// Continuous Beijing civil-time scale, aligned to absolute ticks in either direction.
const DAY=86400000,YEAR=365.25*DAY,TZ=28800000
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
const finite=(n,def)=>Number.isFinite(n)?n:def
const pad2=n=>String(n).padStart(2,'0')
const OVERSCROLL_PX=16
// 银白 / 银灰，低对比度。
const INK = {
  major: '#dce1e7',
  day: '#b4bcc7',
  half: '#a7b0bb',
  label: '#c8ced7',
  white: '#ffe2b0',
  hair: '#f8daa4',
};

const ALPHA = {
  major: 0.94,
  day: 0.69,
  half: 0.57,
  month: 0.34,
  label: 0.93,
  future: 0.55,
  hair: 0.96,
  triangle: 0.98,
};

export function dial(canvas) {
  if (!canvas || typeof canvas.getContext !== 'function') {
    throw new TypeError('dial(canvas) requires a canvas');
  }
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas context is unavailable');

  let sized=false
  function measure(dpr) {
    const rect = typeof canvas.getBoundingClientRect === 'function'
      ? canvas.getBoundingClientRect()
      : null;
    if (rect && rect.width > 0 && rect.height > 0) return [rect.width, rect.height];
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    if (cw > 0 && ch > 0) return [cw, ch];
    // 离屏或尚未挂载的测试画布：首次绘制前把 width/height 当作 CSS 尺寸。
    if (!sized && canvas.width > 0 && canvas.height > 0) return [canvas.width, canvas.height];
    return null;
  }

  return function draw(t, now, overshoot, span, records=[], closed=new Set(), seen=new Set()) {
    const nowMs = finite(now, finite(t, Date.now()));
    const tMs = finite(t, nowMs);
    const over = clamp(finite(overshoot, 0), 0, 1);


    const dpr = Math.max(2, finite(globalThis.devicePixelRatio, 1) || 1);
    const size = measure(dpr);
    if (!size) return;
    const pw = Math.max(1, Math.round(size[0] * dpr));
    const ph = Math.max(1, Math.round(size[1] * dpr));
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    

    sized = true;
    const W = pw / dpr;
    const H = ph / dpr;
    const lineDev = Math.max(1, Math.round(dpr*.62)); // 1 CSS px 的刻度线（设备像素）
    const lineCss = lineDev / dpr;
    const cx = (Math.round(pw / 2 - lineDev / 2) + lineDev / 2) / dpr;
    const shift = -OVERSCROLL_PX * over;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
    ctx.shadowColor = 'transparent';
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.clearRect(0, 0, W, H);

    const tickAt = (x, length, ink, alpha) => {
      const len = Math.max(2, Math.round(length * dpr));
      const top = Math.round((ph - len) / 2);
      const left = Math.round(x * dpr - lineDev / 2);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = ink;
      ctx.fillRect(left / dpr, top / dpr, lineCss, len / dpr);
    };
    const snapped = x => (Math.round(x * dpr - lineDev / 2) + lineDev / 2) / dpr;

    // A quiet baseline with a warm fixed needle and cool event beacons.
    const baseline=ctx.createLinearGradient(0,0,W,0)
    baseline.addColorStop(0,'#8ab6dc00')
    baseline.addColorStop(.5,'#bfdcf34a')
    baseline.addColorStop(1,'#8ab6dc00')
    ctx.fillStyle=baseline
    ctx.fillRect(0,Math.round(ph*.5)/dpr,W,1/dpr)
    const majorLen = H * 0.31;
    const minorDayLen = H * 0.16;
    const minorHalfLen = H * 0.095;
    const labelY = H * 0.88;
    const labelSize = clamp(H * 0.143, 10, 14);
    const labelFont = '320 ' + labelSize.toFixed(2) + 'px Inter, "Helvetica Neue", Arial, sans-serif';
    const dim = ms => (ms > nowMs ? ALPHA.future : 1);

    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.font=labelFont
    const px=W/span
    function tick(ms,major,label,mid=false){
      const x=cx+(ms-tMs)*px+shift
      if(x<0||x>W)return
      tickAt(x,major?majorLen:mid?minorDayLen:minorHalfLen,major?INK.major:INK.half,(major?.86:.46)*dim(ms))
      if(major){
        ctx.globalAlpha=ALPHA.label*dim(ms)
        ctx.fillStyle=INK.label
        ctx.fillText(label,snapped(x),labelY)
      }
    }
    if(span>3*YEAR){
      const step=[1,2,5,10,20,50].find(n=>n*YEAR*px>=65)||100
      const first=new Date(tMs+TZ-span*.55).getUTCFullYear()
      const last=new Date(tMs+TZ+span*.55).getUTCFullYear()
      for(let y=first;y<=last;y++)tick(Date.UTC(y,0,1)-TZ,y%step===0,String(y))
    }else if(span>105*DAY){
      const date=new Date(tMs+TZ-span*.6)
      const year=date.getUTCFullYear()
      const skip=[1,2,3,6,12].find(m=>m*28*DAY*px>=58)||12
      for(let m=0;m<72;m++){
        const ms=Date.UTC(year,m,1)-TZ
        if(ms>tMs+span*.6)break
        tick(ms,m%skip===0,m%12?pad2(m%12+1)+tr('月',''):String(year+Math.floor(m/12)))
      }
    }else{
      const step=[1,2,5,10,15,30,60,120,180,360,720,1440,2880,7200,14400,21600,43200]
        .map(m=>m*60000).find(d=>d*px>=60)||30*DAY
      const sub=step/6
      const origin=Math.floor((tMs+TZ-span*.55)/sub)
      for(let k=origin;k*sub<tMs+TZ+span*.55;k++){
        const d=new Date(k*sub),time=pad2(d.getUTCHours())+':'+pad2(d.getUTCMinutes())
        const date=pad2(d.getUTCMonth()+1)+'.'+pad2(d.getUTCDate())
        tick(k*sub-TZ,k%6===0,step>=DAY||time==='00:00'?date:time,k%3===0)
      }
    }

    // 两端渐隐：只淡化标尺层，不波及中央锚点。
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    const fade = Math.min(W * 0.45, clamp(W * 0.095, 28, 110));
    if (fade > 0.5) {
      // 渐变坐标是 CSS 像素，断点归一化至 0..1。
      const mask = ctx.createLinearGradient(0, 0, W, 0);
      mask.addColorStop((0)/W, 'rgba(0,0,0,0)');
      mask.addColorStop((fade * 0.35)/W, 'rgba(0,0,0,0.22)');
      mask.addColorStop((fade * 0.68)/W, 'rgba(0,0,0,0.68)');
      mask.addColorStop((fade)/W, 'rgba(0,0,0,1)');
      mask.addColorStop((W - fade)/W, 'rgba(0,0,0,1)');
      mask.addColorStop((W - fade * 0.68)/W, 'rgba(0,0,0,0.68)');
      mask.addColorStop((W - fade * 0.35)/W, 'rgba(0,0,0,0.22)');
      mask.addColorStop((W)/W, 'rgba(0,0,0,0)');
      ctx.save();
      ctx.globalCompositeOperation = 'destination-in';
      ctx.fillStyle = mask;
      ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    let prior=-20
    for(const {t,d} of records){
      const x=cx+shift+(t-tMs)*W/span
      if(x<0||x>W||t>nowMs||x-prior<8)continue
      prior=x
      ctx.globalAlpha=1
      ctx.fillStyle=closed.has(d)?'#525869':seen.has(d)?'#efefff':'#71ccff'
      ctx.save()
      ctx.shadowColor=ctx.fillStyle
      ctx.shadowBlur=8
      if(seen.has(d))ctx.fillText('✦',x,H*.15+3)
      else{ctx.beginPath();ctx.arc(x,H*.15,3.3,0,Math.PI*2);ctx.fill()}
      ctx.restore()
    }
    // ---------- 固定中央锚点 ----------
    ctx.globalCompositeOperation = 'source-over';

    // 中心白细线：约 0.2h → 0.65h。
    const hairTop = Math.round(H * 0.2 * dpr);
    const hairBottom = Math.round(H * 0.65 * dpr);
    const hairLeft = Math.round(pw / 2 - lineDev);
    ctx.globalAlpha = ALPHA.hair;
    ctx.fillStyle = INK.hair;
    ctx.shadowBlur=6
    ctx.shadowColor='#ffca8080'
    ctx.fillRect(hairLeft / dpr, hairTop / dpr, 2 * lineCss, (hairBottom - hairTop) / dpr);

    ctx.shadowBlur=0
    // 朝下的细三角形，位于中心线上方。
    const hairTopCss = hairTop / dpr;
    const triHeight = clamp(H * 0.05, 5, 7.8);
    const triGap = Math.max(2.5, H * 0.02);
    const triBase = Math.max(1.5, hairTopCss - triGap - triHeight);
    const triTip = triBase + triHeight;
    const triHalf = clamp(H * 0.026, 2.8, 4.2);
    const anchorX = (hairLeft + lineDev) / dpr;
    ctx.globalAlpha = ALPHA.triangle;
    ctx.fillStyle = INK.white;
    ctx.beginPath();
    ctx.moveTo(anchorX - triHalf, triBase);
    ctx.lineTo(anchorX + triHalf, triBase);
    ctx.lineTo(anchorX, triTip > hairTopCss - 1.5 ? hairTopCss - 1.5 : triTip);
    ctx.closePath();
    ctx.fill();

    ctx.globalAlpha = 1;
  }
}
