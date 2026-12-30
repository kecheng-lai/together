# 《同行》小Work · 月球观测站

[打开双人演出《初次连接》](../Moon-stage/index.html) · [动作接口与角色接入说明](../Moon-stage/README.md)

## 第一期动态预览

双击 [Work-motion-offline.html](Work-motion-offline.html) 就能离线播放 12 秒的循环动画。开启系统的“减少动态效果”时，预览会等待手动播放。

- 默认循环包含呼吸、眨眼、转移视线和微笑。上眼睑落下时遮住虹膜，微笑会带动眉眼和脸颊。衣领和徽章跟随呼吸，头部的起伏较小。
- 在画面内移动鼠标或用手指滑动可以引导视线。停下约两秒后，视线回到自动动作。点击画面可触发微笑。
- 下方可以暂停、单独触发眨眼和微笑、开关视线跟随。拖动进度条会暂停并定位到相应时刻。

编辑时打开 [Work-motion.html](Work-motion.html)，保留 `Moon-Work` 与 [Moon-motion](../Moon-motion/) 两个同级目录。角色由 `work.js` 绘制。两人共用 `Moon-motion/motion.js` 的动作曲线、眼睑插值与分层合成，播放器共用 `viewer.js` 和 `viewer.css`。

在自己的页面中依次加载 `work.js` 和 `../Moon-motion/motion.js`，在异步函数中传入 Canvas 元素。

```js
const motion = MoonMotion.forPortrait(WorkPortrait);
const actor = await motion.create(canvas, {width: 864, paper: false});
actor.frame(1.31); // 按秒定位到第一次闭眼
actor.draw({breath: .6, blink: 0, gazeX: -5, gazeY: 1, smile: .8});
```

`breath`、`blink`、`smile` 取值为 0 至 1，分别表示吸气程度、闭眼程度和笑意。视线向右、向下为正，水平范围为 ±9，垂直范围为 ±6。暂不包含转头、说话口型或独立的头发摆动。

修改源码后，在角色目录运行 `python3 export_motion.py` 更新离线单文件。改动共享代码后，在两个角色目录各执行一次。安装 Playwright、Chromium 和带有 libvpx-vp9 编码器的 FFmpeg 后，运行 `python3 export_motion.py --video` 同时导出 864 × 1080、30 帧每秒的 WebM 视频。

## 静态立绘

![小Work 正面半身参考](Work-reference.png)

小 Work 正面平视，浅笑，低马尾，画面右侧有两枚金色发夹。前发沿分缝向两侧垂落，前后发束都用小 Chat 的彩铅短笔触绘制。眼睛采用正面小图的圆弧上眼睑、深棕色虹膜和单点高光。下巴比原稿略收短。制服沿用 Moon V3 的象牙白罗纹高领、藏蓝针织开衫、蓝色挂绳和地月徽章。

## 文件

- Work-reference.png 是纸色底参考，Work-transparent.png 是透明底立绘。两张均为 1728 × 2160。
- Work-back.png 是背面参考。
- layers 中六张透明 PNG 均使用完整画布。按下表从下到上放置，左上角对齐，正常混合，100% 不透明度。请保留透明边距。

| 顺序 | 文件 | 内容 |
|---|---|---|
| 1 | 01-back.png | 后发、颈侧散发和低马尾 |
| 2 | 02-uniform.png | 颈部、制服和挂绳 |
| 3 | 03-face.png | 脸型、耳朵、鼻子和腮红 |
| 4 | 04-features.png | 眉、眼、嘴 |
| 5 | 05-hair.png | 前发、碎发和双发夹 |
| 6 | 06-badge.png | 地月徽章及投影 |

替换制服胸前的徽章时，使用已对齐的第 6 层。需要 1024 × 1024 的独立透明徽章和马尾展开的备选图时，运行 `python3 export.py output --extras`。

更换表情时从第 4 层开始。双眼虹膜中心约在 (725, 776) 和 (992, 758)，嘴中心约在 (870, 959)，均为导出 PNG 坐标。本图适合正面半身构图，换到侧面或大幅转头时需重画相应轮廓。

## 源码

Work.html 与 work.js 放在一起，双击 HTML 可离线查看。地址末尾加 `?transparent` 可查看透明版本。脚本用 Canvas 2D 曲线、裁剪、笔刷和固定随机种子绘制，不读取参考图。加载 work.js 后可以直接渲染，也可以只渲染表情，按原位置替换第 4 层。视线偏移量用绘图坐标表示，建议先小幅调整。

```js
const portrait = WorkPortrait.render();
const alternate = WorkPortrait.render({layers:['features'], gazeX:-3, gazeY:1, smile:0.65});
const rear = WorkPortrait.render({paper:true, layers:['rear']});
const widerTail = WorkPortrait.render({paper:true, originalTail:true});
```

已安装 Python 3、Playwright 和 Chromium 时，在此目录执行 `python3 export.py` 导出整套 PNG。首次安装可运行 `python3 -m pip install playwright==1.66.1` 和 `python3 -m playwright install chromium`。

已在 Chromium 161.0.8219.4 离线导出。重新用 HTML 渲染两张成图，PNG 与导出结果逐字节一致。将六张分层文件在 Canvas 内按顺序重叠，与透明底成图比较，差异像素为 0。其他绘图软件的透明度取整方式可能略有差异。
