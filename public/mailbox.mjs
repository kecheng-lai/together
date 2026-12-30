import { english, tr } from './language.mjs?v=camp1';
import { cities, cityName } from './cities.mjs?v=camp1';
import { areaId, areaCenter, distanceKm, validPoint } from './geo.mjs';
import { floatingPosts } from './sky-posts.mjs';

const $ = id => document.getElementById(id);
const menus = {
  globe: ['大家的留言', 'Explore'], mine: ['我的留言', 'My posts'],
  received: ['收到的回应', 'Received'], sent: ['我发出的回应', 'Sent'],
};
function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}
function button(label, click, className) {
  const node = element('button', label, className);
  node.type = 'button';
  node.onclick = click;
  return node;
}
const key = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2,'0')).join('');

export function mailbox(api, lens, visit) {
  const modal = $('mailbox'), open = $('openMail'), badge = open.querySelector('b');
  const list = $('mailList'), tabs = $('mailTabs'), status = $('mailStatus');
  const form = $('compose'), text = $('postText'), place = $('postPlace'), visibility = $('postVisibility');
  let box = 'globe', offset = 0, parent = '', returnTo, sending = false;
  let generation = 0, refreshId = 0, unread = 0, requestKey, choices, replyTarget;
  const tabNodes = {};
  lens.drawMail = floatingPosts(lens, id => openThread(id));

  function indicators() {
    badge.hidden = unread === 0;
    badge.textContent = unread > 99 ? '99+' : String(unread);
    open.querySelector('span').textContent = tr('信箱', 'Mail');
    open.setAttribute('aria-label', tr('信箱，未读 ', 'Mailbox, unread ') + unread);
    $('writeHere').textContent = tr('在这里写留言', 'Post from here');
    for (const [name, labels] of Object.entries(menus)) {
      tabNodes[name].textContent = tr(...labels) + (name === 'received' && unread ? ' · ' + unread : '');
    }
  }
  for (const name of Object.keys(menus)) {
    tabNodes[name] = button('', () => navigate(name));
    tabs.append(tabNodes[name]);
  }

  async function refresh() {
    if (document.hidden) return;
    const serial = ++refreshId;
    try {
      const data = await api('mail?box=sky');
      if (serial !== refreshId) return;
      const hasNew = data.unread > unread;
      lens.mailFeed = data;
      unread = data.unread;
      indicators();
      if (hasNew && modal.open && box === 'received' && !offset && modal.scrollTop < 10) navigate('received');
      return data;
    } catch { /* Keep the previous inbox indicator on transient read failures. */ }
  }

  function describe(row) {
    return cityName(row.label, english).replace(/^区域 /, tr('区域 ', 'Area '));
  }
  function rowNode(row, original = false) {
    const article = element('section', '', 'postItem' + (row.unread ? ' unread' : ''));
    const meta = element('div', '', 'postMeta');
    if (validPoint(row)) meta.append(button(describe(row), () => {
      if (row.unread) markRead(row.id);
      modal.close();
      visit(row);
    }, 'postPlace'));
    else meta.append(element('span', tr('未附地点', 'No location')));
    if (row.mine) meta.append(element('span', tr('我', 'Me')));
    if (row.private) meta.append(element('span', tr('私密回应', 'Private'), 'privacyMark'));
    if (row.approved === 0) meta.append(element('span', tr('待审核', 'Pending')));
    const time = element('time', new Date(row.at).toLocaleString(english ? 'en-GB' : 'zh-CN',
      { month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' }));
    meta.append(time);
    article.append(meta);
    if (row.original && !parent) article.append(element('blockquote', row.original));
    article.append(element('p', row.body));
    const controls = element('div', '', 'postActions');
    const action = row.mine ? 'delete' : 'report';
    const title = row.mine ? tr('删除', 'Delete') : tr('举报', 'Report');
    controls.append(button(title, async () => {
      if (!confirm(row.mine ? tr('删除后无法恢复，确定删除？','Delete permanently?') :
        tr('将这条内容提交给审核员？','Report this content for review?'))) return;
      const current = generation;
      try {
        await api('mail', { action, id: row.id });
        if (current !== generation) return;
        if (action === 'report') status.textContent = tr('已提交举报。','Reported.');
        else {
          if (lens.focus?.mail && lens.focus.p.id === row.id) lens.unfocus();
          if (original) navigate('mine');
          else navigate(box,offset,parent);
          refresh();
        }
      } catch { if (current === generation) status.textContent = failure(); }
    }, 'secondary'));
    if (!parent && row.approved === 1) {
      const caption = row.parent ? tr('查看对话', 'Discussion') :
        tr('回应','Reply') + (row.replies ? ' · ' + row.replies : '');
      controls.append(button(caption, () => openThread(row.parent || row.id, row.unread ? row.id : null)));
    }
    if (row.unread) {
      const read = button(tr('标为已读','Mark read'), () => markRead(row.id,article,read));
      controls.append(read);
    }
    article.append(controls);
    return article;
  }

  async function markRead(id, article, control) {
    if (control) control.disabled = true;
    try {
      await api('mail',{ action:'read', id });
      if (article) {
        article.classList.remove('unread');
        control.remove();
      }
      await refresh();
    } catch (error) {
      if (control) control.disabled = false;
      status.textContent = failure(error);
    }
  }

  function failure(error) {
    if (error?.message === '429') return tr('操作太频繁，请稍后重试。','Please wait before trying again.');
    if (error?.message === '404') return tr('留言已不可用。','This post is no longer available.');
    if (error?.message === '403') return tr('请允许本站使用 Cookie 后重试。','Allow cookies on this site and retry.');
    if (error?.message === '400') return tr('请检查地点、字数和特殊字符。','Check the place, length and special characters.');
    return tr('暂时无法连接，请重试。','Could not connect. Try again.');
  }

  function updateForm() {
    const personal = !visibility.hidden && visibility.value === 'private';
    const count = [...text.value].length;
    $('wordCount').textContent = count + ' / 80';
    $('postSend').disabled = sending || !text.value.trim() || count > 80 || (!parent && !place.value);
    $('postSend').textContent = sending ? tr('提交中…','Sending…') : personal ? tr('私密回应','Send privately') :
      parent ? tr('公开回应','Reply publicly') : tr('公开留言','Post publicly');
    const scope = personal ? tr('仅你、原留言作者和审核人员可见。','Only you, the original author and moderators can read this.') :
      tr('审核通过后所有人可见。','Public after moderation.');
    $('mailPrivacy').textContent = scope + (place.value ?
      tr('所选地点随文字一起显示，与区域灯分开保存。','The place stays with this message independently of any light.') : '') +
      tr('请勿填写个人信息。',' Please omit personal details.');
  }

  function compose(root, useLocal) {
    form.hidden = false;
    text.value = '';
    text.placeholder = root?.mine ? tr('在自己的留言下公开补充…','Add a public comment to your post…') : parent ? tr('写给原留言作者…','Write to the original author…') :
      tr('在这个地方，留下一句话…','Leave a few words here…');
    text.setAttribute('aria-label', text.placeholder);
    place.setAttribute('aria-label',tr('附上地点','Attach a place'));
    place.replaceChildren(new Option(parent ? tr('不附地点','No location') : tr('选择留言地点','Choose a place'),''));
    choices = new Map();
    function add(id,name,point) {
      place.add(new Option(name,id));
      choices.set(id, point);
    }
    const p = lens.localLight;
    if (p) {
      const id = p.id || areaId(p);
      const point = p.id ? p : areaCenter(id);
      const name = p.id ? p.region + ' · ' + p.name :
        tr('我的大致区域 ','My area ') + point.lat + ', ' + point.lon;
      add(id,name,point);
      if (useLocal) place.value = id;
    }
    for (const city of cities) add('c:' + city.city,cityName(city.city,english),city);
    visibility.value = 'public';
    visibility.hidden = !root || !root.addressable || !!root.mine;
    visibility.setAttribute('aria-label',tr('回应可见范围','Who can see your reply'));
    visibility.options[0].textContent = tr('公开','Public');
    visibility.options[1].textContent = tr('仅对方可见','Private');
    requestKey = key();
    updateForm();
  }
  form.oninput = () => { requestKey = key(); updateForm(); };
  form.onchange = updateForm;
  form.onsubmit = async event => {
    event.preventDefault();
    if (sending || $('postSend').disabled) return;
    const data = { action:'send', key:requestKey, place:place.value, parent,
      visibility:visibility.value, text:text.value.trim() };
    const from = choices.get(place.value), to = replyTarget;
    const fromName = place.selectedOptions[0].textContent;
    const version = generation;
    sending = true;
    status.textContent = '';
    text.readOnly = place.disabled = visibility.disabled = true;
    updateForm();
    try {
      await api('mail',data);
      refresh();
      if (version !== generation) return;
      text.value = '';
      const reply = !!data.parent;
      await navigate(reply ? 'sent' : 'mine');
      if (generation !== version + 1 || !modal.open) return;
      status.textContent = tr('已提交，审核通过后展示。','Sent for moderation.');
      if (from && reply && validPoint(to)) {
        const km = Math.round(distanceKm(from,to));
        status.textContent += tr(' 两地相距约 ',' About ') + km + ' km' + tr('。',' apart.');
        const route = element('div', '', 'replyRoute');
        route.append(element('span',fromName),element('i'),element('span',describe(to)));
        status.append(route);
      }
    } catch (error) {
      if (version === generation) status.textContent = failure(error);
    } finally {
      sending = false;
      text.readOnly = place.disabled = visibility.disabled = false;
      updateForm();
    }
  };

  function openThread(id, readId) {
    returnTo = modal.open ? { box, offset } : { box:'globe', offset:0 };
    navigate('thread',0,id,false,readId);
  }
  async function navigate(next, start = 0, thread = '', useLocal = false, readId = null) {
    if (sending && text.value) return;
    const version = ++generation;
    const pagingThread = !!thread && parent === thread && modal.open && !form.hidden;
    box = next;
    offset = start;
    parent = thread;
    const writing = box === 'write';
    if (!thread) replyTarget = null;
    if (!modal.open) {
      document.body.style.touchAction = 'auto';
      modal.showModal();
    }
    modal.scrollTop = 0;
    $('mailHeading').textContent = writing ? tr('写留言','Write') : parent ? tr('回应','Discussion') : tr('信箱','Mailbox');
    $('mailBack').hidden = !writing && !parent;
    $('newPost').hidden = tabs.hidden = writing || !!parent;
    for (const name in tabNodes) tabNodes[name].setAttribute('aria-pressed',String(name === box));
    list.replaceChildren();
    $('mailPaging').hidden = form.hidden = true;
    status.textContent = '';
    if (writing) { compose(null,useLocal); return; }
    status.textContent = tr('读取中…','Loading…');
    try {
      if (readId) {
        await markRead(readId);
        if (version !== generation) return;
      }
      const params = new URLSearchParams({ box, offset, id:parent });
      const data = await api('mail?' + params);
      if (generation !== version) return;
      status.textContent = '';
      if (data.root) {
        replyTarget = data.root;
        list.append(rowNode(data.root,true));
        if (pagingThread) form.hidden = false;
        else compose(data.root,false);
      }
      if (!data.items.length && !parent) status.textContent = tr('这里还没有留言。','Nothing here yet.');
      for (const row of data.items) list.append(rowNode(row));
      $('mailPaging').hidden = !offset && !data.more;
      $('mailPrev').disabled = !offset;
      $('mailNext').disabled = !data.more;
      if (box === 'globe') { unread = data.unread; indicators(); }
    } catch (error) { if (generation === version) status.textContent = failure(error); }
  }
  const step = () => box === 'globe' ? 120 : 40;
  $('mailPrev').onclick = () => navigate(box,offset-step(),parent);
  $('mailNext').onclick = () => navigate(box,offset+step(),parent);
  $('mailBack').onclick = () => navigate(returnTo?.box || 'globe',returnTo?.offset || 0);
  $('newPost').onclick = () => { returnTo = { box, offset }; navigate('write'); };
  $('writeHere').onclick = () => {
    $('lantern').close();
    returnTo = { box:'mine', offset:0 };
    navigate('write',0,'',true);
  };
  open.onclick = () => navigate(unread ? 'received' : 'globe');
  $('mailClose').onclick = () => modal.close();
  modal.onclose = () => {
    generation++;
    list.replaceChildren();
    status.textContent = '';
    text.value = '';
    replyTarget = null;
    document.body.style.touchAction = 'none';
  };
  function relabel() {
    indicators();
    $('newPost').textContent = tr('写留言','New post');
    $('mailClose').setAttribute('aria-label', tr('关闭','Close'));
    $('mailBack').setAttribute('aria-label',tr('返回','Back'));
    $('mailPrev').textContent = tr('上一页','Previous');
    $('mailNext').textContent = tr('下一页','Next');
    $('mailFoot').textContent = tr('匿名信箱只在当前浏览器可用。共用浏览器的人也能查看，清除 Cookie 后无法找回。',
      'Anonymous mailbox for this browser. Anyone using this profile has access. Clearing cookies loses access.');
  }
  return {
    relabel,
    start() {
      relabel();
      open.hidden = false;
      refresh();
      setInterval(refresh,20000);
      document.addEventListener('visibilitychange',refresh);
      window.addEventListener('online',refresh);
      window.addEventListener('pageshow',refresh);
    },
  };
}
