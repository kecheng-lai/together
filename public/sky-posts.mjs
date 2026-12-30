import { projectPoint, ease } from './camera.mjs';
import { cityName } from './cities.mjs?v=camp1';
import { tr, english } from './language.mjs?v=camp1';

export function postCapacity(total, width) {
  if (!total) return 0;
  const tier = [5,20,50,100,500,1000,Infinity].findIndex(max => total <= max);
  return Math.min(total, (width < 720 ? [1,2,3,4,5,6,8] : [2,3,5,7,10,14,20])[tier]);
}

export function postSlot(x, y, w, h, width, height, used) {
  const left = Math.max(8,Math.min(w - width - 8,x - width / 2));
  for (const [dx,dy] of [[0,-height-43],[0,43],[width*.6,-height-18],[-width*.6,-height-18],
    [width*.75,24],[-width*.75,24],[0,-height-118],[0,118]]) {
    const a = left + dx, b = y + dy;
    if (a < 6 || a+width > w-6 || b < 76 || b+height > h-106) continue;
    if (used.some(r => a < r.right+5 && a+width > r.left-5 && b < r.bottom+6 && b+height > r.top-6)) continue;
    return { left:a, top:b, right:a+width, bottom:b+height };
  }
}

export function floatingPosts(lens, open) {
  const root = document.getElementById('floatingPosts');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const active = new Map(), recent = new Map();
  let next = 0, last = -Infinity;
  function remove(id) {
    active.get(id).node.remove();
    active.delete(id);
  }
  function add(item, x, y, frame) {
    const { w,h,ms } = frame;
    const node = document.createElement('button');
    node.className = 'skyPost';
    node.style.opacity = '0';
    const label = document.createElement('small'), line = document.createElement('span');
    const connector = document.createElement('i');
    const name = cityName(item.label,english).replace(/^区域 /,tr('区域 ','Area '));
    const clock = new Date(item.at).toLocaleString(english ? 'en-GB' : 'zh-CN',
      { month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit' });
    label.textContent = name + ' · ' + clock + (item.replies ? '  ↩ ' + item.replies : '');
    line.textContent = item.body;
    node.style.width = Math.min(w*.65,248) + 'px';
    node.append(label,line,connector);
    root.append(node);
    const used = [...active.values()].map(x => x.rect);
    for (const el of document.querySelectorAll('#labels button:not([hidden]),#pin,#phase,#locate,#radio,#openMail,#moonTarget')) {
      const r = el.getBoundingClientRect();
      if (r.width) used.push(r);
    }
    const width = node.offsetWidth, height = node.offsetHeight;
    const rect = postSlot(x,y,w,h,width,height,used);
    if (!rect) { node.remove(); return false; }
    const endX = Math.min(rect.right-18, Math.max(rect.left+18,x));
    const endY = rect.bottom < y ? rect.bottom-3 : rect.top+3;
    Object.assign(node.style, { left:rect.left+'px', top:rect.top+'px' });
    node.onclick = () => open(item.id);
    active.set(item.id, { item, node, connector, rect, endX,endY, start:ms, x,y,
      duration:Math.min(16000,8000 + [...item.body].length*125) });
    recent.set(item.id,ms+30000);
    return true;
  }

  return frame => {
    const { view, px, py, diameter, w, ms, z } = frame;
    const feed = lens.mailFeed;
    const enabled = z === 1 && lens.live && !lens.busy && !lens.touring && !lens.lunar && feed?.items.length;
    if (!enabled) {
      if (active.size) {
        for (const id of active.keys()) { recent.delete(id); remove(id); }
      }
      lens.floating = false;
      return;
    }
    if (ms-last < 40) return;
    last = ms;
    const project = item => {
      const dot = projectPoint(item, view);
      return { x:px+dot.x*diameter/2, y:py-dot.y*diameter/2, visible:dot.z>.13 };
    };
    for (const [id,light] of active) {
      const { node, item, connector, rect, endX, endY, duration } = light;
      const { x,y,visible } = project(item);
      const age = ms-light.start;
      const held = node.matches(':hover,:focus-visible');
      if (!visible || !feed.items.some(p => p.id === id) || (age > duration && !held) ||
          Math.hypot(light.x-x,light.y-y)>65) {
        remove(id);
        continue;
      }
      const k = reduced ? 1 : ease(age/1050);
      const dx = (x-endX)*(1-k), dy = (y-endY)*(1-k);
      node.style.transform = 'translate('+dx+'px,'+dy+'px)';
      node.style.opacity = reduced || held ? 1 : k*ease((duration-age)/1100);
      Object.assign(connector.style, { left:(x-rect.left-dx)+'px',top:(y-rect.top-dy)+'px',
        width:Math.hypot(endX-x,endY-y)*k+'px', transform:'rotate('+Math.atan2(endY-y,endX-x)+'rad)' });
    }
    const limit = postCapacity(feed.total,w);
    if (ms >= next && active.size < limit) {
      for (const [id,until] of recent) if (until <= ms) recent.delete(id);
      // Prefer different places before showing another message from a busy city.
      const occupied = new Set([...active.values()].map(a => a.item.label));
      const pool = feed.items.filter(p => !recent.has(p.id) && !active.has(p.id));
      pool.sort((a,b) => Number(occupied.has(a.label)) - Number(occupied.has(b.label)));
      let attempts = 0;
      for (const item of pool) {
        const {x,y,visible} = project(item);
        if (!visible) continue;
        if (add(item,x,y,frame) || ++attempts >= 6) break;
      }
      next = ms + Math.max(420, 2600 / limit);
    }
    lens.floating = !!active.size;
  };
}
