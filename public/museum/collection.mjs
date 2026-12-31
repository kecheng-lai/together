// Keyed by the existing timeline bookmarks. Month and year precision is intentional.
import {records} from '../logbook.mjs?v=radio27'
const nasa='https://science.nasa.gov/'
const archive={
 '1956-06-01':['summer',-72.289,43.704,'汉诺威 · 达特茅斯学院','Hanover · Dartmouth College','1956 · VI–VIII',
  '研究者在夏季研讨会上讨论了语言、学习与机器推理。展台以黑板和笔记本代表这场讨论。','Researchers discussed language, learning and reasoning. A chalkboard and notebook stand in for that summer workshop.','https://ai.dartmouth.edu/founding-and-future-ai'],
 '1957-10-04':['sputnik',63.342,45.92,'拜科努尔 · 一号发射台','Baikonur · Site 1',null,
  '一号卫星的球体直径约 58 厘米，四根天线向地面送出无线电信号。','Sputnik 1 transmitted radio pulses through four antennas on a sphere only 58 cm across.','https://www.nasa.gov/history/65-years-ago-sputnik-ushers-in-the-space-age/'],
 '1961-04-12':['vostok',63.342,45.92,'拜科努尔 · 一号发射台','Baikonur · Site 1',null,
  '加加林乘东方一号从这里升空，绕地球飞行一圈。从起飞到返回共 108 分钟。','Yuri Gagarin lifted off here aboard Vostok 1. His single orbit and return took 108 minutes.','https://www.un.org/en/observances/human-spaceflight-day'],
 '1966-01-01':['eliza',-71.093,42.36,'剑桥 · 麻省理工学院','Cambridge · MIT','1966',
  'ELIZA 按关键词和规则重新组合句子。看看纸上这段示例，它把一句陈述变成了提问。','ELIZA transformed sentences with keywords and rules. The paper shows a sample statement turned into a question.','https://doi.org/10.1145/365153.365168'],
 '1968-12-24':['rise',null,null,'阿波罗八号 · 绕月轨道','Lunar orbit · Earthrise',null,
  '阿波罗八号绕月时，威廉·安德斯拍下了月球地平线上的地球。','William Anders photographed Earth above the lunar horizon from Apollo 8.','https://svs.gsfc.nasa.gov/4129/',[['as08-14-2383','地出','Earthrise']]],
 '1969-07-20':['apollo',23.473,.674,'月球 · 静海基地','Moon · Tranquility Base','1969.07.20 UTC',
  '鹰号于世界时 7 月 20 日 20:17 着陆。次日 02:56，阿姆斯特朗踏上月面。轨道上的柯林斯留在哥伦比亚号。','Eagle landed at 20:17 UTC on July 20. Armstrong stepped onto the Moon at 02:56 on July 21. Collins remained in orbit aboard Columbia.','https://www.nasa.gov/mission/apollo-11/',[
   ['as11-40-5927','鹰号登月舱','Eagle on the Moon'],['as11-40-5903','奥尔德林在月面','Aldrin on the surface'],['as11-40-5878','月壤中的靴印','Bootprint in lunar soil']]],
 '1972-12-07':['marble',null,null,'阿波罗十七号 · 地月转移航程','Apollo 17 · En route to the Moon',null,
  '阿波罗十七号飞向月球途中拍下这张照片。非洲、阿拉伯半岛和南极洲同时入镜。','Apollo 17 photographed Africa, Arabia and Antarctica on the way to the Moon.','https://www.nasa.gov/mission/apollo-17/',[['as17-148-22727','蓝色弹珠','The Blue Marble']]],
 '1977-09-05':['voyager',-80.577,28.56,'卡纳维拉尔角 · 41 号发射台','Cape Canaveral · LC-41',null,
  '旅行者一号携带一张镀金铜唱片。唱片上刻录了来自地球的声音和图像。','Voyager 1 carries a gold-plated copper record of sounds and images from Earth.',nasa+'mission/voyager/voyager-1/',[['PIA17464','旅行者一号发射','Voyager 1 launch']]],
 '1990-02-14':['dot',null,null,'旅行者一号 · 深空','Voyager 1 · Deep space',null,
  '约 60 亿公里外，旅行者一号回望太阳系，地球在照片里只占约 0.12 个像素。','From about six billion km away, Voyager 1 saw Earth span only 0.12 pixel.',nasa+'resource/voyager-1s-pale-blue-dot/',[['PIA00452','太阳系全家福中的地球','Earth in the Solar System portrait']]],
 '1990-04-24':['hubble',null,null,'发现号 · 近地轨道','Discovery · Low Earth orbit',null,
  '发现号航天飞机把哈勃送上轨道。第二天，机械臂托起望远镜，太阳能电池板展开。','Discovery carried Hubble to orbit. A day later, its solar arrays unfolded while it was held by the shuttle arm.','https://www.nasa.gov/mission/sts-31/',[['s31-10-023','4 月 25 日 · 展开太阳能板','April 25 · Solar array deployment']]],
 '1997-05-11':['chess',-73.98175,40.7616,'纽约 · 安盛中心','New York · Equitable Center',null,
  '深蓝在六局比赛中以 3½ 比 2½ 取胜。展台演示第六局的开局，白方走王前兵，黑方应以卡罗康防御。','Deep Blue won 3½–2½. The model shows the start of game six, 1.e4 c6, the Caro-Kann defence.','https://www.ibm.com/history/deep-blue'],
 '1998-11-20':['iss',null,null,'奋进号 · 近地轨道','Endeavour · Low Earth orbit',null,
  '最先升空的是曙光号舱段。照片记录了十二月的交会，模型展示后来逐步组装出的空间站。','Zarya was the first module. The photo shows the December rendezvous. The model represents a later assembly.', 'https://www.nasa.gov/mission/sts-88/',[['sts088-341-015','交会中的曙光号','Rendezvous with Zarya']]],
 '2012-01-01':['alex',-79.396,43.66,'多伦多大学 · 研究团队','University of Toronto · Research team','2012',
  'AlexNet 用两块图形处理器训练深度卷积网络，在图像分类竞赛中取得第一。电路板代表计算硬件。','AlexNet trained a deep convolutional network on two GPUs and won the image classification challenge. The circuit board represents computing hardware.','https://papers.nips.cc/paper/4824-imagenet-classification-with-deep-convolutional-neural-networks'],
 '2016-03-15':['go',126.975152,37.570376,'首尔 · 四季酒店','Seoul · Four Seasons','2016.03.09 – 15',
  '第二局第 37 手，AlphaGo 执黑下出五线肩冲。第四局第 78 手，李世石执白挖入黑阵，赢得这一局。拖动下方进度可复看两局。','Game two, Black 37 was AlphaGo’s fifth-line shoulder hit. Lee Sedol won game four after White 78. Scrub below to revisit both positions.','https://www.alphago-games.com/#leesedol'],
 '2017-06-01':['attention',-122.084,37.422,'山景城 · 研究机构','Mountain View · Research site','2017.06',
  '论文《Attention Is All You Need》提出 Transformer。连线示意每个词如何关注句子里的其他词。','Attention Is All You Need introduced the Transformer. The lines illustrate a token attending to other tokens.','https://arxiv.org/abs/1706.03762'],
 '2021-12-25':['webb',null,null,'韦布 · 飞往日地 L₂ 点途中','Webb · En route to Sun–Earth L₂',null,
  '2021 年 12 月 25 日发射，2022 年 1 月 8 日完成主镜展开。展台展示展开后的 18 块六边形主镜镜片。','Webb launched on 25 December 2021 and finished unfolding its mirror on 8 January 2022. The exhibit shows its 18 hexagonal primary mirror segments after deployment.',nasa+'mission/webb/',[['NHQ202112250015','发射日 · NASA / Bill Ingalls','Launch day · NASA / Bill Ingalls']]],
 '2022-11-30':['chat',-122.42,37.77,'旧金山 · 发布机构','San Francisco · Organisation',null,
  'ChatGPT 以研究预览形式开放。展台上的电脑代表屏幕另一端的使用者。','ChatGPT opened as a research preview. The laptop stands for the person at the other end of the conversation.','https://openai.com/index/chatgpt/']
}
export const exhibits=records.map(([date,zh,en,...lines])=>{
 const [id,lon,lat,place,where,when,note,info,url,photos=[]]=archive[date]
 return {id,date,lon,lat,lunar:id==='apollo',title:id==='webb'?['韦布主镜展开','Webb unfolds']:id==='hubble'?['释放哈勃','Hubble deployment']:[zh.split(' · ')[1],en.split(' · ')[1]],place:[place,where],when:when||date.replaceAll('-','.'),note:[note,info],url,photos,lines}
})
