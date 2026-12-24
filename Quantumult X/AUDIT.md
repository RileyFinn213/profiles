# Surge → Quantumult X 离线转换与兼容性审计

## 结论

已通过 Surge MCP 的 `list_modules`、逐个 `get_module` 收集 **17/17 个 enabled 模块**，原文与 MCP 回包均已本地保存。没有调用任何修改、导入、重载、执行或启用配置的接口；没有执行下载的第三方脚本，也没有请求音乐、歌词、播放流或私有订阅。

本次分类：**可直接转 4 个、部分可转 3 个、不可直接转/本次不交付启用项 10 个**。其中可直接转包括 1 个只有分流、没有重写的模块。**ready 合并文件实际包含 29 条重写**：搜图 1、高德 25、Google 2、BoxJs 1；另有 **5 条分流**（定位 2、高德 3）。不能把 17 个模块全部宣称已等价转换。

“可直接转”指与所读 QX 手册的语法、脚本使用 API 及可辨认逻辑相符，**不是 QX 实机测试通过**。ready 是人工导入前的已静态核查候选，不会自行安装。联网服务或 App 数据结构变化、系统跳转限制、资源优先级均可能影响实际效果。

## 文件与安全边界

- `ready/Rewrite/All.snippet`：合并重写资源，**没有 `[rewrite_local]` 段头**，只有一条合并后的 `hostname`。不要直接当完整 QX 配置使用。
- `ready/Rewrite/SearchArtifact.snippet`、`Rewrite/AMap.snippet`、`Rewrite/Google.snippet`、`Rewrite/BoxJS.snippet`：可分别选择，避免不需要的会员显示修改或高权限 BoxJs。
- `ready/scripts/SearchArtifact.js`、`ready/scripts/chavy.boxjs.js`：冻结的已审计原作者脚本，**须先手动复制到 QX 的本地 Scripts 目录**；保留原脚本内容，没有兼容壳。重写引用的是这些本地文件名，不会随上游悄悄更新。
- `ready/Rule/Converted.rules`：另存的分流，内容无段头，粘贴至 QX `[filter_local]`，不导入重写。
- `optional/15-12123.DISABLED.txt`、`optional/16-bilibili.DISABLED.txt`：全部注释的人工核对材料，不能直接启用。`optional/12123-original.js` 是存在日志隐私风险的原件，未放进 ready。
- `audit/scripts.md`：每个 Script 条目的类型、来源、下载文件、SHA256、API 与 binary/argument 标记；每条脚本的功能判定结合下面对应模块说明阅读。
- `script-inventory.json`：25 个唯一远端脚本来源中成功下载 **23 个**；高德原脚本 TLS 验证失败，京东脚本 HTTP 403，均未关闭 TLS 校验或绕过访问限制。
- `audit/jq-tests.json`：10 条内联 jq 均通过系统 jq 编译测试，并对 3 种合成 JSON 测试；严格依赖字段结构的表达式可能对不合格式的测试失败，原样记录，不包装为成功。系统 jq 与 QX jsonjq 的版本差异、真实响应仍待设备确认。
- `audit/module-counts.json`：原文各段非注释行统计；包含参数占位行，不等同实际展开后的运行行数。
- `raw/01.sgmodule` 至 `raw/17.sgmodule`、`raw/*-decoded.json`、`raw/list_modules.json`：私密原件，**不要打包公开分享**；订阅地址、参数、私网快照和凭据可能存在于这些文件。没有读取存储中的真实 Cookie/token，也没有访问任何私有快照。
- `official/`：已取得的作者配置与下载记录，**仅参考，不是已启用资源**。作者 B站 snippet 自带任务段与 active 行，不要误导入；高德新版可能扩大过滤范围，不并入等价转换。

导入前先备份自己的 QX 配置；只合并选中的 hostname，不要覆盖原 MITM 列表。只在理解作用后安装、信任 QX 证书并手动启用相关功能。本次没有复制 Surge CA、证书密码或跳过服务器证书校验参数，也没有触碰任何线上证书设置。

## 判定依据与参数限制

已读取 `/var/minis/skills/surge-config/SKILL.md`、`reference/module.md` 和 `/var/minis/workspace/qx-manual.txt`。Surge 模块的 `%APPEND%` / `%INSERT%`、`#!arguments` / `{{{参数}}}` 不是 QX 重写语法；不能照抄。QX 没有这里可证明等价的 Surge Panel、`$httpAPI`、generic 面板返回值或 `profile-reloaded` / `engine-started` 事件。

