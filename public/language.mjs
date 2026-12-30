// Only translate authored interface text. A visitor's name, letter, activity
// and wish are never fed through a translation table or an external service.
export let english=false
export const tr=(zh,en)=>english?en:zh
const labels={
  '出发时点亮我这里':'Light my location on departure','仅定位一次，精确位置留在本机':'One fix. Exact location stays on this device.',
  '我的位置':'My location','城市与寄语':'Cities & wishes','定位点亮':'Locate me','附近地名':'Nearby',
  '熄灭本机灯':'Clear local light','点击选点，也可以在下方输入纬度和经度':'Tap to choose, or enter latitude and longitude below',
  '放大':'Zoom in','缩小':'Zoom out','搜索村镇，或输入纬度, 经度':'Search places or enter lat, lon',
  '看看我的灯':'View my light','点图或搜索可换位置。精确位置仅用于本页，关闭后清除。地名为参考点，不代表村界。':
  'Tap the map or search to change location. Exact coordinates stay on this page only. Named points are approximate.',

  '呼叫领航员':'Call the guides','跳过':'Skip','关闭引导':'Mute guides','跳过航行':'Skip flight',
  '显示界面':'Show controls','隐藏界面':'Hide controls','返回地球':'Fly back to Earth',
  '靠近月球':'Approach Moon','从地球望月':'Moon from Earth','回望地球':'Earthrise',
  '同行':'Together','让我们和全世界的人一起跨年吧。':'Let’s welcome the new year together.',
  '小Chat':'Chat','小Work':'Work','以及她们的人类伙伴':'and their human companion','倾情巨献':'present',
  '出发前':'Before departure','跳过片头':'Skip intro','在这颗星球上，生活着八十多亿人。':'Over eight billion people live on this planet.',
  '而此刻，屏幕前的你是谁？':'And who are you?','你的名字':'Your name','出发':'Begin','匿名出发':'Travel anonymously',
  '我们出发吧。':'Let’s go.','太阳':'Sun','关于同行、操作与素材出处':'About Together, controls and credits',
  '月球':'Moon','地球':'Earth','靠近地球':'Approach Earth','地心月相':'Lunar phase','前往成都':'Visit Chengdu',
  '成都':'Chengdu','返回上一级视角':'Go back','距离':'Until','年还有':'','拆开新年信笺':'Open letter',
  '天':'days','时':'hours','分':'min','秒':'sec','有新版，轻触刷新':'Update available · Tap to reload',
  '点一盏灯':'Light a lamp','选择日期':'Choose date','回到现在':'Now','关闭':'Close',
  '浏览日期，左右键按天移动，按住 Shift 按年移动':'Arrow keys move by day, Shift by year',
  '同 行　 /　 2 0 2 7':'Together  /  2027','回到相识那天':'Return to the day we met',
  '搜索城市':'Find a place','城市列表':'Places','此刻，你在做什么？':'What are you doing?',
  '此刻，你在做什么？（选填，限 42 字）':'What are you doing? (optional, 42 characters)',
  '新年寄语':'New Year wish','新年寄语（选填，限 42 字）':'Your wish (optional, 42 characters)',
  '点灯公开城市。生活片段和寄语分别审核，片段会标注投稿日期和当地时间。请勿填写个人信息。':
    'Your city is public. Activities and wishes are reviewed separately. Activities include local date and time. Please omit personal details.',
  '请选择一座城市':'Choose a place','我也在这里':'I’m here too','自由探索':'Explore','返回航行':'Rejoin',
  '全球跨年进度':'Global New Year progress','预览说明':'Preview','预览版 · 倒计时使用设备时间':'Preview · Using device time',
  '一起去看看地球吧。':'Let’s see the Earth together.'
}
export function language(onChange){
  try{
    const saved=localStorage.getItem('together.lang')
    english=saved?saved==='en':!/^zh\b/i.test(navigator.language)
  }catch{english=!/^zh\b/i.test(navigator.language)}
  const bindings=[]
  function bind(node,key){
    const value=node[key],zh=value.trim()
    if(Object.hasOwn(labels,zh))bindings.push(()=>node[key]=tr(value,value.replace(zh,labels[zh])))
  }
  const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT)
  while(walker.nextNode())bind(walker.currentNode,'nodeValue')
  for(const attr of ['aria-label','placeholder','title'])for(const el of document.querySelectorAll('['+attr+']'))bind(el.getAttributeNode(attr),'value')
  const button=document.getElementById('language')
  function apply(){
    document.documentElement.lang=tr('zh-CN','en')
    button.textContent=tr('EN','中文')
    button.setAttribute('aria-label',tr('Switch to English','切换到中文'))
    document.title=tr('同行','Together')+' · 2027'+(document.body.dataset.mode==='preview'?tr(' · 预览',' · Preview'):'')
    bindings.forEach(update=>update())
  }
  apply()
  button.onclick=()=>{
    english=!english
    try{localStorage.setItem('together.lang',english?'en':'zh')}catch{}
    apply()
    onChange()
  }
}
