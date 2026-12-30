# Cloudflare 公共版

入口为 https://together-2027.sail-with-earth.workers.dev/ 。Worker 为 together-2027，静态资源只从 public 构建。D1 绑定 DB 指向现有的 together-2027-lights，位置提示为 APAC。只有 API 需要执行 Worker。D1 与单机 SQLite 是不同的数据库。不跨环境导入访客数据。

## 匿名信箱上线准备

迁移 0004 和 0005 为城市点灯表增加可空的作者摘要，建立 messages、mail_reports 和 mail_roots。新 Worker 需要完整迁移。匿名信箱和私密回应的权限、审核命令见[信箱说明](mailbox.md)。此功能不开放 Node 版的名单或私人信件接口。每个可见页面每分钟增加约三次信箱读取。禁止边缘缓存信箱响应，部署前核对后台审核权限及隐私说明。

## 位置灯上线准备

发布脚本从 wrangler.jsonc 读取静态资源绑定 ASSETS 和定时任务，迁移包含 0003_presence.sql。公开地点编号由 Worker 从静态分片核对，定时任务每 15 分钟清理过期记录。新页面每个可见标签页每分钟额外读取约三次 /api/presence。旧版城市寄语服务与这张表独立。不要把新位置接口的数据混入寄语和信件。公开部署前完成[数据和地图服务评估](location-lights.md)。

## 同步发布

遵循[仓库同步原则](../AGENTS.md)。每次向 main 推送后，GitHub Actions 的 Cloudflare production 工作流会运行 Node 24 测试。要自动发布，请在仓库的 Actions secrets 中设置仅针对目标账号、可编辑 Workers Scripts 和 D1 的 `CLOUDFLARE_API_TOKEN`，并在 Actions variables 设置 `CLOUDFLARE_ACCOUNT_ID`。配置后可以从 main 手动触发工作流。没有令牌时工作流只核对线上版本，发现差异会失败，需要从已授权的发布机部署并重新核验。

手动发布使用 Node 24 和 Wrangler 4，首次使用 `wrangler login` 登录。确认测试通过并将本次改动提交、推送至 main，再从仓库根目录执行发布。已启用自动部署时避免重复发布。

```sh
node --test
git push origin main
node tools/publish.mjs
```

脚本只接受工作区干净且与远端 main 一致的提交。它按名称查找现有 D1，临时生成绑定配置，依次试构建、列出待执行迁移、查询恢复书签、应用迁移、发布和核验。脚本不新建或重置数据库。不要将 OAuth 或 API 令牌写入仓库。若发布受阻，明确说明本地与线上的差异，处理后再运行发布流程。

可以单独执行 `node tools/verify-public.mjs`，只读比对首页与关键资源内容，检查校时、点灯、位置和信箱接口，并确认私人接口不可用。GitHub Pages 只提供静态预览。

本地调试 Worker 使用 `wrangler d1 migrations apply DB --local` 和 `wrangler dev --local`。生产发布只上传公开资源与 Worker 代码。禁止把彩排进程、private、examples 或数据库文件映射为公开路径。不要在正式库发送测试灯光。回滚使用 Workers 控制台的版本记录，回滚代码不会撤销 D1 迁移。

## 审核与边界

城市寄语接口仅接受地点、一次性重试键和两段可选纯文本。由服务端解析坐标并记录时间。寄语和活动字段独立审批。授权审核员可在 D1 控制台对照事件 ID 单独处理。审批前排除个人信息和不适合公开的内容。以下是 SQL 模板，用实际审核过的 ID 替换占位符，每个字段只执行一项决定。

```sql
UPDATE lamps SET approved=1 WHERE id='EVENT_ID' AND approved=0;
UPDATE lamps SET reviewed=1 WHERE id='EVENT_ID' AND reviewed=0;
UPDATE lamps SET approved=-1, wish='' WHERE id='EVENT_ID';
UPDATE lamps SET reviewed=-1, activity='' WHERE id='EVENT_ID';
```

`0002_feed_revision.sql` 增加 `feed_meta` 单行版本号和三个触发器。每次 Worker 读取先做一次轻量版本查询：版本未变且距上次完整读取不足约 3 秒时复用实例内快照；版本变化（其他 Worker 实例写入、D1 控制台审核或删除）则在本次读取立即重读。汇总、最近 20 条、较早随机抽样 12 条和生活片段在同一个 D1 batch 快照中读取，因此统计和事件不会因并发写入不一致。`total` 始终由全量城市汇总求和，不因抽样上限变化。D1 故障或 `0002` 尚未执行时不写缓存降级：缺少版本表时直接读取；已有最近 60 秒内验证过的快照时只读返回该公开快照，否则返回 503；写入失败一律返回 503 且不落库。

每来源每分钟限读 180 次、写 8 次，Cloudflare 速率限制在各边缘节点分别执行，并非全局统一额度；同一来源跨节点可能超过单节点限额。Worker 不把来源地址写入 D1，也不在响应中返回来源地址。Cloudflare 仍会在提供服务时处理网络请求。需要严格全局限流时应在外层网关或另行评估的付费能力中实现，不得自动升级套餐。

失败响应使用稳定错误码：400 `bad_request`、403 `forbidden`、404 `not_found`、405 `method_not_allowed`、413 `payload_too_large`、415 `unsupported_media_type`、429 `slow_down`、503 `unavailable`。JSON 响应带 `Cache-Control: no-store`、`X-Content-Type-Options: nosniff` 和 `Referrer-Policy: no-referrer`，429 带 `Retry-After: 60`。前端 `public/lanterns.mjs` 在 `visibilitychange` 恢复可见、`online` 和 `pageshow` 时重新读取；失败或响应结构不合法时保留上次有效快照，20 秒轮询不变。提交响应丢失时保留同一请求键，重试仍由 `nonce` 唯一约束去重。

当前按免费额度运行。每个持续打开的标签页每分钟约有三次校时和三次点灯读取，大流量前需实测 Workers 请求量、D1 读取行数、写入、限额和移动网络。城市统计按全表汇总，流量增长时应增加聚合缓存。额度不足可能导致校时或点灯失败。不得自动升级付费计划。参考 [Workers 限额](https://developers.cloudflare.com/workers/platform/limits/)、[D1 价格](https://developers.cloudflare.com/d1/platform/pricing/)。

如需正式信件，应沿用 README 的私有 Node 单进程与持久化卷部署要求，可使用受控的 Cloudflare Tunnel 作为 HTTPS 入口。不要把姓名或信件放入公共 Worker、公开资产或点灯库。当前版本没有配置此通道。
