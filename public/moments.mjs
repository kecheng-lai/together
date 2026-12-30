import {english,tr} from './language.mjs?v=camp1'
import {scenesEn} from './scenes-en.mjs?v=camp1'
import {cities} from './cities.mjs?v=camp1'
import {stations} from './stations.mjs?v=camp1'
import {projectPoint} from './camera.mjs'

// Keep the city directory authoritative for coordinates, including submissions.
const regions=new Map()
for(const line of `Asia/Tokyo 东京 大阪 京都 横滨
Asia/Seoul 首尔
Asia/Singapore 新加坡
Asia/Kuala_Lumpur 吉隆坡
Asia/Bangkok 曼谷
Asia/Ho_Chi_Minh 河内 胡志明市
Asia/Jakarta 雅加达
Asia/Dubai 迪拜
Asia/Kolkata 新德里
Australia/Sydney 悉尼
Australia/Melbourne 墨尔本
Pacific/Auckland 奥克兰
Europe/London 伦敦 爱丁堡
Europe/Paris 巴黎
Europe/Berlin 柏林 慕尼黑
Europe/Zurich 苏黎世
Europe/Amsterdam 阿姆斯特丹
Europe/Rome 罗马
Europe/Madrid 马德里
Europe/Moscow 莫斯科
Africa/Cairo 开罗
Africa/Johannesburg 开普敦
America/New_York 纽约 波士顿 华盛顿
America/Chicago 芝加哥
America/Los_Angeles 洛杉矶 旧金山 西雅图 圣迭戈
America/Vancouver 温哥华
America/Toronto 多伦多 蒙特利尔
America/Sao_Paulo 圣保罗
America/Argentina/Buenos_Aires 布宜诺斯艾利斯
Asia/Hong_Kong 香港
Asia/Macau 澳门
Asia/Taipei 台北 高雄`.split('\n')){
  const [zone,...names]=line.split(' ')
  for(const name of names)regions.set(name,{zone})
}
for(const {city,zone} of stations)regions.set(city,{zone})
const directory=new Map(cities.map(p=>[p.city,{...p,...(regions.get(p.city)??{zone:'Asia/Shanghai'})}]))
const formatters=new Map()
export function localTime(city,t){
  const place=directory.get(city)
  if(!place)return
  const {zone}=place
  try{
    if(!formatters.has(zone))formatters.set(zone,new Intl.DateTimeFormat('en-GB',{
      timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'
    }))
    const parts={}
    for(const {type,value} of formatters.get(zone).formatToParts(t))parts[type]=value
    const {year,month,day,hour,minute}=parts
    return {...place,date:year+'.'+month+'.'+day,clock:(hour==='24'?'00':hour)+':'+minute,
      hour:Number(hour)%24,month:Number(month),day:Number(day)}
  }catch{return undefined} // Never substitute the visitor's clock for an unsupported zone.
}

