import { tr } from './language.mjs?v=camp1';
import { areaCenter, areaId, validPoint } from './geo.mjs';
import { placeMap } from './place-map.mjs';

const $ = id => document.getElementById(id);
const coordinates = p => p.lat.toFixed(4) + ', ' + p.lon.toFixed(4);
const label = p => p.region + ' · ' + p.name;
const storageKey = 'together.presence.2027';

export function parseCoordinates(text) {
  const parts = text.trim().split(/\s*[,，]\s*|\s+/);
  if (parts.length !== 2 || !parts.every(x => /^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(x))) return null;
  const point = { lat: Number(parts[0]), lon: Number(parts[1]) };
  return validPoint(point) ? point : null;
}

export function locationLights({ api, lens, preview, focus }) {
  const modal = $('lantern'), panel = $('herePanel'), results = $('placeResults');
  const query = $('placeQuery'), publish = $('publishHere');
  let selected = null, map, worker, searchId = 0, searchTimer, request = 0, timeout;
  let pending = false, message, publishing = false, notice, receipt, autoFocus = false;
  let lastRead = 0, readId = 0;
  // No coordinates, place names or identity are persisted. Keep only a
  // revocation capability for this tab, even if a POST response is lost.
  if (!preview) {
    try { receipt = JSON.parse(sessionStorage.getItem(storageKey)); } catch {}
    if (!receipt || !/^[a-f0-9]{32}$/.test(receipt.key) || !(receipt.until > Date.now())) receipt = null;
  }

  function render() {
    $('locateHere').textContent = pending ? tr('取消定位', 'Cancel') : tr('定位点亮', 'Locate me');
    $('clearHere').hidden = !selected;
    $('writeHere').hidden = preview || !selected;
    $('nearby').disabled = $('seeHere').disabled = !selected;
    const status = selected?.id ? label(selected) : selected?.accuracy != null ?
      tr('我的位置', 'My location') + ' · ±' + Math.ceil(selected.accuracy) + ' m' : tr('手选位置', 'Selected point');
    $('hereStatus').textContent = pending ? tr('正在获取位置…', 'Locating…') : message ? tr(...message) :
      selected ? status + ' · ' + coordinates(selected) : tr('定位一次，或在图上点选。', 'Locate once or tap the map.');
    $('light').toggleAttribute('data-lit', !!selected);
    $('light').textContent = pending ? tr('定位中…', 'Locating…') : selected ?
      tr('我的灯', 'My light') : tr('点一盏灯', 'Light a lamp');
    $('publishPanel').hidden = preview || !(receipt || selected || notice);
    publish.hidden = !(receipt || selected);
    publish.disabled = publishing || (!selected && !receipt);
    publish.textContent = receipt ? tr('撤回分享', 'Withdraw') : selected?.id ?
      tr('为这个地方公开点灯', 'Light this named place publicly') : tr('分享区域灯光', 'Share a regional light');
    let info = '';
    if (receipt) info = tr('本标签页可撤回。换位置或熄灭本机灯不会撤回分享。', 'Withdraw in this tab. Moving or clearing the local light does not withdraw it.');
    else if (selected) info = selected.id ?
      tr('公开所选地名与代表点，24 小时内可见。', 'Share this public place and its representative point for up to 24 hours.') :
      tr('只分享 0.5° 网格，中心约为 ', 'Only a 0.5° area, centered near ') + coordinates(areaCenter(areaId(selected))) +
      tr('。24 小时内可见。', '. Visible for up to 24 hours.');
    $('publishNote').textContent = (notice ? tr(...notice) + ' ' : '') + info;
    const count = lens.regions?.length;
    $('areaSummary').textContent = count ?
      tr('共享灯光 · ' + count + ' 处', 'Shared lights · ' + count + ' places') : tr('本机点灯', 'Local light');
  }

  function switchTab(here) {
    panel.hidden = !here;
    $('sendLight').hidden = here;
    $('hereTab').setAttribute('aria-pressed', String(here));
    $('cityTab').setAttribute('aria-pressed', String(!here));
    if (here && !map) {
      map = placeMap($('placeMap'), p => select(p));
      map.select(selected, selected ? 8 : 1);
      map.publicLights(lens.regions || []);
    }
    if (!here) { cancel(); clearSearch(); query.value = ''; }
    modal.dataset.location = String(here);
    render();
  }
  $('lampModes').hidden = preview;
  $('hereTab').onclick = () => switchTab(true);
  $('cityTab').onclick = () => switchTab(false);
  modal.addEventListener('close', () => {
    cancel();
    clearSearch();
    query.value = '';
    render();
  });

  function clearSearch() {
    clearTimeout(searchTimer);
    searchId++;
    results.replaceChildren();
    $('searchNote').textContent = '';
  }
  function cancel() {
    request++;
    clearTimeout(timeout);
    pending = false;
  }
  function select(point, level) {
    cancel();
    clearSearch();
    query.value = '';
    message = notice = null;
    autoFocus = false;
    selected = point;
    if (!point) lens.story?.clearLocal();
    lens.localLight = point ? { ...point, steady: true, local: true, start: performance.now() - 500 } : null;
    if (lens.focus?.local) lens.unfocus();
    lens.revision++;
    map?.select(point, level);
    render();
  }
  $('clearHere').onclick = () => select(null);
  $('mapPlus').onclick = () => map.zoom(2);
  $('mapMinus').onclick = () => map.zoom(.5);
  $('seeHere').onclick = () => {
    modal.close();
    if (selected) { focus(selected); lens.story?.lit(selected); }
  };

  function locate(departing = false) {
    if (pending) { cancel(); render(); return; }
    message = null;
    clearSearch();
    query.value = '';
    const token = ++request;
    pending = true;
    render();
    function fail(error) {
      if (token !== request) return;
      cancel();
      message = error?.code === 1 ?
        ['定位未获授权，可搜索地名或点图。', 'Permission denied. Search or tap the map.'] :
        ['定位不可用，可重试、搜索地名或点图。', 'Location unavailable. Retry, search or tap the map.'];
      render();
      if (departing && !lens.touring && !lens.showing && !lens.lunar && !document.querySelector('dialog[open]')) $('light').click();
    }
    timeout = setTimeout(fail, 12000);
    try {
      navigator.geolocation.getCurrentPosition(({ coords }) => {
        if (token !== request) return;
        const point = { lat: coords.latitude, lon: coords.longitude, accuracy: coords.accuracy };
        if (!validPoint(point) || !Number.isFinite(point.accuracy) || point.accuracy < 0) return fail();
        select(point, 8);
        if (departing) lens.story?.lit(point);
        autoFocus = departing && !modal.open && lens.z === 0;
      }, fail, { timeout: 8000, maximumAge: 60000, enableHighAccuracy: !departing });
    } catch { fail(); }
  }
  $('locateHere').onclick = () => locate();

  function showResults({ seq, items, total, error }) {
    if (seq !== searchId) return;
    const note = $('searchNote');
    if (error) {
      note.textContent = tr('地名库暂不可用，仍可定位或输入坐标。', 'Search unavailable. Locate or enter coordinates.');
      return;
    }
    results.replaceChildren();
    note.textContent = !total ? tr('未收录，可点图或输入坐标。', 'No match. Tap the map or enter coordinates.') :
      total > items.length ? tr('仅显示前 30 条，请加省市名缩小范围。', 'First 30 only. Add a region to narrow results.') :
      tr('请核对地区和坐标后选择。', 'Check the region and coordinates before choosing.');
    if (!query.value.trim()) map.nearby(items);
    for (const p of items) {
      const button = document.createElement('button'), detail = document.createElement('span');
      button.type = 'button';
      button.textContent = p.id ? label(p) : tr('点亮坐标', 'Use point');
      detail.textContent = (selected && p.km != null ? p.km.toFixed(1) + ' km · ' : '') + coordinates(p);
      button.append(detail);
      button.onclick = () => {
        select(p, 8);
        modal.scrollTop = 0;
      };
      results.append(button);
    }
  }
  function search(text) {
    const seq = searchId;
    const point = parseCoordinates(text);
    if (point) return showResults({ seq, items: [point], total: 1 });
    if (text && text.length < 2) {
      $('searchNote').textContent = tr('请至少输入两个字。', 'Enter at least two characters.');
      return;
    }
    if (text && /^[0-9.,，+\s-]+$/.test(text)) {
      $('searchNote').textContent = tr('请输入纬度（−90 至 90），经度（−180 至 180）。', 'Use latitude (−90 to 90), longitude (−180 to 180).');
      return;
    }
    $('searchNote').textContent = tr('正在本机查找，首次加载约 7 MB…', 'Searching on device. First download ~7 MB…');
    try {
      if (!worker) {
        worker = new Worker(new URL('./place-search.mjs', import.meta.url), { type: 'module' });
        worker.onmessage = e => showResults(e.data);
        worker.onerror = () => {
          worker.terminate();
          worker = null;
          showResults({ seq: searchId, error: true });
        };
      }
      worker.postMessage({ seq, query: text, center: selected });
    } catch { showResults({ seq, error: true }); }
  }
  query.oninput = () => {
    clearSearch();
    const text = query.value.trim();
    if (text) {
      if (pending) { cancel(); render(); }
      searchTimer = setTimeout(() => search(text), 300);
    }
  };
  $('nearby').onclick = () => {
    query.value = '';
    clearSearch();
    map.select(selected, 2048);
    search('');
  };

  async function refresh() {
    if (preview || document.hidden) return;
    const id = ++readId;
    try {
      const { places } = await api('presence');
      if (id !== readId || !Array.isArray(places)) return;
      lastRead = performance.now();
      lens.regions = places.filter(validPoint);
      map?.publicLights(lens.regions);
      render();
      lens.revision++;
    } catch { /* The private light works even when sharing is unavailable. */ }
  }
  function saveReceipt(value) {
    receipt = value;
    try {
      if (value) sessionStorage.setItem(storageKey, JSON.stringify(value));
      else sessionStorage.removeItem(storageKey);
    } catch { /* Memory-only revocation remains available in this page. */ }
  }
  publish.onclick = async () => {
    if (preview || publishing || !(receipt || selected)) return;
    const undo = !!receipt;
    if (!undo && !confirm($('publishNote').textContent + '\n' +
      (selected.id ? label(selected) + '\n' : '') + tr('确认向所有访客公开？', 'Share with all visitors?'))) return;
    const place = undo ? '' : selected.id || areaId(selected);
    const key = receipt?.key || Array.from(crypto.getRandomValues(new Uint8Array(16)), x => x.toString(16).padStart(2, '0')).join('');
    publishing = true;
    notice = null;
    if (!undo) saveReceipt({ key, until: Date.now() + 86400000 });
    render();
    try {
      await api('presence', { place, key });
      if (undo) saveReceipt(null);
      notice = undo ? ['已撤回。', 'Withdrawn.'] : ['已分享，下一分钟开始展示。', 'Shared from the next minute.'];
      refresh();
    } catch (error) {
      const rejected = ['400', '403', '404', '429'].includes(error.message);
      if (!undo && rejected) saveReceipt(null);
      notice = rejected ? ['请求未通过，请稍后重试。', 'Request rejected. Try again later.'] :
        ['未收到确认，请尝试撤回。', 'No confirmation. Try withdrawing.'];
    } finally { publishing = false; render(); }
  };

  return {
    start() {
      if ($('lightHere').checked) {
        switchTab(true);
        locate(true);
      } else if (preview || receipt) switchTab(true);
      if (preview) return;
      refresh();
      setInterval(() => {
        if (receipt && Date.now() > receipt.until) { saveReceipt(null); notice = null; render(); }
        if (lastRead && performance.now() - lastRead > 65000) {
          lens.regions = [];
          map?.publicLights([]);
          lastRead = 0;
          render();
        }
        refresh();
      }, 20000);
      document.addEventListener('visibilitychange', refresh);
      window.addEventListener('online', refresh);
      window.addEventListener('pageshow', refresh);
    },
    tick() {
      if (!autoFocus || !lens.base) return;
      autoFocus = false;
      if (!lens.touring && !lens.lunar && lens.z === 0 && !document.querySelector('dialog[open]')) focus(selected);
    },
    render,
  };
}
