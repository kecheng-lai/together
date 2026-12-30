# 《同行》多人共享点灯后端审计

审计基线：`bca35a6`（2026-12-30）。范围：Cloudflare Worker、D1 迁移、共享点灯输入、公开读取、缓存、前端同步与现有自动化测试。Node 单机版继续作为私有信件服务保留，不在本次重写范围内。

## 结论摘要

现有实现已经具备多人共享点灯的基本闭环：公共 Worker 和 D1 是唯一共享数据源，写入不依赖浏览器在线，D1 持久化，任何访客都能读取同一份汇总和最近记录。主要缺口不是“缺少数据库”，而是跨 Worker 实例的缓存一致性、历史抽样、输入边界、故障降级和自动化测试覆盖。

## 原有实现情况

### 已完成

| 项目 | 现状 |
| --- | --- |
| 共享持久化 | `cloudflare/worker.mjs` 的 `POST /api/lights` 写入 D1 的 `lamps` 表；D1 绑定为 `DB`，不依赖单个浏览器或页面在线。 |
| 数据结构 | `cloudflare/migrations/0001_lamps.sql` 定义 `seq INTEGER PRIMARY KEY`、`id TEXT UNIQUE NOT NULL`、`nonce TEXT UNIQUE NOT NULL`、城市、经纬度、服务器时间、寄语、生活片段及两套独立审核字段。 |
| 服务端定位 | `tools/lamp-input.mjs` 只按服务器 `public/cities.mjs` 城市目录查坐标；请求中的 `lon`、`lat` 等额外字段会被拒绝。 |
| 请求校验 | 要求 `application/json`、4 KiB 请求体上限、`city`/`key`/`wish` 字符串、32 位小写十六进制请求键、文本最多 42 个 Unicode 码点，并拒绝控制字符、代理项、双向控制符和 `<>`。 |
| 幂等与并发 | 请求键经 SHA-256 摘要写入 `nonce`；同一 D1 batch 内执行 `INSERT ... ON CONFLICT(nonce) DO NOTHING` 和按 `nonce` 读取，依赖唯一约束与 batch 事务，重复请求返回原事件及 `repeated: true`。 |
| 服务器时间 | 写入时间取 Worker 的 `Date.now()`，不接受客户端时间。 |
| 共享读取 | `GET /api/lights` 返回全表 `GROUP BY city,lon,lat` 的 `places`、由 `places` 求和的 `total`、最近 20 条、历史记录和已审核生活片段。`total` 来自全量汇总，不因最近/历史条数上限而截断。 |
| 审核隔离 | 未审核寄语用 `CASE WHEN approved=1 THEN wish ELSE NULL END` 隐藏；生活片段只查询 `reviewed=1 AND activity<>''`；两套审核互不授权。 |
| 跨源保护 | 写入必须有同源 `Origin`；存在 `Origin` 的读请求也必须同源；`Sec-Fetch-Site: cross-site` 被拒绝。响应不带 CORS 允许头。 |
| 基础限流 | Worker 使用 `READS`/`WRITES` 两个 rate-limit binding，以 `CF-Connecting-IP` 为 key；业务表不写 IP。binding 缺失或异常时按 503 失败关闭。 |
| 前端轮询与失败保留 | `public/lanterns.mjs` 20 秒轮询，页面回到前台会刷新；仅在成功响应后替换当前快照，异常时保留上次有效数据。POST 超时/失败时保留同一个 `requestKey`，用户重试可复用幂等键。 |
| 现有测试 | `test/worker.test.mjs` 使用 `:memory:` SQLite 适配 D1 batch，覆盖基础幂等、坐标、跨源、限流、审核隔离；`test/lamps.test.mjs` 覆盖 Node 版点灯并发、持久化、审核和前端光晕。 |

### 部分完成

