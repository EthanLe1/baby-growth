# 宝宝成长记录 · 统一工作台

家庭两人共用的宝宝成长**文字**记录工作台：GitHub Pages 静态页 ＋ Supabase 免费档数据库，全程零费用、无任何 AI 能力、不存照片视频。

- 📖 **部署请先看**：`D:/Project/Ekko_log/Group_sdpl/docs/宝宝成长记录_部署操作指引_v1.0.md`
- 🗄️ 数据库脚本：`supabase/setup.sql`（建表＋安全封锁）、`supabase/set-access-code.sql`（设口令，不含明文）
- 🔧 口令哈希工具：`tools/hash-access-code.ps1`（离线运行，口令不出本机）
- 💓 保活工作流：`.github/workflows/keepalive.yml`（每周轻碰一次，防闲置暂停）
- 🎨 主屏幕图标：根目录 `icon-192.png` / `icon-512.png`，现为 Twitter 开源 emoji「👶」高清图（Twemoji，CC-BY 4.0，奶油暖色圆角底）。`scripts/make-icons.mjs` 是旧款生成器已停用，**不要再运行**，否则会把新图标覆盖回旧样式；换图标直接替换这两张 PNG 即可。

## 文件一览

| 文件 | 作用 |
|---|---|
| index.html / app.js / style.css | 前端页面（零依赖原生 JS） |
| config.js | **唯一需要手填的配置**：项目地址＋anon key |
| manifest.webmanifest / icon-*.png | PWA 支持（添加到主屏幕） |

## 安全约定（勿破坏）

1. 任何文件、聊天中**永不出现明文口令**；口令只以 SHA-256 哈希形式存在于数据库。
2. 两张数据表对 anon 完全封锁，一切读写必须经过带口令校验的数据库函数。
3. 注册账号、设定口令均由士多啤李本人操作，Agent 不经手密码。