# 同行 · 2027 跨年 MVP

在太阳和地球之间，回看我们一起走过的路。拖动时间尺可以重访过去，现实中的倒计时仍按北京时间前进。到 2027 年元旦零点，信封才会出现。

![同行桌面版预览](docs/desktop.png)

[手机竖屏预览](docs/mobile.png) · [素材与许可](public/credits.txt)

## 运行与彩排

使用 Node.js 24，无需安装 npm 依赖、构建或访问第三方 CDN。仓库只含虚构样例。首次克隆后在项目目录执行以下命令，用示例初始化本地公共信，已有文件会保留。

    node -e "const fs = require('node:fs'); fs.mkdirSync('private', {recursive:true}); if (!fs.existsSync('private/public.txt')) fs.copyFileSync('examples/public.txt', 'private/public.txt', fs.constants.COPYFILE_EXCL)"

随后启动服务。

    node server.mjs

打开 http://127.0.0.1:8791/ 。PORT 可修改正式服务端口。若 Windows 找不到 node，已安装 WSL Ubuntu-24.04 和 Node 24 时也可运行 wsl.exe -d Ubuntu-24.04 -- node server.mjs。Ctrl+C 停止前台服务。

在另一个终端可运行独立彩排。

    node tools/rehearsal.mjs

打开 http://127.0.0.1:8792/ 。这里使用 examples/ 下的虚构信件和独立模拟时钟，不读正式名单。输入“小月”“月亮”或“  mOoN  ”，进入后等待模拟零点。自提交起约 15 秒后，信封出现，可拆开同一封样信并回看相识日。另试“阿林”可看无纪念日的信，“月亮啊”和匿名都进入公共版。彩排时钟由同一服务内的页面共享，刷新根页面会重置，适合本机依次体验。请勿发布彩排服务。

## 统一入口

所有访问者使用同一条根网址，姓名不会出现在网址里。片头可点击跳过。输入名字后按回车或点击箭头，也可直接点击匿名出发。问候只复述访客刚填写的称呼，匿名问候不带名字。页面只在当前标签页内存中保留会话，刷新后重新输入。

- 在画面上滚轮前推、双指放大或点击地球进入近景。拖动旋转地球，悬停或按住暖白光点查看成都，点击或继续放大进入成都。反向缩放、左上角返回键或 Esc 可以退出。键盘也可用 + 和 - 切换层级。
- 在底部刻度滚动或向右拖动回看，向未来尝试会触发回弹。双击刻度切换日、年两档，点日期选日，方向键步进，Home 回到此刻。点太阳或按 I 查看说明和素材许可。
- 零点前所有访问者只看到统一倒计时和距离，没有常驻信封或匹配提示。开放时间固定为北京时间 2027-01-01 00:00:00。到了零点即使正在回看，也能拆信。只在点击拆信后向服务端取信。
- 拆信成功后，有相识日期才会显示相识位置、回看按钮和从相识日北京时间零点起算的同行里程。无日期的信仅显示正文。信件开头的称呼由寄信人写入正文。
- 正式服务使用服务器系统时间。请勿把本机回环地址发到朋友圈，其他人访问不了。本地运行时请勿改动服务器所在机器的系统时间。

## 写信与导入

正式公共信草稿为 private/public.txt。首次运行正式版没有联系人，所有人都读公共信。把 examples/contacts.json 复制为 private/draft.json，自行改为完整的真实名单。每人一项，aliases 至少一条，met 为可选相识日（2000 至 2030 年的 YYYY-MM-DD）或 null。body 为纯文本，可用 JSON 的 \n 换行。

    node tools/contacts.mjs private/draft.json

命令先校验整份文件，全部通过才会原子替换 private/contacts.json。成功时显示人数。文件须为 UTF-8 JSON 数组，允许 BOM。只做首尾空白清理和英文字母 A-Z 转小写，不折叠内部空格，不做模糊、拼音或全半角转换。别名最长 80 个 UTF-16 单元，不可为空。同一人或不同人之间有重复别名，整批拒绝并提示出错条号。导入是全量替换，空数组会清空名单，请先备份。修改后重新进入页面测试。不要直接编辑正在使用的 contacts.json。

**姓名只是挑选信件的线索。** 任何猜到别名的人都能在开放后看到对应正文与相识日。只写允许他人看到的内容。不要上传真实名单、草稿、信件或备份到 public/ 或代码库，不要分发含真实数据的项目压缩包。Web 服务只对外提供 public/ 下的白名单文件和 API。

## 上线前