`get_module` 返回原文，不提供已保存的参数值。因此只确认模块整体 enabled，**不猜测 Telegram 客户端、Cookie 捕获开关、Spotify 设置以及 B站扫码/APP/大积分条目的真实启用状态**。未对这些占位符强行填默认值并宣称恢复用户设置。多个模块前插规则的相对优先级也未凭列表顺序推断。

QX 手册明确支持 `$task.fetch`、`$prefs`、`$notify` 和对应重写上下文；不是把 `$httpClient` 名字换掉就算兼容。Surge 请求脚本若返回 `{response:{...}}`，QX 需要适当的 echo 模式及不同的顶层响应结构。binary/protobuf、`engine=webview`、body size、超时与调度语义均不能按语法替换认定等价。当前手册没有给出足以证明全部二进制场景兼容的保证。

## 逐模块审计

### 01 Reloc Anti-Snapback — 可直接转（仅分流）

原模块未声明作者。原始 2 条 `DOMAIN ... REJECT` → 2 条 `host ... reject`，在 `Rule/Converted.rules`。没有 URL 重写、脚本或 MITM。会阻断 Apple 定位校验域名，可能影响位置功能；不保证任何虚拟定位效果。

### 02 搜图神器 — 可直接转（1 条重写）

原作者 lutqhysky；脚本来源 Alex0510/Eric。220 字节脚本仅使用 `JSON.parse($response.body)`、修改字段、`$done({body:...})`，无 Surge 专用 API；可用于 QX `script-response-body`，已冻结到本地脚本。

**副作用**：把 `vipType` 改为 1024，同时覆盖用户名和头像，不只是广告过滤。它仅改变客户端看到的数据，不能承诺真实会员、服务端权限或购买授权。JSON 或 data 缺失时原脚本可能报错，未自造兜底兼容壳。不需要这类资料修改的用户应排除该 snippet。

### 03 Airport Traffic Usage — 不可直接转（1 Panel + 1 generic）

原模块未声明作者；脚本来源 RileyFinn213/profiles。依赖 `$argument`、`$httpClient`、`$persistentStore` 与 Surge 面板返回值。最多 6 组私密订阅/重置日参数；600 秒 Panel 刷新不是 QX cron 的等价替代。没有提取或调用真实订阅；不生成包含订阅的任务。若另行开发 QX 通知或交互任务，属于新实现与独立隐私审计，不是本次重写转换。

### 04 Script Hub: 重写 & 规则集转换 — 不可直接转（4 Script）

原作者 @小白脸 @xream @keywos @ckyb。已分别下载并扫描前端、Rewrite-Parser、rule-parser、script-converter。源码虽有 QX/Env 分支，但还涉及 Surge `$httpAPI` 管理能力、合成响应、转换方向、`$argument` 通知参数及 300 秒超时；存在跨平台工具函数不代表前端与所有转换路径在 QX 可用。

作者当前 README 列出的主要转换方向没有给出本实例可直接导入的 QX 部署方案；尝试的两个 QX 配置路径是 404，GitHub 树 API 403 限流。**未把 Script Hub 当作转换兼容性的证明，也未执行它转换其它脚本。** `force-http-engine-hosts` 不照搬。

### 05 Telegram 跳转 — 不可直接转（1 Script）

原模块未声明作者；源码来源 RileyFinn213/profiles。直接引用未保护的 `$argument`，QX 缺失时可能 ReferenceError；返回 Surge 嵌套 `{response:{status:302,...}}`，不是 QX 返回结构。官方 Telegram 参数分支实际不做跳转，第三方客户端依赖私有 scheme；已保存客户端参数不可读，故不自定客户端、不生成兼容壳，也没有用不等价的静态通用跳转替代邀请/分享/帖子参数处理。

### 06 IP 纯净度 · IPPure — 不可直接转（1 Panel + 1 generic）

原模块未声明作者；源码来源 vfelix7/rule_module_script。使用 `$argument`、`$httpClient`、`$persistentStore`、Surge 策略路由参数及 Panel 输出。不能保留面板显示/策略选择/打码设置而只改成一条 QX rewrite；没有向检测站发出查询。

### 07 高德地图 — 部分可转（25 条重写 + 3 条分流）

保留来源 LoonLab、许可 **CC BY-NC-SA 4.0**，原作者 **RuCu6、kokoryh、ishowshu、可莉**，见原件完整注释。15 条返回 200 JSON `{}` 的 Map Local → QX `reject-dict`；10 条已内联 `http-response-jq` → `jsonjq-response-body`，保留表达式与顺序，无需第三方脚本。

