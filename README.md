# SteamPlus 官网（steamplus-site）

SteamPlus 官方静态网站源码，基于 v4 星核破晓与行星环绕原型制作，纯 HTML/CSS/JavaScript，无构建步骤与第三方 npm 依赖。

## 页面与目录

```text
index.html                         首页（保留开场 Logo 拼合→破晓→入夜欢迎动画、星空与行星环绕、本地包下载、商店敬请期待按钮）
help/index.html                    帮助中心（安装教程、自动更新说明、功能开关、风险与隐私、FAQ）
feedback/index.html                反馈页面（本地生成 Markdown 并打开 GitHub Issues，或复制模板）
products/index.html                开源产品生态索引页（静态渲染全部公开仓库卡片，自带 SEO / noscript / 锚点）
vision/index.html                  开发者生态愿景页（对标公开生态机制、MCP/Skills 矩阵、交互式 AI 安装指令与路线图演示，含防穿透吸顶导航）
assets/vision.css                  生态愿景页专属样式（基于 assets/site.css 品牌色板）
assets/vision.js                   生态愿景页终端步骤切换、AI 安装指令生成、Skills 批次筛选与滚动定位脚本
products/template.html             生态索引页 HTML 模板（含顶栏、Hero、分层架构图、筛选工具栏、路线图与页脚）
products/catalog.json              生态页精选文案与分类配置（中文定位、亮点、标签、命令预览）
products/catalog-data.json         上次生成时的公开仓库快照元数据（由脚本自动写入）
assets/products.css                生态索引页专属样式（基于 assets/site.css 品牌色板）
assets/products.js                 生态页分类筛选、搜索、URL 参数同步与复制反馈脚本
assets/banners/products/           生态页 Banner 主视觉（1920×800 与 1280×640，PNG 原图与 JPG 优化图）
scripts/build-products.mjs         零依赖 Node 脚本：从 GitHub 公开 API 拉取公开仓库并生成 products/index.html
assets/site.css                    帮助/反馈/生态子页共享样式
assets/site.js                     子页星空闪烁背景、下载按钮绑定、复制按钮与反馈模板构建脚本
assets/site-config.example.js      部署期配置文件模板（公开清单与下载地址）
assets/site-config.js              实际部署配置文件（已被 .gitignore 忽略，不入库）
assets/earth/                      首页主星虚拟地球本地贴图（2048 昼/夜、海洋分布图、云层，NASA Blue Marble 来源见 ATTRIBUTION.txt）
assets/planets/planets.png         首页六大功能行星离线烘焙透明精灵图集（Kiln 渲染，3×2 排布 160×160；加载失败自动回退程序化星体）
favicon.ico                        网站浏览器图标（16/32/48/64 多尺寸合一）
assets/favicon-32.png              32×32 PNG 标签页图标（另有 favicon-192.png、apple-touch-icon.png）
```

## 部署时配置注入

源码不硬编码更新服务器或下载服务地址。首页与帮助/反馈页的下载链接、版本信息均从 `assets/site-config.js` 读取：

1. 复制 `assets/site-config.example.js` 为 `assets/site-config.js`。
2. 填入实际公开的 `feedUrl`（`latest.json` 地址）与 `downloadUrl`（本地包下载地址）以及 `version`。
3. 将 `index.html`、`help/`、`feedback/`、`assets/`（包含生成的 `site-config.js`，不含 `*.example.js` 亦可）按相同目录结构上传到静态 Web 服务器根目录。

## 本地预览

由于子页使用 `/assets/...` 绝对路径，请通过 HTTP 服务访问而非直接双击 `file://`：

```bash
python -m http.server 8080
# 或 bun / npx serve
```

访问 `http://localhost:8080/`、`/help/`、`/feedback/`、`/products/`。若本地预览，先按上方步骤准备 `assets/site-config.js`。

## 开源产品生态数据刷新（`scripts/build-products.mjs`）

产品卡片在构建期直接静态写入 `products/index.html`，首屏无外部 API 依赖，GitHub 爬虫与未启用 JS 的访问者也能看到完整外链：

```bash
# 拉取 steamplus-kit 组织全部公开仓库（自动排除私有仓）并合并 catalog.json 文案
node scripts/build-products.mjs

# 等全部 7 个路线图新仓库公开后再生成（最多等待 10 分钟），缺一即报错退出
node scripts/build-products.mjs --strict-public --wait-minutes 10

# 只收录当前已在 GitHub 公开的仓库，未创建的路线图仓库暂不展示（避免 404 链接）
node scripts/build-products.mjs --drop-missing
```

- 可选设置环境变量 `GITHUB_TOKEN` 提高 GitHub API 限额（不要将 token 写入仓库文件）。
- 新落地的仓库会自动追加 npm 包链接（仅当 npm registry 返回 200 时）与在线体验链接（仅当在线地址实测 HTTP 200 时）。
- 修改 `products/catalog.json` 或 `products/template.html` 后需重新运行生成脚本。

## FTP 部署示例（凭据全部走环境变量，不写死在脚本中）

> **注意**：`assets/site-config.js` 是线上实际配置（被 `.gitignore` 忽略），部署时**不要覆盖线上同名文件**，也绝不触碰服务器上独立的 `smallfork.cn/` 目录。

```bash
export FTP_HOST=ftp.example.com FTP_USER=your_user FTP_PASSWORD=your_password
curl --ftp-create-dirs -T index.html "ftp://${FTP_HOST}/index.html" --user "${FTP_USER}:${FTP_PASSWORD}"
curl --ftp-create-dirs -T help/index.html "ftp://${FTP_HOST}/help/index.html" --user "${FTP_USER}:${FTP_PASSWORD}"
curl --ftp-create-dirs -T feedback/index.html "ftp://${FTP_HOST}/feedback/index.html" --user "${FTP_USER}:${FTP_PASSWORD}"
curl --ftp-create-dirs -T products/index.html "ftp://${FTP_HOST}/products/index.html" --user "${FTP_USER}:${FTP_PASSWORD}"
for f in site.css site.js products.css products.js; do
  curl --ftp-create-dirs -T "assets/${f}" "ftp://${FTP_HOST}/assets/${f}" --user "${FTP_USER}:${FTP_PASSWORD}"
done
for f in gradient-1920x800.png gradient-1920x800.jpg gradient-1280x640.png gradient-1280x640.jpg; do
  curl --ftp-create-dirs -T "assets/banners/products/${f}" "ftp://${FTP_HOST}/assets/banners/products/${f}" --user "${FTP_USER}:${FTP_PASSWORD}"
done
# 切勿上传或覆盖线上 assets/site-config.js（若服务器上尚不存在，才首次上传）
```

## 开源与反馈

- 扩展源码：https://github.com/steamplus-kit/SteamPlus-Crx
- 问题反馈：https://github.com/steamplus-kit/SteamPlus-Crx/issues

## 贡献者（Contributors）

- [SmallRob（何秀奇）](https://github.com/SmallRob)：项目作者与核心维护者（含历史提交，已通过 `.mailmap` 归并归属）。
- **Kimi（Moonshot AI）**：AI 协助贡献（界面视觉改造方案、CSS 质感实现与代码辅助，提交中通过 `Co-authored-by: Kimi` 标记）。