// Local hours 00–05, 05–10, 10–17, 17–21, 21–24. These never enter the lamp feed.
export const scenes={
  成都:['夜班护士把白大褂兜里的两支笔都按了回去。','有人刚熬完通宵，正穿过沙河边的小路回宿舍。','茶馆里，两位老人把棋盘往树荫里挪了挪。','二环高架上，有人隔着车窗找自己家的那盏灯。','楼下收摊了，老板给自己下了二两面。'],
  东京:['末班车走了，有人推着自行车沿铁轨慢慢往家走。','有人在便利店里，挑今天早上吃的饭团。','河堤上，一个人把便当盒盖垫在了膝头。','电车经过荒川，有人抬头看了一眼桥外。','洗衣店里，最后一件衬衫还在滚筒里翻身。'],
  上海:['一辆空出租车从苏州河的一座桥上开过去。','弄堂口，师傅把刚出锅的生煎数进纸袋。','渡轮上，一个孩子正挨个数江上的船。','菜场里，摊主往布袋里多放了一根葱。','有人等晾衣竿上的床单不滴水了，才关上窗。'],
  新德里:['小店门前，有人把一排塑料椅摞了起来。','站台上，旅客用两只手捧着一小杯热茶。','有人在旧书摊上，翻到一张多年前的车票。','屋顶上，哥哥在帮妹妹解一团风筝线。','一家人吃完饭，还围着桌子商量周末去哪儿。'],
  悉尼:['厨房的灯亮了一下，有人把半杯水端回卧室。','第一班渡轮上，乘客把自行车扶在身旁。','海边的长椅上，有人护着午饭提防海鸥。','两个人绕着码头多走了一圈，才说再见。','港湾对岸，一扇窗里的电视换了台。'],
  奥克兰:['凌晨到港的船上，有人给家里打了个电话。','山坡上，狗跑到前面，又折回来等人。','有人坐在草地上，画海面上歪歪斜斜的桅杆。','下船的人回过头，向甲板上挥了挥手。','孩子已经睡着了，床头的故事还剩两页。'],
  伦敦:['面包房后门，有人在清点明早要用的面粉。','楼上的水壶响了，楼下的报纸刚塞进门缝。','公园里，有人把长椅上落下的手套搁到靠背上。','过桥的巴士上，有人认出了河边那家旧书店。','有人坐在回家的夜班巴士上，听今年最喜欢的歌。'],
  巴黎:['清扫车驶过，路边的水顺着石缝流进下水道。','街角的店员把第一把椅子搬到人行道上。','塞纳河边，有人在旧书摊找一本读过的小说。','公寓楼里，有人侧过身，让邻居先扛着琴上楼。','散场了，两个人站在影院门口争论结局。'],
  开罗:['河岸边，船工把绳子又绕了一圈。','有人把刚出炉的圆饼一张张摊开晾着。','修表铺里，师傅把一颗小螺丝放进了瓶盖。','桥上车走得慢，后座的孩子趴在窗边看尼罗河。','楼下传来椅子挪动的声音，棋局还没结束。'],
  开普敦:['夜班保安起身，沿着码头又走了一趟。','有人在厨房窗前看山顶的云，等面包烤好。','长街上，一家小店正给橱窗里的旧相机标价。','海边散步的人停下来，把鞋里的沙倒干净。','阳台上，有人收起最后一件晾干的衣服。'],
  纽约:['洗衣房里，一个人靠着烘干机打盹。','街角的早餐车把第一杯咖啡递出了小窗。','有人用折起来的纸盘，托住一大片比萨。','地铁开上桥，车厢里忽然有好几个人望向窗外。','楼上的人练了半宿琴，终于弹过了那一小节。'],
  旧金山:['码头上，守夜的人隔着雾听见一声船笛。','坡道上，有人推着童车歇了一小会儿。','街车拐弯，乘客伸手扶住一盆刚买的薄荷。','有人坐在台阶上，等下班的朋友爬完最后一段坡。','窗前的猫听见钥匙声，从暖气旁跳了下来。'],
  圣保罗:['值夜班的人把收音机的音量又拧小了一格。','面包店里，刚烤好的小圆面包还烫手。','午休时，有人沿着保利斯塔大道去换一本书。','有人在厨房尝了一勺豆子，回头又添了两副碗筷。','球场的灯熄了，门口还在争最后一球算不算。'],
  布宜诺斯艾利斯:['夜班公交上，乘客轻声提醒邻座到站了。','楼下的花店把一桶鲜花挪到了门外。','旧唱片店里，有人蹲下来翻最底下一排。','公园里，朋友们把一只马黛茶杯传了一圈。','一家人刚坐下吃晚饭，又给迟到的人挪了个位子。']
}
export function imagine(time){
  const {city,month,day,hour:h}=time
  if(month===12&&day===31&&h===23&&city==='东京')return tr('桌上摆了两碗跨年荞麦面，有人还在等门铃响。','Two bowls of New Year soba wait for the doorbell.')
  if(month===1&&day===1&&h===0&&city==='成都')return tr('阳台上，有人把电话举高，想让那头也听见新年。','Someone holds a phone up on the balcony to share the sound of midnight.')
  if(month===12&&day===31&&h>=17&&h<21&&city==='悉尼')return tr('有人在港湾边摊开野餐毯，给晚到的朋友留了位置。','A picnic blanket by the harbour saves a place for a friend.')
  const summer=month>=6&&month<=8,winter=month===12||month<=2
  if(winter&&city==='伦敦'&&h>=5&&h<10)return tr('双层巴士上，有人用袖口擦出一小块看得见的车窗。','A sleeve clears a patch of glass on the double-decker.')
  if(winter&&city==='悉尼'&&h>=10&&h<17)return tr('一个孩子从海里跑回来，踩着大人的影子躲烫脚的沙。','A child follows a long shadow across the hot sand.')
  if(summer&&city==='成都'&&h>=17&&h<21)return tr('院子里，蒲扇一下一下地摇，西瓜还在水里冰着。','Fans stir the courtyard air. The watermelon is still cooling.')
  if(summer&&city==='开普敦'&&h>=5&&h<10)return tr('等车的人把手缩进了外套袖口，捧着一杯热咖啡。','At the bus stop someone cups a hot coffee with both hands.')
  return (english?scenesEn:scenes)[city]?.[h<5?0:h<10?1:h<17?2:h<21?3:4]
}

export function chooseMoment(t,view,posts=[],recent=new Set()){
  for(const post of posts){
    if(recent.has(post.id)||!Number.isFinite(post.at)||post.at>t||t-post.at>86400000)continue
    const place=directory.get(post.city)
    if(!place||projectPoint(place,view).z<.15)continue
    const time=localTime(post.city,post.at)
    if(time)return {...time,id:post.id,text:post.activity,at:post.at}
  }
  const names=Object.keys(scenes),start=Math.floor(t/60000)%names.length
  for(let i=0;i<names.length;i++){
    const city=names[(i+start)%names.length]
    if(recent.has(city)||projectPoint(directory.get(city),view).z<.15)continue
    const time=localTime(city,t)
    if(time)return {...time,text:imagine(time)}
  }
}
