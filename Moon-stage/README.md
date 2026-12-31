# 《同行》第一幕 · 初次连接

用浏览器打开 [index.html](index.html)。小 Chat 问完「喂——有人看得到吗？」后，点画面或「我看得到你」。停留多久都可以。小 Chat 回答「太好了！」，退到观测台后，小 Work 从右侧探头。结尾保留双人待机。右上角可暂停或重播。焦点在画面时也可用空格暂停、Enter 回应、R 重播。系统开启减少动态效果时，手动开始播放。

单文件版在 `Moon-stage/output/first-contact.html`。从仓库根目录运行 `node24 Moon-stage/build.mjs` 可重新生成。可单独拷给手机，用支持本地脚本的浏览器打开。源页面优先解码两套已有 PNG，单文件版首次启动由绘图代码重建分层，等待时间会稍长。导出目录不进入 Git。

地址参数可以组合，例如 `index.html?swap&low`。

| 参数 | 效果 |
|---|---|
| `swap` | 同一份演出改由小 Work 主演，小 Chat 探头 |
| `manual` | 首帧停住，等待按播放 |
| `low` | 限制画布宽度为 450 像素，缩小缓存，减少脸部投影分段并停用发丝回弹 |
| `smooth` | 尝试以 60 FPS 播放，默认目标为 30 FPS |
| `draw` | 使用源码重画全部缓存，适合本地文件录制及核对素材 |

## 人物动作试演 v5

**5.1** 沿用第一幕的原始头部和表情，保留 v5 的身体与手臂动作。页面地址不变。`public/motion-v5/heads/` 内的八张 PNG 与两个角色的原始图层逐字节一致。