1. **跨实例失效**：Worker 的 `cached`/`until` 是模块级变量，只在当前 isolate 内有效。写入后仅把本实例的 `until` 清零，其他 Worker 实例最多继续返回约 3 秒的旧快照。模块级缓存还跨 `env.DB` 共享，测试或多绑定环境可能串快照。
2. **历史抽样**：Node 版会随机选取一段较早记录；Worker 版 `ORDER BY seq LIMIT 12` 实际总是取最早的 12 条，`seq` 有空洞时还可能与最近 20 条重复。最近的 `max(seq)-20` 也不是按行排除最近 20 条的安全写法。
3. **前端恢复同步**：`visibilitychange` 和20 秒轮询已有；但没有监听 `online` 与 `pageshow`，网络恢复或从 bfcache 返回时点灯快照不能立即刷新，只能等下一次轮询或可见性事件。
4. **请求体边界**：流式计数能在超过 4096 字节时取消并返回 413，但不会先检查声明的 `Content-Length`；读取过程与取消异常也缺少更明确的处理。
5. **API 错误语义**：所有失败（400/403/405/413/415/429/503）都返回同一个 `{"error":"unavailable"}`，不利于定位客户端输入错误；前端目前只依赖 HTTP 状态码，因此可以在保持兼容的前提下区分错误码。
6. **响应安全头**：静态资源有 `_headers` 安全头，JSON API 目前只有 `Cache-Control: no-store`，缺少 `X-Content-Type-Options`、`Referrer-Policy` 等基础头。

### 未完成 / 需要评估

1. **多实例即时可见性**：D1 是强一致的共享源，但 Worker 实例内的缓存不是共享失效的。需要保留“少读 D1”的缓存目标，同时让不同实例在任意写入或审核变更后下一次读取就能发现新版本。
2. **边缘限流不是全局额度**：Cloudflare Workers Rate Limiting 按边缘节点执行且最终一致，同一来源跨节点、跨区域可能突破单节点额度。当前没有全局统一限流，也没有把 IP 持久化。对于免费额度下的共享点灯，应保留同源保护、请求体积上限、幂等唯一约束和每节点限流，并明确这一局限，不应引入付费套餐或额外个人数据来假装全局限流。
3. **数据库约束边界**：文本长度、字符集、审核取值只在应用层校验；直连 D1 控制台的管理员写入不受 CHECK 约束。现有表已有主键、两个唯一约束和 `places`/`published` 索引，但生活片段查询可增加更贴合的 partial index；不重建已有表，避免破坏已应用的 `0001` 迁移和生产数据。
4. **故障降级**：当前 D1 异常会统一返回 503，不会泄露内部错误；但在缓存已过期且 D1 故障时没有服务端最后快照降级，需要明确“有缓存时的只读降级”和“无缓存时 503”的行为。
5. **自动化覆盖不足**：现有测试没有覆盖 100 个并发请求、同一键并发 100 次、多城市并发、跨 Worker 实例缓存一致性、旧快照保留、D1 故障降级、网络超时后的前端重试，以及 `visibilitychange`/`online`/`pageshow` 恢复同步；也没有直接断言公开响应不包含 IP。
6. **线上验收证据有限**：本次只能做只读 HTTP 探测和静态配置检查；是否已在 Cloudflare 控制台正确绑定 D1、生产库已执行的迁移列表、已部署代码版本和 D1 持久化状态，若无法获得 Wrangler 登录态与账号访问，就只能标注为未验证，不能声称已经完成线上验收。

## 本次计划

保持 Workers + D1 架构和现有 API 兼容，按以下顺序处理：

1. 新增向后兼容的迁移，引入版本戳并让插入、更新、删除在同一事务内递增；Worker 每次读取先做轻量版本检查，版本变化立即刷新实例缓存，未变化时继续使用现有 3 秒缓存。
2. 修正历史抽样查询，用最近 20 条的边界 `<` 加随机偏移抽样，保证不重复、不遗漏统计；保留全量 `total`。
3. 加固请求体读取、错误码、响应头和故障降级；保持同源保护、限流、唯一约束与 D1 batch。
4. 为前端增加 `online`/`pageshow` 恢复刷新，保留失败时的最后一次有效快照，并验证超时后重试复用同一请求键。
5. 使用隔离的 SQLite/D1 适配器补齐并发、幂等、统计、审核、故障、多实例和前端恢复同步测试；运行全量 `node --test`。
6. 尽可能只读检查 Wrangler 绑定、迁移状态与线上 API；无法访问的部分明确列为未验证，不向正式库写入测试灯光。