3 条普通域名规则可转；原 `AND(URL-REGEX, USER-AGENT)` 组合分流没有当作 QX filter 直译。未擅自用更宽的域名拦截替代这条 AND。原 13 条 Script 指向 rucu6.pages.dev，因 **TLS 证书链验证失败**无法审计，不放入 ready。原模块注释中本已未转换/依赖远程 jq 的内容仍不恢复，注释不当有效规则重复转换。

优先查找了上游注释指明的 ishowshu 官方 QX 版：成功取得旧版、其明确指向的新 `amap-new.snippet` 以及作者 `amap.js`；作者脚本主体是 QX 兼容的 body JSON 读写。但新版过滤端点、行为与当前 Surge 副本不完全相同，未用它静默替换那 13 条来源不同、无法核验的脚本。副本留在 official 供另行选择，**不要与 ready 高德资源叠加导入**。

### 08 中国联通面板 — 不可直接转（1 Panel + 2 Script）

原作者 mickeu。面板用 `$argument`、`$httpClient`、`$persistentStore`；捕获脚本用 `$persistentStore`、`$notification` 与参数开关。仅转换捕获语法既不等于 QX 存储兼容，也可能忽略用户关闭捕获的设置。没有输出或迁移手机号/Cookie，面板与捕获均未放入 ready。

### 09 京东比价 — 不可直接转（2 Script）

原作者 wf021325、githubdulong、mw418。抓取令牌请求需 body，商品页响应也需 body；同一远端脚本下载 **HTTP 403**，无法核查环境分支、Cookie 存储与合成响应。不以 Loon 元数据或路径名称推断 QX 兼容，不抓取慢慢买 Cookie。

### 10 内存流量Tailscale实时监控 — 不可直接转（1 Panel + 3 Script）

原作者许舟，v2.2.0。源码明确通过 `$httpAPI('POST','/v1/mcp',...)` 读取 **Surge** MCP，使用 `$persistentStore`、`$argument`、Panel 与 `profile-reloaded` / `engine-started` 事件。这不是 QX 可以等价访问的运行状态接口；即使手写 UI 也不能得到相同的 Surge 内核内存和 Tailscale 数据。没有开启 HTTP API 或 MCP 设置。

### 11 🍿️ DualSubs: 🎵 Spotify — 不可直接转／本次省略（7 Script）

原作者 **VirgilClyne**，模块 v1.9.12。逐一静态下载了 request、response、Translate、External.Lyrics 四个唯一源码。原条目涉及 track 元数据、歌词请求、歌词翻译和外部歌词源；存在 protobuf、`bodyBytes`、`Uint8Array`、跨平台分支、`$argument` 及 `engine=webview` 差异。**没有据此断言该模块解锁音乐播放或会员；也没有把其 QX 分支当作全部二进制路径已验证。**

当前用途主要是音乐歌词，外部歌词会主动向第三方索取音乐文字内容；不属于本次允许的非音乐 UI/字幕子集，未请求歌词、未转换其获取链路。没有可明确隔离且经验证的非音乐功能，因此 ready 不增加任何 Spotify 域名或规则。也没有获取播放、重建音乐或绕过付费访问。

### 12 Google Rewrite — 可直接转（2 条重写）

原模块未声明作者。2 条 302 重定向转换为 QX `url 302`。修正原表达式中域名点号未转义、没有边界的问题，避免匹配类似恶意相似域名；补充裸域 MITM hostname。**保留原功能把目的地址固定到 Google 首页，不擅自恢复原规则未捕获的 path/query**。可能因此丢失原搜索参数，属于原模块逻辑限制。

### 13 BoxJs — 可直接转（1 条官方 QX 重写）

原作者 **ChavyLeung**。成功取得作者官方 `box/rewrite/boxjs.rewrite.quanx.conf`，使用的不是普通 `script-request-header`，而是 **`script-analyze-echo-response`**，等待请求正文并合成响应。核对源码的 QX 返回分支：顶层 HTTP status 字符串、headers/body、QX 存储/通知/网络 API 均有实现。保留官方规则，脚本 URL 改为冻结的本地同内容文件。

不复制 Surge `force-http-engine-hosts`，不把 `%INSERT%` 当 QX 参数。BoxJs 能存储凭据及运行脚本；基础管理界面兼容不等于其中所有订阅、脚本、客户端专用动作均兼容或安全。不要暴露给不可信网络，不导入不可信订阅；本次未打开 BoxJs、未执行其功能、未搬迁存储。

### 14 Komari VPS 状态 — 不可直接转（4 Panel + 4 generic）

