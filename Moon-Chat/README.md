# 《同行》小Chat · 月球观测站正面基准

[打开双人演出《初次连接》](../Moon-stage/index.html) · [动作接口与角色接入说明](../Moon-stage/README.md)

## 第一期动态预览

双击 [Chat-motion-offline.html](Chat-motion-offline.html) 就能离线播放 12 秒的循环动画。开启系统的“减少动态效果”时，预览会等待手动播放。

- 默认循环包含呼吸、眨眼、转移视线和微笑。上眼睑落下时遮住虹膜，微笑会带动眉眼和脸颊。衣领和徽章跟随呼吸，眼镜和星形发夹跟随头部轻微起伏。
- 在画面内移动鼠标或用手指滑动可以引导视线。停下约两秒后，视线回到自动动作。点击画面可触发微笑。
- 下方可以暂停、单独触发眨眼和微笑、开关视线跟随。拖动进度条会暂停并定位到相应时刻。

编辑时打开 [Chat-motion.html](Chat-motion.html)，保留 `Moon-Chat` 与 [Moon-motion](../Moon-motion/) 两个同级目录。角色由 `chat.js` 绘制。两人共用 `Moon-motion/motion.js` 的动作曲线、眼睑插值与分层合成，播放器共用 `viewer.js` 和 `viewer.css`。

在自己的页面中依次加载 `chat.js` 和 `../Moon-motion/motion.js`，在异步函数中传入 Canvas 元素。

```js
const motion = MoonMotion.forPortrait(ChatPortrait);
const actor = await motion.create(canvas, {width: 864, paper: false});
actor.frame(1.31); // 按秒定位到第一次闭眼
actor.draw({breath: .6, blink: 0, gazeX: -5, gazeY: 1, smile: .8});
```

`breath`、`blink`、`smile` 取值为 0 至 1，分别表示吸气程度、闭眼程度和笑意。视线向右、向下为正，水平范围为 ±9，垂直范围为 ±6。暂不包含转头、说话口型或独立的头发摆动。

修改源码后，在角色目录运行 `python3 export_motion.py` 更新离线单文件。改动共享代码后，在两个角色目录各执行一次。安装 Playwright、Chromium 和带有 libvpx-vp9 编码器的 FFmpeg 后，运行 `python3 export_motion.py --video` 同时导出 864 × 1080、30 帧每秒的 WebM 视频。

## 静态立绘

![小Chat](Chat-reference.png)

小Chat正面平视，齐下巴的蓬松短发，画面右侧一枚金色星形发夹，戴圆框眼镜。保留月球观测站第一镜的右脸小痣、象牙白高领、藏蓝开衫、蓝色挂绳和地月徽章。

底稿来自小Work的观测站基准图。沿用画布、纸纹、衣服、徽章和输出方式，复用 Moon V3 的虹膜、腮红、金属镜圈及星形发夹画法。脸型、前后发束、眉眼和耳朵按小Chat正面视角调整。头发用不同笔压的短笔触分组绘制，纸纹控制局部着色的深浅。高光跨过多束头发，暗部减少硬边。

## 成图与分层

纸底图 `Chat-reference.png` 和透明图 `Chat-transparent.png` 均为 1728 × 2160。替换制服胸前的徽章时，使用已对齐的第 6 层。需要 1024 × 1024 的独立透明徽章时，运行 `python3 export.py output --extras`。

`layers` 中的八张透明图都使用完整画布。保留透明边距，左上角对齐，按表格顺序从底到顶叠放，正常混合，100% 不透明度。

| 图层 | 内容 |
|---|---|
| 01-back.png | 后发和耳后的碎发 |
| 02-uniform.png | 颈部、开衫、罗纹高领和挂绳 |
| 03-face.png | 脸型、耳朵、鼻子和小痣 |
| 04-features.png | 眉眼、腮红和嘴 |
| 05-hair.png | 前发、刘海和鬓发 |
| 06-badge.png | 地月徽章和投影 |
| 07-glasses.png | 镜框、镜腿、鼻托和镜片反光 |
| 08-star.png | 星形发夹和投影 |

第 2、6 层与小Work基准图文件完全一致。换表情时只需更换第 4 层。导出坐标中双眼中心约为 (717, 744) 与 (1021, 738)，嘴中心约为 (885, 946)。侧脸或大幅转头时需要另画轮廓。

## 离线查看和导出

保持 `Chat.html` 与 `chat.js` 在同一目录，直接打开 HTML。地址末尾加 `?transparent` 可查看透明底。绘图程序只依赖 Canvas 2D，不读取参考图、外部纹理或其他角色文件。

加载脚本后可以单独渲染需要的图层。以下示例让小Chat略向画面左侧看，笑意收一点。

```js
const portrait = ChatPortrait.render({paper:true});
const expression = ChatPortrait.render({
  layers:['features'], gazeX:-3, gazeY:1, smile:.65
});
```

在已安装 Playwright 和 Chromium 的 Python 3 环境里，在本目录执行 `python3 export.py` 即可重新生成整套 PNG。也可执行 `python3 export.py output` 将图像写入单独目录。首次安装可使用 `python3 -m pip install playwright==1.66.1` 及 `python3 -m playwright install chromium`。

在 Chromium 161.0.8219.4 断网环境中验证，导出时网络请求为 0。用 HTML 重新渲染的纸底和透明图与导出的 PNG 逐字节一致。八层在 Canvas 中叠加，与透明图的差异像素为 0。其他软件的透明度取整可能略有差异。