## 整改实施结果（最终报告）

实施提交：`0da9cfe`。以下“已完成”均以隔离测试和实际部署结果为准；线上真实写入的限制单列在“尚未解决/未执行”中。

### 修改文件

| 文件 | 变更 |
| --- | --- |
| `cloudflare/worker.mjs` | 可注入时钟的 `createWorker()`；每实例缓存加 D1 版本检查；写入清本实例快照；历史随机抽样；更严格的来源与请求体检查；错误码和响应头；D1 故障时的只读降级。API 路径和成功响应字段保持兼容。 |
| `cloudflare/migrations/0002_feed_revision.sql` | 新增 `feed_meta`、三个版本触发器、`published_story` 部分索引。`0001_lamps.sql` 未改动。 |
| `public/lanterns.mjs` | 校验响应结构，失败或非法响应保留最后有效快照；新增 `online` 和 `pageshow` 时刷新；隐藏标签页不新增请求。 |
| `public/main.mjs`、`public/index.html` | 仅更新缓存版本引用为 `camp2`，确保新前端资源生效；无美术修改。 |
| `docs/cloudflare.md` | 说明版本缓存、并发快照、降级窗口、错误码、限流局限和前端恢复同步。 |
| `test/worker.test.mjs` | 扩展迁移结构、输入/跨源/体积、审核、限流、隐私和响应头测试。 |
| `test/worker-concurrency.test.mjs` | 新增 A/B 与持久化、100 并发、同键100重试、多城市统计、多 Worker 实例、D1 故障测试。 |
| `test/lanterns-sync.test.mjs` | 新增可见性/联网/bfcache 恢复同步、失败保留、超时重试复用请求键的集成测试。 |
| `tools/d1-test-harness.mjs` | 仅测试使用的隔离 `node:sqlite` D1 适配器，模拟 batch 事务与 D1 结果元数据。 |
| `docs/lamp-backend-audit.md` | 本审计与最终报告。 |

未重写现有数据库或另建数据库，不涉及 `private/lights.sqlite` 或正式信件端点。

### 数据库结构变化

- 保持 `lamps` 原表不变：`seq` 整数主键、`id` 与 `nonce` 两个唯一约束、城市/经纬度/服务器时间、`wish`/`approved`、`activity`/`reviewed` 都保留。
- 新增 `feed_meta(id INTEGER PRIMARY KEY CHECK (id=1), version INTEGER NOT NULL)`，迁移插入初始行 `(1,1)`。
- 新增 `lamps_feed_insert`、`lamps_feed_update`、`lamps_feed_delete` 三个 AFTER 触发器，在同一个 D1 事务内递增 `version`，覆盖 Worker 写入、D1 控制台审核和删除。
- 新增 `published_story`：`lamps(seq) WHERE reviewed=1 AND activity<>''` 的部分索引；保留原有 `places` 与 `published`。
- 迁移可重复执行（`IF NOT EXISTS` / `INSERT OR IGNORE`）。已在本机 Wrangler 隔离库和生产远程 D1 应用，未修改 `0001` 校验。

### 并发与持久化测试结果

测试命令为 `node --test`（Node v24.22.3）；最终结果：**91 项，90 通过，0 失败，1 跳过**。跳过项是仓库原本就不含正式公共信的可选测试，与本次改动无关。

