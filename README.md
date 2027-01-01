# SteamPlus 官网（steamplus-site）

SteamPlus 官方静态网站源码，基于 v4 星核破晓与行星环绕原型制作，纯 HTML/CSS/JavaScript，无构建步骤与第三方 npm 依赖。

## 页面与目录

```text
index.html                         首页（保留开场 Logo 拼合→破晓→入夜欢迎动画、星空与行星环绕、本地包下载、商店敬请期待按钮）
help/index.html                    帮助中心（安装教程、自动更新说明、功能开关、风险与隐私、FAQ）
feedback/index.html                反馈页面（本地生成 Markdown 并打开 GitHub Issues，或复制模板）
assets/site.css                    帮助/反馈子页共享样式
assets/site.js                     子页星空闪烁背景、下载按钮绑定、反馈模板构建脚本
assets/site-config.example.js      部署期配置文件模板（公开清单与下载地址）
assets/site-config.js              实际部署配置文件（已被 .gitignore 忽略，不入库）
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

访问 `http://localhost:8080/`、`/help/`、`/feedback/`。若本地预览，先按上方步骤准备 `assets/site-config.js`。

## FTP 部署示例（凭据全部走环境变量，不写死在脚本中）

```bash
export FTP_HOST=ftp.example.com FTP_USER=your_user FTP_PASSWORD=your_password
curl --ftp-create-dirs -T index.html "ftp://${FTP_HOST}/index.html" --user "${FTP_USER}:${FTP_PASSWORD}"
curl --ftp-create-dirs -T help/index.html "ftp://${FTP_HOST}/help/index.html" --user "${FTP_USER}:${FTP_PASSWORD}"
curl --ftp-create-dirs -T feedback/index.html "ftp://${FTP_HOST}/feedback/index.html" --user "${FTP_USER}:${FTP_PASSWORD}"
for f in site.css site.js site-config.js; do
  curl --ftp-create-dirs -T "assets/${f}" "ftp://${FTP_HOST}/assets/${f}" --user "${FTP_USER}:${FTP_PASSWORD}"
done
```

## 开源与反馈

- 扩展源码：https://github.com/steamplus-kit/SteamPlus-Crx
- 问题反馈：https://github.com/steamplus-kit/SteamPlus-Crx/issues

## 贡献者（Contributors）

- [SmallRob（何秀奇）](https://github.com/SmallRob)：项目作者与核心维护者（含历史提交，已通过 `.mailmap` 归并归属）。
- **Kimi（Moonshot AI）**：AI 协助贡献（界面视觉改造方案、CSS 质感实现与代码辅助，提交中通过 `Co-authored-by: Kimi` 标记）。
