# 匿名信箱和中景留言

## 给访客的说明

进入后点击信封可查看大家的留言、我的留言、收到的回应、我发出的回应。点「写留言」选择城市，或先在「我的位置」选择村庄、地图点或设备位置，再点「在这里写留言」。地图点和设备位置只使用 0.5° 网格中心。手动选择的地名使用目录中的公共代表点。位置随文字保存，撤回区域灯不会删除留言。

原留言公开。回应默认公开，选择「仅对方可见」时只有回应者、原留言作者和有后台权限的审核人员可以查看。私密回应不是端对端加密的私信。每条回应都写给原留言作者。作者在自己留言下补充文字是公开讨论，不能向其他回应者发送私信。地点可不附，点击附带的地点会转动地球并在本机显示对应文字。屏幕共享时请留意私密内容。

访客使用同一浏览器配置文件中的匿名 Cookie。凭证有效期一年，清除 Cookie、切换设备、使用不同域名或隐私窗口会失去原信箱访问权。共用同一配置文件的人也能查看。匿名身份不绑定姓名、私人信件或位置灯凭证。旧版提交的无作者记录仍允许公开回应，不能事后认领或接收私密回应。

新文字不超过 80 个 Unicode 码点，原有城市寄语和生活片段各保留 42 字限制。未经审核的内容只在自己的列表和审核后台可见。可在列表删除自己的内容或举报他人内容。删除原留言后讨论不再展示。信箱没有 24 小时自动删除规则。

## 接口

| 请求 | 行为 |
|---|---|
| GET /api/mail?box=globe | 分页公开原留言，另带当前访客未读数和已审核原留言总数 |
| GET /api/mail?box=sky | 中景候选，最近 40 条及按区段轮换的至多 80 条更早留言 |
| GET /api/mail?box=mine | 自己提交的原留言，包括待审记录 |
| GET /api/mail?box=received | 收到的已审核回应 |
| GET /api/mail?box=sent | 发出的回应，包括待审记录 |
| GET /api/mail?box=thread&id=原留言编号 | 已审核原文及当前访问者有权查看的已审核回应 |
| POST /api/mail | 同源 JSON，action 为 send、read、delete 或 report |

首次 GET 发出 HttpOnly、SameSite=Strict 的随机凭证。HTTPS 使用 Secure 和 __Host- 前缀。Node 反向代理需设置 PUBLIC_ORIGIN 为实际 HTTPS 源。数据库只保存凭证摘要。不可缓存信箱接口，不记录 Cookie 或请求正文。所有列表支持 offset，globe 每页 120 条，个人列表和讨论每页 40 条。

发送请求包含 action、32 位小写十六进制随机 key、text、parent、visibility、place。原帖 parent 为空，visibility 必须为 public。回应 parent 是已审核原帖编号，visibility 为 public 或 private。服务端按原帖计算收件人。place 支持 c:城市名、g 地名编号、a 区域编号，回应可以传空串。其他操作传 action 和 id。重复发送相同 key 只写入一次。

进入后每 20 秒刷新可见页的中景候选和未读提示。公开回应数仅统计审核通过的公开回应。中景只统计已审核的真人原留言，城市寄语和生活片段是独立原帖。预设文案、点灯次数与回应均不参与计数。相机背面、画面拥挤或用户操作期间会减少或暂停飘字。GitHub Pages 静态预览不启用信箱。

## 审核与运行

Node 单机沿用 private/lights.sqlite。首次打开自动增加作者列、表、索引和视图。正式升级前备份数据库。彩排在内存中运行，和正式数据库隔离。仅在受信任的本地控制台执行审核命令，输出可能含私密内容，勿转发、截图或保存到共享日志。

```sh
node tools/review.mjs
node tools/review.mjs approve 消息ID message
node tools/review.mjs reject 消息ID message
```

城市寄语和生活片段仍分别以 wish、activity 审核。信箱中这两类编号以 w: 或 s: 开头，用原审核命令时去掉前缀。举报队列使用 mail_reports 表。审查后根据内容类型处理原记录，并按编号清理已处理的举报。

Cloudflare 使用 0004_mail_author.sql 和 0005_mail.sql。确保 ASSETS 已绑定并应用迁移后再发布。D1 审核示例如下，仅供授权人员使用参数绑定或核对后替换占位符。

```sql
SELECT id,parent,private,label,at,body FROM messages
WHERE approved=0 AND body<>'' ORDER BY at LIMIT 100;
SELECT id,count(*) AS reports FROM mail_reports GROUP BY id;
UPDATE messages SET approved=1 WHERE id=? AND body<>'';
UPDATE messages SET approved=-1,body='' WHERE id=?;
DELETE FROM mail_reports WHERE id=?;
```

检查点包括第三方看不到私密回应和私密计数、原帖删除后的权限、匿名 Cookie 失效、举报和同一请求重试。运行 node --test test/mail.test.mjs，测试只使用隔离数据库。