原模块未声明作者；主页及源码 RileyFinn213/profiles，注释说明样式参考 xiao-vvv/dstatus。4 个面板复用同一脚本，依赖私网快照地址、查询参数、`$argument`、`$httpClient`、`$persistentStore` 与 Panel 返回。下载审计仅取得公开脚本路径，未访问参数中的快照地址。没有把可能包含 token 的快照地址写进交付重写或 README。

### 15 交管12123 — 部分可转（官方 QX 用法可确认，但因隐私风险默认隔离）

模块未声明作者，源码来源 **dompling/Script**。源码注释自带 QX `script-request-body` 配置，内部有 `$task` 环境识别、`$prefs`、`$notify` 分支；从 API 和入口逻辑看无需资源解析器或自造适配壳。非标准 8443 端口需要保留 hostname 端口。

但是原脚本第 32 行 **把完整 `$request.body` 写入日志，其中可能有 authToken**。因此不进入 ready，只提供全注释的官方样式规则和隔离原件，须用户另行审计接受风险。未迁移 Surge 的 max-size、1000 秒 timeout、更新间隔，因为 QX 没有已核实的逐项等价设置；未抓 token。

### 16 BiliBili每日等级任务 — 部分可转（官方 QX 版与 Env 分支存在，但仅交付禁用示例）

原作者 **MartinsKing（@ClydeTime）**；脚本参考 Nobyda、Wyatt1026、ABreadTree、chavyleung、SocialSisterYi、catlair，保留原文件声明。成功取得源码指明的官方 `modules/BiliBiliDailyBonus.snippet`。有 QX `$task/$prefs/$notify` 分支，APP 捕获适合 `script-request-header`；扫码使用作者的 `script-response-body`，**不是看 Surge requires-body=0 就机械改成 response-header**。两种方式必须二选一。

作者 README 自述 QX“理论支持”，扫码流程需等待及网络轮询，未实机回归；真实模块占位参数不可读，不猜测当前捕获方式。原 07:30 每日、07:41 可选大积分任务只写入全注释示例；作者官方 QX 文件两条都写 07:30，与本实例 07:41 不同，未覆盖。`wake-system=1`、timeout 不保证在 QX 等价。

任务会观看/分享/投币并处理会员权益，可能消耗硬币或权益；不属于无副作用网络过滤。没有执行签到、扫码、账号操作或创建线上任务。官方原件含启用项仅作为证据，不能直接导入来“验证”。

### 17 YouTube Enhance — 不可直接转／本次省略（7 Script + 2 拒绝规则）

模块分类 gholts，源码 gholts/surge；声明基于 **Maasea，Apache-2.0**。逐一静态取得 request、response、key、ump 四份唯一脚本。存在 protobuf/二进制分块、Surge `$persistentStore`、`$argument`、webview/jsc、4–8 MiB 限制及播放请求/响应重写；不是逐行替换成 QX body 脚本即可兼容。

混合了广告、UI、后台播放、PiP、倍速、播放配置等功能。未转换 player、initplayback、videoplayback 或任何播放权益相关链路，未获取播放/重建音乐。模块虽有非音乐 UI 过滤，但目前与播放器及二进制解析共用脚本，无法在本次静态审计中证明已隔离音乐/受限播放路径，因此整包不进入 ready。两条网页广告拒绝本身语法可转，但覆盖页面不区分音乐内容，且不构成 UI-only 脚本替代，本次亦不默认加入；没有把它们称为付费解锁。

## 已做验证与未做验证

1. 17 个模块全部保存原文；25 个唯一脚本来源、23 份成功下载源码，均未执行。
2. 高德 15 条 Map Local 的 200/JSON `{}` 语义与 QX `reject-dict` 对应；10 条 jq 通过编译，合成样本输出/报错留档。
3. 两个 ready 脚本分别核验了纯 body API / 作者官方 QX 分支，并冻结为本地文件；不是仅仅转换 Script 配置语法。
4. ready 重写没有 Surge 段头、参数占位符、`$argument` 配置、cron、Panel、在线订阅凭据或未审计的远端脚本；分流单独保存。
5. **没有**在 QX 中导入或运行，因此没有实机请求命中、证书、UI、账号功能、binary/protobuf 或 App 版本兼容性保证。建议用户以后按模块逐一人工验证，需要时恢复备份；本次不触碰线上配置。

所有原作者信息以原件声明为准：未声明的作者不推断补造；仓库所有者与来源不自动视作作者。许可、注释及更多署名保留在 raw 和对应脚本中。对没有明确再分发许可证的源码，本地副本仅作用户审计与迁移使用，不宣称拥有再许可权。