[正式试演](https://together-2027.sail-with-earth.workers.dev/motion-v5) 和 [静态预览](https://kecheng-lai.github.io/together/motion-v5.html) 共用 14 秒演出。运行 `node server.mjs` 后可打开 [本地试演](http://127.0.0.1:8791/motion-v5.html)。独立页面保持航行首页、时间尺和原有第一幕不变，不读取摄像头、麦克风、访客资料或信件。

- 按住空白处或脸部可引导视线，拖动腕部会暂停并固定手势。播放或定位到其他时间会释放手腕。特写模式同样支持触控，导出透明帧自动去掉背景、字幕和调试标记。
- `public/motion-v5/scene.js` 安排台词与动作，复用 v4 角色及肩肘求解器。`portrait.js` 仅拆分服装和胸针，直接复用第一幕的表情函数、五官坐标和头发。`hands.js` 绘制前臂，投影每根手指的关节并根据深度排序。`pencil.js` 保持笔触和纸纹稳定。
- 运行 `node --test Moon-stage/motion-v5.test.mjs` 验证 420 帧的骨长、手势连续性、触控投影范围、独立通道与导出曲线。运行 `node Moon-stage/build-motion-v5.mjs` 生成离线页面和四个 `.motion3.json`，保存在 `Moon-stage/output/`。
- 这是网页实时绘制的角色。动作文件是参数曲线，未包含 Cubism 的 `.moc3` 或 `.cmo3`。在其他模型中使用时需要相同的参数 ID、取值范围和相应的形变绑定。双人段两份曲线同时起播。

在试演页暂停后，可从控制台或外部场景控制器调用以下接口。角色 0 为小Chat，1 为小Work。

```js
MoonStage.render(3.91)
MoonStage.set(0, {ParamEyeLOpen: 0, ParamEyeROpen: 1, ParamMouthOpenY: 0.16})
console.log(MoonStage.read(0))
MoonStage.clear()
```

`set` 替换指定角色的整组覆盖值，其余通道继续跟随演出。`read` 返回当前可见角色的 27 个通道，离镜返回 null。角度单位为度，眼睑从 0 闭眼到 1 睁眼。ParamWristX、Y、Z 是相对角色画板原点的模型坐标，向右、向下、朝观众为正。ParamHandTurn 的 0 到 1 对应掌心到手背。ParamHandAngle 为平面旋转角，ParamFingerSpread 从 0 并指到 1 张开。ParamElbowPoleX、Z 以固定的 Y=1 指定肘部弯曲方向。

## 动作试演 v4

在仓库根目录运行 `node server.mjs`，打开 [本地试演](http://127.0.0.1:8791/motion-v4.html)。[静态预览](https://kecheng-lai.github.io/together/motion-v4.html) 与 [Worker 部署路径](https://together-2027.sail-with-earth.workers.dev/motion-v4) 共用同一套文件。试演不访问访客数据、麦克风或摄像头。独立入口保留原有第一幕与航行首页。

演示全长 14 秒。小Chat 挥手、转腕贴胸，4.5 秒切到小Work 点头和招手，9.35 秒进入双人邀请。拖动手腕会暂停演出，按播放恢复。纯画面按钮可切换字幕。点页面底部的链接可另看无声视频、动作稿和近景。

- `public/motion-v4/show.js` 编排镜头和口型。`arms.js` 求解肩、肘、腕的位置，绘制袖子、手势、高领和工牌。`controls.js` 预载同目录的 WebP 分层图并处理指针输入。视频和两张预览图按需打开。
- 共享角色脚本由 `node Moon-stage/build-motion-v4.mjs` 生成。修改角色绘图时需同步对应的 WebP 分层。加 `--check` 可核对脚本，加 `--offline` 可输出独立的 `Moon-stage/output/motion-v4.html`。线上版只加载同源外部脚本。
- 运行 `node --test Moon-stage/motion-v4.test.mjs` 核对页面依赖、动作时序、骨长和拖动范围。

## 改台词、演出或角色

[演出配置](first-contact.js) 是一个可序列化为 JSON 的对象。改台词和动作只需改这个文件。角色名、选角、点击区域和字幕在 [preview.js](preview.js)。[station.js](../public/window/station.js) 将现有 Moon-v3 的舷窗、地球、仪表和日志重排为竖屏场景，前景观测台另作一层。摄像机和演出时钟分别在 [stage.js](../Moon-motion/stage.js) 与 [performance.js](../Moon-motion/performance.js)。

| 段落 | 时长 | 演出及触发 |
|---|---|---|
| inspect | 6.28 秒 | 眼神先扫过镜头两侧，头部跟随。3.43 秒起歪头问话 |
| listening | 无限 | 保留字幕，约 11.34 秒一组细微动作。移动鼠标或手指可引导视线，等 `answer` 事件 |
| connected | 8.44 秒 | 愣住、惊喜、说话、闭眼笑、后退。搭档在后半段探头 |
| together | 无限 | 面向用户，两个角色独立呼吸和眨眼 |

- `cues` 按顺序运行。时间单位是秒，每段从零起算。`duration` 到点推进，`wait.event` 只接受一次匹配事件，`final` 保持最后一段。段间 `blend` 从上一段最后一帧平滑过渡。等待时呼吸时钟继续运行。
- `actors` 按角色槽位索引。每个角色的 `tracks` 支持常数或按时间严格递增的 `[秒, 值]` 数组，两端停留，中间平滑加减速。`loop` 仅重复本角色的局部轨道。`blinks` 项为 `[秒, 持续秒数]`。`layers` 通过 `expression` 引用模型的表情，权重可随时间变化。
- 先采样轨道，再按顺序混合表情和说话口型。呼吸与头部微动叠加，闭眼取最大值，外部输入可以覆盖指定通道。释放后回到正在运行的轨道。只需调整一个表情时，修改相应模型的 `expressions`。
- `lines` 的 `start`、`end` 以当前段为准。`mouth` 的每项为 `[距开口的秒数, 下颌开度, 圆唇程度, 横向展唇]`。换词时一起调整关键点。当前是手编口型和字幕，无配音。预览在说话开始及结束时派发 `moon:line`，事件的 `detail` 为台词对象或空值，供宿主接入语音。
- `camera` 包含 `zoom`、`roll`、`x`、`y`。本幕扩展参数 `reveal` 控制前景和长屏取景。摄像机可独立移动，角色后退由各自的距离和体态控制。

保存配置可用 `JSON.stringify(FirstContact)`。重新加载时将解析后的对象传入 `script`。页面不读取用户的真实摄像头或麦克风。

## 嵌入网页

保留四个同级目录。按 [index.html](index.html) 的顺序加载脚本到 `first-contact.js` 为止。自行提供 Canvas 和交互，不加载 `preview.js`。例如在异步函数中创建透明双人舞台。

```js
const canvas = document.querySelector('canvas')
canvas.width = 720
canvas.height = 1440
const stage = await MoonStage.create(canvas, {
  script: FirstContact,
  cast: {
    partner: {model: WorkModel, density: .8},
    lead: {model: ChatModel, density: 1.45}
  },
  onLine(line) { console.log(line?.text ?? '') }
})
stage.play()
canvas.addEventListener('click', () => stage.signal('answer'))
```

完整布景、前景和长屏构图用 [preview.js](preview.js) 的 `backdrop`、`foreground` 和 `framing` 回调。默认透明舞台保留原始半身裁边，宿主需按自身构图遮挡下缘。`cast` 的声明顺序从远到近。建议竖屏，画面采用 900 单位宽的逻辑坐标。`x`、`y` 是双眼附近的构图锚点，占画幅比例。`size` 是角色在场景中的相对尺寸。

| 调用 | 用途 |
|---|---|
| `stage.play()` / `pause()` | 开始或暂停。页面隐藏时自动停算 |
| `stage.restart()` | 回首帧，清除物理状态和外部覆盖，保留播放开关 |
| `stage.signal('answer')` | 等待段有效，成功返回 true |
| `stage.frame()` / `stage.step(dt)` | 读取时间轴或手动推进秒数。录制时先暂停，再按固定步长推进 |
| `stage.point('lead', x, y)` | 等待时跟随归一化指针，左上角为原点。约 1.6 秒后回归自动视线 |
| `stage.set('lead', {roll: -6, blinkLeft: 1})` | 外部控制。暂停时调用 `stage.step(0)` 刷新 |
| `stage.set('lead', null)` | 解除外部控制 |
| `stage.dispose()` | 停止定时器并释放缓存和可见性监听 |

动作库位于 [actor.js](../Moon-motion/actor.js)。可以只加载 `motion.js`、`actor.js` 及所需角色的绘图和模型脚本，用 `await MoonActor.create(ChatModel)` 和 `actor.draw(ctx, params, dt)` 直接绘制单人。默认使用绘图空间原点，需按 Canvas 大小自行设置变换。

```js
const a = MoonActor.actions
stage.set('lead', [
  {values: a.smile(.8)},
  {values: a.tiltHead(-5)},
  {values: a.speak(.55, .15, .32)},
  {values: a.lookAt(4, -1), weight: .65}
])
```

后面的层优先，`weight` 为 0 至 1，`mode` 还支持 `add`、`max`。外部程序可逐帧更新权重做淡入淡出。`blink(t)`、`nod(t)` 用动作已过秒数采样。`leanForward(amount)` 控制俯身。表情可直接使用 `ChatModel.expressions.surprised`。

| 通道 | 单位与方向 |
|---|---|
| breath、blink、blinkLeft、blinkRight、smile、jaw、round、spread | 0 至 1。左右按画面方向，单眼通道覆盖双眼闭合度 |
| gazeX、gazeY | 绘图单位，向右和向下为正 |
| yaw、pitch、side | -1 至 1，向右转、低头、重心右移为正 |
| roll、lean | 顺时针角度，前倾量。各角色有独立限幅 |
| browLeft、browRight、slope | -1 至 1，抬眉为正，眉形斜率另控 |
| widen、pupil | 眼裂开度增量、瞳孔倍率。自然值分别为 0 和 1 |

## 新增一名角色

1. 参考 [小 Chat 模型](../Moon-Chat/model.js) 或 [小 Work 模型](../Moon-Work/model.js)。新增独立目录和绘图脚本。导出 `plates`、`render({layers})` 和 `drawExpression(ctx, pose)`。静态层不包含需要活动的眉眼嘴，前发不得与脸合并。PNG 文件名按 `plates` 的顺序编号，从 01 开始。
2. 模型声明画幅、绘图偏移 `origin`、双眼中心 `eyes`、颈部枢轴 `neck`、表情区域 `features`。各层的 `box` 是逻辑坐标中的左上角、宽、高。依次准备后发、身体、脸、前发。眼镜放在可选的 `accessory`，胸针随衣服，发卡随头发。
3. 声明参数范围、发丝弹簧和三个表情 `curious`、`surprised`、`happy`。眉形和口型可复用 `MoonActor.brow`、`MoonActor.mouth`。保持同一绘图笔触在连续帧中的随机种子稳定。当前投影适合正面小幅转头，侧脸需要新绘制的轮廓。
4. 将模型绑定到 `cast.lead` 或 `cast.partner`，检查闭眼、微笑、长时间等待、镜片遮挡和双人站位。独立页面如需新角色的显示名，在入口处修改。时间轴与引擎无需识别角色姓名。

## 验证

在仓库根目录运行以下命令。浏览器测试需本机已安装 Python Playwright 和 Chromium，播放本身无第三方依赖。

```sh
node24 --test --test-isolation=none Moon-stage/first-contact.test.mjs
node24 Moon-stage/build.mjs
python3 Moon-stage/verify.py
python3 Moon-stage/verify.py --offline --swap --low
```

验证覆盖视线先行、口型、无限等待、重复事件、换角、外部覆盖、暂停、重播和点击画面。浏览器脚本用 390 × 844 CSS 像素、两倍像素比、禁用 GPU 的桌面 Chromium，记录 Canvas 绘制调用间隔。当前环境依靠定时器回退播放。数据不包含显示器呈现时间，尚未在实体手机上测试。

本次实测使用 Chromium 161.0.8219.4。表内为各段平均绘制帧率，最后一列是三段中最高的第 95 百分位帧间隔。

| 桌面模拟 | 画布 | 准备耗时 | 开场 | 回应 | 退镜与双人 | 最慢一段 P95 |
|---|---|---|---|---|---|---|
| 源页面，默认选角 | 780 × 1688 | 0.98 秒 | 29.93 | 29.99 | 30.00 | 39.8 毫秒 |
| 单文件，交换选角，低分辨率 | 450 × 974 | 5.01 秒 | 30.00 | 29.99 | 30.01 | 35.4 毫秒 |

两次测试的素材加载方式和角色顺序不同，准备耗时不能单独用来比较分辨率。单文件版本启动时需要运行两套彩铅绘图代码。