| 验收项 | 结果 |
| --- | --- |
| A 点灯，B 读取 | 通过。不同调用方共享同一 D1 快照，B 读取 `total=1`、同事件 ID。 |
| A 关闭页面后 B 仍能读取 | 通过。写入后不再依赖 A 的任何请求或连接。 |
| 页面刷新/服务重开仍存在 | 通过。新 Worker isolate 读取到同一事件；关闭 SQLite 连接后从文件重开仍为 `total=1`。 |
| 100 个不同请求键并发 | 通过。5 个城市、100 个请求全部 200，100 个唯一事件，100/100 `repeated=false`，数据库恰好 100 行。 |
| 同一请求重复提交 100 次 | 通过。并发 100 次全部 200，1 次 `repeated=false`、99 次 `repeated=true`，事件 ID 唯一，数据库 1 行；换文本复用同键仍指向原事件。 |
| 多城市并发与统计 | 通过。成都/北京/上海/伦敦/纽约各 20 次，`places` 计数正确、`total=100`，与全表一致；`feed_meta.version` 只在真正插入时从 1 增至 2。 |
| 历史抽样与上限 | 通过。100 行时返回 20 条最近加 12 条更早记录，共 32 个唯一 ID；抽样全部严格早于最近 20 条，无重复；`total` 仍为全量 100。实际 workerd 本地运行也验证了该 SQL 路径。 |
| 多 Worker 实例读取一致性 | 通过。B 先缓存空快照，A 在另一实例写入后 B 下一次读取立即看到（测试时钟完全未推进，排除 TTL 生效）；D1 直接审核同样因触发器立即反映。 |
| D1 故障降级 | 通过。无快照时读取/写入均 503 `unavailable`，失败写入不落库；有最近验证快照时 60 秒内只读返回，超时后 503；D1 恢复后重新读取成功。 |
| 网络超时/响应丢失后重试 | 通过。第一次 Worker 已写成功但响应被模拟超时，前端保留请求键；第二次重试使用相同 32 位请求键，Worker 返回原事件，数据库仍只有 1 行，前端接受并关闭弹窗。 |
| 前端恢复前台重新同步 | 通过。隐藏时 `visibilitychange` 不新增请求；恢复可见、`online`、`pageshow` 都立即刷新；读取异常或非法响应保留上次有效数据，随后成功恢复；20 秒定时轮询仍工作。 |

### 安全测试结果

- 输入：非法 JSON/UTF-8、空请求体、错误 Content-Type、超 4 KiB 请求体、额外 `lon`/`lat`/`approved`/`at`、未知城市、非法/大写/短请求键、超长中英文、控制字符、`<>`、双向控制符均被拒绝；64 个字符键摘要和小写 32 位十六进制格式保持原规则。
- 定位与服务端时间：只使用服务器城市目录的唯一坐标和服务器时钟；客户端不能自报经纬度或时间。
- 跨源：无 Origin 的 POST、其他 Origin、`Sec-Fetch-Site` 的 `cross-site`/`same-site` 均拒绝；同源 GET/POST 正常工作，无 CORS 允许头。
- 审核隔离：未审核寄语/生活片段不出现在 POST 响应或公开 feed；`reviewed=1` 只发布片段，`approved=1` 只发布寄语；拒绝后内容清空并消失。公开缓存版本随审核更新。
- 隐私：响应和公开 feed 不含请求键摘要、nonce 或来源 IP；D1 表没有 IP/姓名/邮箱列；测试断言来源地址不会出现在 JSON 中，CF 限流 key 只在限流 binding 内使用。
- 限流：每个方向的 binding 被调用并记录来源 key；写超限返回 429、`Retry-After: 60`、`slow_down`；binding 缺失或抛异常按 503 失败关闭。保留每来源每节点每分钟读180、写8的现有配置。
- 管理面：`/api/identify`、`/api/letter` 和其他未知路径仍为 404；没有向普通访客暴露审核或数据库管理接口。
- 性能：最坏情况下每次 GET 多一次轻量 `feed_meta` 查询；完整快照仍是同实例约3秒缓存，写入或审核通过版本立即失效。未增加前端轮询频率。

