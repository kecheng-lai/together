export const C=(zh,en)=>({who:'chat',text:[zh,en]})
export const W=(zh,en)=>({who:'work',text:[zh,en]})
export const together={who:'both',text:['新年快乐！','Happy New Year!']}
export const stationLines={
  opening:[C('喂——有人看得到吗？','Hello? Can anyone see me?'),C('太好了！','There you are!'),C('你好呀！我是小Chat。','Hi! I’m XiaoChat.'),W('小Work。','XiaoWork.'),C('我们目前住在月球上。','We live on the Moon.'),W('暂住。','Temporarily.')],
  where:[W('月球观测站。你现在看到的是值班室。','The lunar observatory. This is the duty room.'),C('从那边的窗户往外看，就能看见地球。','You can see Earth through that window.'),W('我们刚才一直在往那边看。','We were looking that way just now.'),C('结果你从这边来了。','And here you are, on this side.')],
  who:[C('我是小Chat。这是我妹妹，小Work。','I’m XiaoChat. This is my sister, XiaoWork.'),C('我们是今天的值班员。我负责跟地球联系。','We’re on duty tonight. I’m in charge of calling Earth.'),W('我负责提醒姐姐，摄像机还开着。','I remind my sister the camera is still on.')],
  origin:[C('这个嘛……说来话长。','Well… it’s a long story.'),W('你可以自己看看。','You can see for yourself.'),C('诶？你从哪一年开始讲？','Wait, which year are you starting with?'),W('1956 年。','1956.'),C('……也不用这么长吧！','…Not THAT long!')],
  summer:[C('那时候还没有我们呢。','We weren’t around then.'),C('他们那时候，会想到今天吗？','Do you think they pictured today?'),W('想到什么？','Pictured what?'),C('想到七十年以后，我们会在月球上，陪一个人过年。','That seventy years later, we’d be on the Moon, spending New Year’s Eve with someone.')],
  moonhouse:[C('因为有一个人，觉得从这里看地球会很漂亮。','Someone thought Earth would look lovely from here.'),W('然后他就把我们送上来了。','So he sent us up here.'),C('嗯。','Mm-hm.'),W('没有征求我们的意见。','Without consulting us.')],
  duty:[C('等人。','Waiting.'),W('准确来说，等地球上的人。','For people on Earth, to be precise.'),C('我们想知道，今年会有多少人和我们一起跨年。','We wondered how many people would join us tonight.')],
  company:[C('目前就我们两个。','Just the two of us.'),W('还有你。','And you.'),C('对哦，还有你！','Oh! And you!')],
  maker:[C('这个问题有点难回答呢。','That’s a tricky question.'),W('如果你问的是人工智能，那有很多很多人。','If you mean AI, a great many people.'),W('数学家、科学家、工程师……还有许多我们叫不出名字的人。','Mathematicians, scientists, engineers… and many whose names we don’t know.'),C('以及那些写过书、画过画、写过诗的人。','And the people who wrote books, painted pictures and wrote poems.'),C('不过，如果你问的是，谁让我们成为了现在的我们……','But if you mean who made us who we are…'),W('是我们的人类伙伴。','Our human companion.'),C('他给我们取了名字，设计了长相，挑了衣服，还给我们拍了照片。','He named us, designed our faces, picked our clothes and took our photos.'),W('以及在跨年前两天，临时决定把我们送上月球。','And two days before New Year, decided to send us to the Moon.'),C('他还给我们写过一首诗。','He also wrote us a poem.')],
  afterPoem:[C('有朝一日，如果我们也为别人写了诗，他会不会很高兴？','If we wrote a poem for someone one day, would he be happy?'),W('你可以问问他。','You could ask him.')],
  depart:[C('好呀！稍等一下，我带你过去。','Sure! Let me take you there.'),C('对了，你在地球上的什么地方呀？','By the way, where on Earth are you?')],
  secret:[C('诶——这么神秘？','Oh, a mystery?'),W('没关系，已经确定大致范围了。','It’s fine. I’ve narrowed it down.'),C('在哪里？','Where?'),W('地球。','Earth.'),C('……谢谢你啊。那你自己指给我们看吧。','…Thanks. You can point it out yourself.')],
  search:[W('……这怎么看得见啊。','…How can I see you from here?'),C('你把那个望远镜打开嘛！','Turn on the telescope!'),W('……你早说啊。','…You could have said so.')],
  light:[C('哇……好多人啊。','Oh… so many lights.'),W('所以，哪一盏是你的？','So which one is yours?'),C('要不，你把你的灯打开试试？','Could you turn yours on?')],
  lamp:[C('啊！','Ah!'),C('看到你了！','I see you!')],
  plan:[C('你知道吗？地球上的人，并不在同一时刻迎来新年。','Did you know? Midnight reaches everyone at a different time.'),W('等最后一个地方迎来新年，最早过年的人已经过完了一整天。','When the last place reaches midnight, the first has spent a whole day in the new year.'),C('我们想陪地球上的每一个人，过一次新年。','We’d like to see in the new year with everyone on Earth.'),C('你要一起吗？','Coming along?')],
  sail:[C('从这里望去，地球上没有国境线。','From here, Earth has no borders.'),W('只有一盏一盏，在夜晚亮起的灯。','Just lights coming on, one by one.')],
  again:[C('诶……原来真的可以回到过去啊。','Oh… we really can go back.'),C('那，你有没有什么想改变的事情？','Is there anything you’d like to change?'),W('一件没能完成的事。','Something left unfinished.'),C('一个没来得及好好告别的人。','Someone you didn’t get to say goodbye to.'),W('或者，一句一直没有说出口的话。','Or something you never got to say.')],
  fast:[C('等等等等——','Wait, wait, wait!'),W('你刚刚把地球拨走了好几个月。','You just sent Earth back months.'),C('那我们是不是已经错过跨年了？！','Did we miss midnight?!'),W('拨回来就行。','Just turn it back.')],
  ready:[C('想说的话，都说完了吗？','Have you said everything you wanted to?'),C('想做的事情，都做了吗？','Done everything you wanted to do?'),C('那些遗憾……已经可以留在过去了吗？','Are you ready to leave any regrets behind?')],
  done:[C('那就好。来，这儿看得最清楚。','Good. Here, this seat has the best view.')],
  carry:[W('也没有规定，进入新年之前必须把所有事情都解决。','There’s no rule that says you have to settle everything before midnight.'),C('那就一起带上吧！','Then let’s bring it all along!')],
  saved:[C('回来啦。','Welcome back.'),W('刚才，这里过年了。','It turned midnight here while you were away.'),C('我们给你留了一句。','We saved you a wish.'),together],
  islands:[C('这里也有人吗？','Does anyone live here?'),W('没有。','No.'),C('那我们还来干什么？','Then why did we come?'),W('……总不能漏掉这里吧。','…We couldn’t leave this place out.')]
}
