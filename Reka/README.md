# Reka

Reka 的规则与面板模块脚本。配置本身（含节点与订阅）不进仓库，只放本地/iCloud。

## 面板模块（Modules/）

在 Reka 里用 raw 地址添加模块：

- Komari VPS 状态：https://raw.githubusercontent.com/RileyFinn213/profiles/main/Reka/Modules/Komari-VPS.rkmod
  - 参数 `snapshot-url`：Komari 快照 JSON 地址；`warn`：流量告警百分比，默认 80
  - 每 90 秒刷新，深色卡片 + 青色大字 + 进度条，显示 AWS/PC/DR 流量、资源、速率、到期
- 机场流量：https://raw.githubusercontent.com/RileyFinn213/profiles/main/Reka/Modules/Airport-Traffic.rkmod
  - 参数 `airport-name`（默认 lx）、`reset-day`（默认 18）
  - 参数 `subscription-url` 是 secret 类型，安装后在模块参数里填，只存本机钥匙串
  - 每 600 秒刷新，显示剩余流量大字、已用/总量、重置日与到期

## 面板脚本（Script/）

- `Script/komari-vps-panel.mjs`、`Script/airport-panel.mjs` 是两个模块内联代码的独立源文件，
  改脚本先改这里，再同步进对应 `.rkmod` 的 `code:` 段，保持两边一致。

## 规则（Rules/）

- `Rules/rules.list`：现行 Reka 配置 `rules` 段的 87 条单行规则（目标为策略组/出口名，
  含 Tailscale 私网出口 `ts-komari` 的 ts.net 与 100.64.0.0/10 两条）。
- 规则集不重复复制：现行配置的 rule-sets 直接引用本仓库 `Surge/Rules/` 下的同名文件
  （LAN、Reading、TMDB、Emby、Rex、OpenAI、Claude、Gemini、AI-Other、Netflix、YouTube、
  Spotify、TikTok、Bilibili、Speedtest、Bahamut、Social、Streaming、Direct-Exceptions、
  Gaming、Github、PayPal、Google、Microsoft、Apple、China、Pixiv、LSP、SubStore、Proxy、
  Telegram-IP），另有 SystemOTA（blackmatrix7）与 rejectAd（fmz200）两个上游引用，
  以及 domestic-social 两个内联小集。

## 秘密不入库

订阅 URL、节点密码、psk、uuid、token 一律不进仓库：模块里用 secret 参数，
真实配置只存本机/iCloud。
