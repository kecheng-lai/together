// IANA zone.tab representative points (rounded) and the existing city directory.
// Place | English | local name | IANA | longitude | latitude | landscape | everyday life
// Editorial notes only. No quote, name or lamp is implied by these descriptions.
export const stations=`基里蒂马蒂岛|Kiritimati|Kiritimati|Pacific/Kiritimati|-157.33|1.87|赤道以北，珊瑚环礁围着潟湖。|捕鱼是岛上生活的一部分。|A coral atoll surrounds a lagoon just north of the equator.|Fishing is part of island life.
查塔姆群岛|Chatham Islands|Rēkohu · Wharekauri|Pacific/Chatham|-176.55|-43.95|太平洋的风吹过特旺加潟湖。|渔业与农业维系着岛上的生计。|Pacific winds cross Te Whanga Lagoon.|Fishing and farming sustain island livelihoods.
奥克兰|Auckland|Tāmaki Makaurau|Pacific/Auckland|174.76|-36.85|城市铺展在两座海港之间。|有人每天乘渡轮上班。|The city stretches between two harbours.|For some, the journey to work is by ferry.
汤加塔布岛|Tongatapu|Tongatapu|Pacific/Tongatapu|-175.2|-21.13
苏瓦|Suva|Suva|Pacific/Fiji|178.42|-18.13
悉尼|Sydney|Sydney|Australia/Sydney|151.21|-33.87
阿德莱德|Adelaide|Adelaide|Australia/Adelaide|138.58|-34.92
布里斯班|Brisbane|Brisbane|Australia/Brisbane|153.03|-27.47
达尔文|Darwin|Darwin|Australia/Darwin|130.83|-12.47
东京|Tokyo|東京|Asia/Tokyo|139.69|35.69
尤克拉|Eucla|Eucla|Australia/Eucla|128.87|-31.72
成都|Chengdu|成都|Asia/Shanghai|104.06|30.67|岷江水系流过成都平原。|茶馆里，一桌麻将伴着茶香。|Branches of the Min River cross the plain.|In the teahouses, people gather to play mahjong.
北京|Beijing|北京|Asia/Shanghai|116.41|39.90|平原向西、向北渐入群山。|胡同串起一座座院落。|Mountains rise to the west and north of the plain.|Hutongs link one courtyard to the next.
新加坡|Singapore|Singapore|Asia/Singapore|103.82|1.35|赤道以北，海峡环绕岛屿。|小贩中心的餐桌由食客共享。|Straits surround the islands north of the equator.|Diners share tables at hawker centres.
曼谷|Bangkok|กรุงเทพมหานคร|Asia/Bangkok|100.5|13.76
仰光|Yangon|ရန်ကုန်|Asia/Yangon|96.17|16.78
达卡|Dhaka|ঢাকা|Asia/Dhaka|90.42|23.72
加德满都|Kathmandu|काठमाडौं|Asia/Kathmandu|85.32|27.72|群山环抱着河谷。|老城的木雕窗棂出自工匠之手。|Hills encircle the valley.|Carved wooden windows bear the work of local artisans.
新德里|New Delhi|नई दिल्ली|Asia/Kolkata|77.21|28.61
卡拉奇|Karachi|کراچی|Asia/Karachi|67.05|24.87
喀布尔|Kabul|کابل|Asia/Kabul|69.2|34.52
迪拜|Dubai|دبي|Asia/Dubai|55.27|25.2
德黑兰|Tehran|تهران|Asia/Tehran|51.43|35.67
内罗毕|Nairobi|Nairobi|Africa/Nairobi|36.82|-1.28
开罗|Cairo|القاهرة|Africa/Cairo|31.24|30.04
巴黎|Paris|Paris|Europe/Paris|2.35|48.86
伦敦|London|London|Europe/London|-0.13|51.51
亚速尔群岛|Azores|Açores|Atlantic/Azores|-25.67|37.73
费尔南多·迪诺罗尼亚群岛|Fernando de Noronha|Fernando de Noronha|America/Noronha|-32.42|-3.85
圣保罗|São Paulo|São Paulo|America/Sao_Paulo|-46.63|-23.55
圣约翰斯|St. John’s|St. John’s|America/St_Johns|-52.72|47.57
哈利法克斯|Halifax|Halifax|America/Halifax|-63.6|44.65
纽约|New York|New York|America/New_York|-74.01|40.71
芝加哥|Chicago|Chicago|America/Chicago|-87.63|41.88
丹佛|Denver|Denver|America/Denver|-104.98|39.74
洛杉矶|Los Angeles|Los Angeles|America/Los_Angeles|-118.24|34.05
安克雷奇|Anchorage|Anchorage|America/Anchorage|-149.9|61.22
马克萨斯群岛|Marquesas Islands|Îles Marquises|Pacific/Marquesas|-139.5|-9
檀香山|Honolulu|Honolulu|Pacific/Honolulu|-157.86|21.31
帕果帕果|Pago Pago|Pago Pago|Pacific/Pago_Pago|-170.7|-14.27|图图伊拉岛的群山环抱深港。|渔船在港湾停靠。|Mountains surround a deep harbour on Tutuila.|Fishing boats moor in the bay.
纽埃|Niue|Niuē|Pacific/Niue|-169.92|-19.02|隆起的珊瑚石灰岩形成海岸。|芋头是岛上的主食之一。|Raised coral limestone forms the coast.|Taro is one of the island’s staple foods.`
.split('\n').map(row=>{
  const [city,en,local,zone,lon,lat,land,life,landEn,lifeEn]=row.split('|')
  return {city,en,local,zone,lon:+lon,lat:+lat,chapter:land?{zh:[land,life],en:[landEn,lifeEn]}:null}
})
