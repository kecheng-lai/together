# Cloudflare 公共版

入口为 https://together-2027.sail-with-earth.workers.dev/ 。Worker 为 together-2027，静态资源只从 public 构建。D1 绑定 DB 指向新建的 together-2027-lights，位置提示为 APAC。只有 API 需要执行 Worker。D1 与单机 SQLite 是不同的数据库。没有导入正式数据。

## 发布

使用 Node 24 和 Wrangler 4。首次登录执行 `wrangler login`。现有发布机的 wrangler.live.jsonc 只存放该环境的配置和 D1 绑定 ID，已忽略。新发布机从 wrangler.jsonc 复制一份，将 Cloudflare 控制台中对应数据库的 UUID 填入 d1_databases[0].database_id。新环境使用独立的 Worker 名和 D1 名，并预先创建对应数据库。不要将 OAuth 或 API 令牌写入配置。

```sh
node --test
wrangler d1 migrations apply DB --local
wrangler dev --local
# 确认服务名、绑定环境和迁移内容，再发布
wrangler deploy --config wrangler.live.jsonc --dry-run
wrangler d1 migrations apply DB --remote --config wrangler.live.jsonc
wrangler deploy --config wrangler.live.jsonc
```

部署时 Wrangler 执行 tools/public-build.mjs cloudflare。只上传公开资源与 Worker 代码。禁止把彩排进程、private、examples 或数据库文件映射为公开路径。上线后检查首页入口版本、/api/time 的 no-store、/api/letter 与 /api/identify 不可用。不要在正式库发送测试灯光。回滚使用 Workers 控制台的版本记录，回滚代码不会撤销 D1 迁移。

## 审核与边界

公开版仅接受地点、一次性重试键和两段可选纯文本。由服务端解析坐标并记录时间。寄语和活动字段独立审批。授权审核员可在 D1 控制台对照事件 ID 单独处理。审批前排除个人信息和不适合公开的内容。以下是 SQL 模板，用实际审核过的 ID 替换占位符，每个字段只执行一项决定。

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