- 正式服务仅监听 127.0.0.1。公网需要自有 HTTPS 域名、正确接入及校时的服务器。以反向代理保留 Host，设置 PUBLIC_ORIGIN 为无尾斜杠的完整 HTTPS 源，例如 https://example.org 。不要直接暴露项目目录。关闭代理的请求体记录和 API 缓存。
- 仅当同机代理可靠地用真实来源地址覆盖 X-Real-IP（不透传客户端值）时，才设置 TRUST_LOCAL_PROXY=1。默认忽略访客提供的转发头，按直连地址限流。每个来源滚动 60 秒最多 10 次非空名字尝试、120 次总尝试。姓名超限后仍可匿名，全部超限则稍后再试。共享网络可能共用限额。高流量或多实例需另配网关限流。
- 入口仅返回等长随机会话标识，不返回匹配状态、联系人名或日期。服务端不接受联系人编号。拆信只查当前会话并检查服务端时间。单进程最多 2 万会话，有效期四天，重启后失效，当前标签页可凭原输入自动重试一次。适用于小规模单机部署。
- 开场地平线为艺术化夜景。无 WebGL 2 时沿用二维轨迹和天体静帧，仅支持远景。public 目录约 20.3 MB。缩放时分级加载影像，桌面完整版约 13 MB，触屏、节流模式或纹理尺寸受限的设备采用约 3 MB 的精简版，两套只加载其中一套。需要支持 ES 模块和 dialog 的现代浏览器。尚未实测微信真机、国内公网速度或正式流量。
- 成都锚点为 WGS84 北纬 30.67°、东经 104.06°。近景使用 8192×4096 的地表影像，移动设备按需缩小。亚洲、盆地和平原分别使用宽 4200、960、136 公里的局部影像。最终画面长边约 116 公里。地表着色器按经纬度连续混合，镜头停在城市上空。近景和特写用 JPL 地心向量、黄赤交角及地球恒星时近似计算太阳照射方向。远景保留原有的投影光照。
- 城市地表采用 2024 和 2025 年 3 月的 Sentinel-2 真彩色影像及 Copernicus DEM 坡度阴影，夜间亮度由 VIIRS 夜光、地表反射率和 © OpenStreetMap contributors 路网合成。时间尺控制光照，建筑、道路和云层不提供历史复原。来源、处理和再分发要求详见 [素材与许可](public/credits.txt)。
- 运行 node --test 验证服务、限流、导入、轨道和时间模块。Edge 桌面及移动尺寸模拟另行验收。

## 科学口径与素材

- [JPL DE440s](https://ssd.jpl.nasa.gov/ftp/eph/planets/bsp/de440s.bsp) 和 [Skyfield](https://rhodesmill.org/skyfield/) 生成 public/orbit.bin。2000 至 2030 年每 6 小时取一次地心相对太阳中心的 J2000 黄道坐标和累计弧长。用连续 TDB 间隔对速率作梯形积分，浏览器使用三次插值。运动路径为近似的一圈轨迹投影，天体放大，光照、姿态、日冕和历史云层为示意。复算需要 Python、numpy、skyfield 和本地星历文件，执行 python tools/ephemeris.py /path/to/de440s.bsp。
- [NASA Blue Marble Next Generation](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography/) 2004 年 12 月，NASA Earth Observatory。夜景使用 [NASA Black Marble 2016](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/)，NASA Earth Observatory / Joshua Stevens，Suomi NPP VIIRS 数据。
- 太阳以 [SDO/AIA 304 Å](https://sdo.gsfc.nasa.gov/data/) 2026-12-29 11:58 UT 快照为纹理基础。Courtesy of NASA/SDO and the AIA, EVE, and HMI science teams.
- WebGL 模拟光球翻涌、日冕流动和日珥喷发。拖动时间尺时，每天对应 3 秒动画，可来回查看，停下后继续播放。喷发位置和时刻在每次打开页面时随机生成，属于视觉模拟。大型日珥间隔 15 至 45 秒，每次持续约 9 秒，避开前两次喷发方位。峰值时曝光短暂增强，镜头星芒保持 ±28°。系统启用减少动态效果时停止自主播放。
- 地球以两倍宽高渲染后缩小，平滑轮廓和夜间灯光。大气亮面始终朝向太阳，蓝色边缘随地球自转和云层变化。
- 云层来自 [Solar System Scope](https://www.solarsystemscope.com/textures/)，按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 缩放、灰度化、转 WebP 并进行实时光照。
- [Three.js r180](https://github.com/mrdoob/three.js/tree/r180)、[Photosphere](https://github.com/thijs-hakkenberg/photosphere)、[glsl-studies](https://github.com/gokayfem/glsl-studies) 及着色器来源和字体许可见 [public/credits.txt](public/credits.txt)。请随分发保留署名和许可。
