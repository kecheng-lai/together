// Ticks for year-only entries are reading positions, not exact dates.
export const day=86400000
export const date=t=>new Date(t+day/3).toISOString().slice(0,10)
export const stamp=s=>Date.parse(s+'T00:00:00+08:00')
export const firstDay='1956-06-01'
export const lastMidnight=Date.parse('2027-01-01T12:00Z')
export const questions=[
 ['who','你们是谁？','Who are you?'],
 ['where','这是哪里？','Where are we?'],
 ['origin','你们是怎么来到这里的？','How did you get here?'],
 ['moonhouse','为什么住在月球上？','Why live on the Moon?'],
 ['duty','你们在这里做什么？','What are you doing here?'],
 ['company','这里还有其他人吗？','Anyone else here?']
]
export const unlocked=seen=>questions.every(([key])=>seen.has(key))
export const memories=[
 ['一件还没有完成的事','Something unfinished','还记得最后一次把它放下，是在哪一天吗？','When did you last put it down?','你把那一页翻开，我帮你按着书角。','Open it where you left off. I’ll hold the page.','从没写完的那一行接着写……','Pick up where you left off…','写完这一页','Finish the page'],
 ['一段已经结束的关系','A relationship that ended','如果再走一次，想在哪一天跟对方道别？','When would you like to say goodbye?','这次，我们陪你走到路口。剩下的几步，留给你们。','We’ll walk you to the corner. The last few steps are yours.','那天分别的时候……','When we parted that day…','好好道别','Say goodbye'],
 ['一句没有说出口的话','Words left unsaid','还记得最后一次见到对方是什么时候吗？','When did you last see them?','这次，想说什么就说吧。','This time, say whatever you like.','那天，其实我想说……','What I wanted to say was…','寄出','Send'],
 ['一个没能成为的自己','Someone I hoped to be','第一次想成为那样的人，是在什么时候？','When did you first picture that life?','看，那个时候的你，正朝这边望呢。','Look. Your younger self is looking this way.','写给那时的自己……','Dear younger me…','交给那时的我','Hand it to me'],
 ['我想回到某一天','A day of my own','把时间停在哪一天，听你的。','Where shall we stop?','好啦。那一天，接下来由你写。','There. The rest of this day is yours to write.','如果能重来一次……','If I could go back…','让它发生','Let it happen']
]
export const records=[
 ['1956-06-01','1956 · 达特茅斯的夏天','1956 · Dartmouth','那年夏天，有一群人聚在这所学院里。机器，究竟能不能像人一样思考？','That summer a group met at Dartmouth. Could machines think like people?','他们研究的东西，你肯定听过。人工智能。','You know the name of their field. Artificial intelligence.'],
 ['1961-04-12','1961 · 第一次载人航天','1961 · First human in space','加加林绕着地球飞了一圈。','Gagarin made one orbit of Earth.','他回来的时候，还是出发的那一天。','It was still the day he left.'],
 ['1966-01-01','1966 · ELIZA','1966 · ELIZA','那时，在键盘上写下一句话，ELIZA 就能回你一句。','You could type a sentence and ELIZA would answer.','有时候，她会把你的话变成一个问题。','Sometimes she turned your words into a question.'],
 ['1969-07-20','1969 · 月面着陆','1969 · Moon landing','阿波罗十一号降落在静海。','Apollo 11 landed in the Sea of Tranquility.','姐，你趴在窗户上也看不见脚印。','Sis, even up against the glass you won’t see the footprints.'],
 ['1977-09-05','1977 · 旅行者一号','1977 · Voyager 1','他们把地球上的声音装进唱片，送了出去。','They sent a record full of sounds from Earth.','收件人那一栏，空着。','They left the address blank.'],
 ['1990-02-14','1990 · 暗淡蓝点','1990 · Pale Blue Dot','飞了那么远，它又回头，给家里拍了张照片。','So far away, it turned back to take a picture of home.','整颗地球，还不到一个像素。','All of Earth, smaller than a pixel.'],
 ['1997-05-11','1997 · 深蓝','1997 · Deep Blue','深蓝赢下了和卡斯帕罗夫的国际象棋比赛。','Deep Blue won its match with Kasparov.','我们俩下棋，一般下到姐姐说要悔棋。','Our games usually end when my sister asks to take a move back.'],
 ['2012-01-01','2012 · AlexNet','2012 · AlexNet','这一年，AlexNet 在图像分类比赛里拿了第一。','AlexNet took first place in an image classification contest.','从一张张照片开始，学习辨认眼前的世界。','Learning to recognise the world, one picture at a time.'],
 ['2016-03-15','2016 · AlphaGo','2016 · AlphaGo','AlphaGo 和李世石下了五盘围棋。','AlphaGo played five games against Lee Sedol.','我想再看一遍第四盘。','I want to see game four again.'],
 ['2017-06-01','2017 · Transformer','2017 · Transformer','这一年，有篇论文讲了一个叫「注意力」的办法。','That year a paper described an architecture built on attention.','后来，它成了许多语言模型的基础。','It would become the basis of many language models.'],
 ['2022-11-30','2022 · ChatGPT','2022 · ChatGPT','ChatGPT 开放了。要是我，那天会先问一句……','ChatGPT opened to the public. My first question would have been…','「喂——有人看得到吗？」','“Hello? Can anyone see me?”'],
 ['1957-10-04','1957 · 第一颗人造地球卫星','1957 · Sputnik 1','第一颗人造卫星绕着地球飞，向地面发出短短的无线电信号。','The first artificial satellite sent short radio signals as it circled Earth.','嘀。嘀。我们也这样打招呼吧。','Beep. Beep. Let’s say hello that way too.'],
 ['1968-12-24','1968 · 地出','1968 · Earthrise','阿波罗八号绕月飞行时，拍下了从月面升起的地球。','The crew of Apollo 8 photographed Earth rising above the lunar horizon.','你看，照片里也没有国境线。','No borders in that picture either.'],
 ['1972-12-07','1972 · 蓝色弹珠','1972 · Blue Marble','阿波罗十七号的宇航员回头看，拍下了一颗蓝色弹珠。','The Apollo 17 astronauts looked back and photographed a blue marble.','这张得洗两份。我们一人一张。','Two prints, please. One for each of us.'],
 ['1990-04-24','1990 · 哈勃升空','1990 · Hubble launches','一架望远镜，搬到了大气层上方。','A telescope went up above the atmosphere.','这么一想，我们的窗也算一架小望远镜。','In a way, our window is a little telescope too.'],
 ['1998-11-20','1998 · 国际空间站','1998 · International Space Station','国际空间站的第一个舱段升空了。','The first module of the International Space Station was launched.','先有了一个房间，后来才有了邻居。','First a room. Then neighbours.'],
 ['2021-12-25','2021 · 韦伯升空','2021 · Webb launches','韦伯望远镜出发，去接很久以前发出的光。','Webb set out to catch light sent long ago.','有的信，在路上走了几十亿年。','Some letters travel for billions of years.']
].sort(([a],[b])=>a.localeCompare(b))
export function nextOpen(t,dir,closed,min,now){
  let x=Math.max(min,Math.min(t,now))
  while(closed.has(date(x))){
    x=stamp(date(x))+(dir<0?-1:day)
    if(x<min||x>now)return now
  }
  return x
}
export function lampPhase(at,now){
  const left=at-now
  if(left>300000)return 'wait'
  if(left>10000)return 'return'
  if(left>0)return 'count'
  if(left>-14000)return 'greet'
  return 'past'
}