### 部署与线上验收结果

本次使用已有 Wrangler OAuth 登录态完成部署，未写入任何正式点灯测试数据。

- Wrangler 4.177.0 识别到 `env.DB` 绑定 `together-2027-lights`（D1，database_id `e6f2c8c7-bd35-4736-a058-97ce4eb23fa5`）以及 `env.READS`（180/60s）、`env.WRITES`（8/60s）。
- 部署前远程迁移清单只有 `0002_feed_revision.sql` 待执行；执行 `d1 migrations apply DB --remote` 成功（7 命令），之后清单显示 `No migrations to apply!`。
- `wrangler deploy --config wrangler.live.jsonc` 成功，当前线上版本 **`c06b63ad-1590-424c-82ee-c33cad60a92f`**，创建时间 `2026-12-30T01:04:30Z`，部署记录显示 100% 流量指向该版本。
- 只读远程 D1 验证（`rows_written=0`）：`lamps=0`、`feed_meta.version=1`、版本触发器=3、`published_story` 索引=1；数据库由 `v3-prod` 提供，区域 APAC/SIN，绑定与持久化配置可用。部署前正式库本来为空，测试始终没有向正式库写入点灯。
- 线上 HTTP 只读探测：`GET /api/time` 200、`GET /api/lights` 200 且返回 `{"places":[],"total":0,"events":[],"stories":[]}`；两者均有 `Cache-Control: no-store`、`X-Content-Type-Options: nosniff`、`Referrer-Policy: no-referrer`。
- 线上代码生效探测：静态首页引用 `main.mjs?v=camp2`，公开 `lanterns.mjs` 含 `online` 与 `pageshow` 监听；发送一个同源 `Content-Type: text/plain` 的非法 POST，返回 415 和新错误结构 `{"error":"unsupported_media_type"}`。该请求在写库前被拒绝，随后远程 D1 仍为 `lamps=0`、`changed_db=false`、`rows_written=0`。
- 本地实际 workerd/Wrangler + 迁移后的隔离 D1 还做了运行时冒烟：写请求、重复键、429、跨源、37 条记录后的 32 条去重抽样均符合预期。此数据只存在于已忽略的本地 `.wrangler` 隔离库，不在生产。

### 尚未解决 / 未执行

1. **线上真实多人写入未执行**：遵守“不要直接向正式数据库写入测试数据”，没有在生产库创建测试灯光，因此没有生产库上的真实多人写入/重启实证。生产库目前 `lamps=0`；共享链路由同一 Worker/D1 代码的隔离并发测试、实际 workerd 本地冒烟和线上只读/非法请求探测共同验证。
2. **边缘限流不是全局统一额度**：Cloudflare Rate Limiting 在各边缘节点分别、最终一致执行；同一来源跨节点仍可能超过单节点限额。本次保留该架构并明确限制，没有引入 IP 持久化、付费套餐或假装全局限流；若需要严格全局限流，应增加外层网关或经评估的付费能力。
3. **客户端可见延迟**：写入/审核后的下一次 Worker 读取不会读到旧版本，但其他访客页面仍靠约 20 秒轮询或回到前台/恢复联网/bfcache 返回时刷新；这不是 WebSocket 实时推送。没有增加轮询频率来控制请求量。
4. **数据库约束仍以应用层为主**：`lamps` 表没有文本长度、字符集、审核状态的 CHECK 约束，D1 控制台管理员可绕过 API；Worker 是所有公开写入的唯一入口。未重建旧表以免影响既有生产数据。
5. **D1 故障只读窗口**：已有最近验证快照时最多 60 秒返回公开的旧快照，之后 503；这是可用性/审核时效之间的折中，已在部署文档注明。
6. **Node 单机版**：继续按文档单进程使用独立 SQLite；它的 `lights.add` 先查后插不面向多进程并发，本次 Cloudflare 目标不改变它。正式信件仍不走公共 Worker。