# PromptLog · Antigravity & Codex 对话分享站

本地筛选、自动脱敏、并通过 **GitHub Pages** 公开分享你的 Antigravity 与 Codex 对话记录（完整保留思考过程与工具调用）。

## 功能特点

- **自动扫描本地对话**：
  - Antigravity：`~/.gemini/antigravity/brain/<id>/.system_generated/logs/transcript.jsonl`
  - Codex：`~/.codex/sessions/**/*.jsonl`
  - 也支持在页面里手动导入 `.jsonl` 文件或自定义扫描目录。
- **自动脱敏保护**：自动隐藏常见 API Key、Token、JWT、私钥、本机用户路径（如 `C:\Users\xxx` -> `<HOME>`），支持自定义敏感词。
- **完整过程展示**：保留用户提问、AI Markdown 回复（含代码高亮与一键复制）、思考过程（Thinking）和工具调用/输出（支持一键折叠/展开）。
- **一键推送上线**：在本地管理台勾选每日精选对话，点击「一键推送到 GitHub」，GitHub Actions 自动构建并部署到 GitHub Pages。

## 快速开始

### 1. 安装依赖（已完成）

```bash
npm install
```

### 2. 启动本地管理台

```bash
npm run studio
```

> Windows PowerShell 如果提示 `npm.ps1` 被执行策略拦截，请使用 `npm.cmd run studio`。

启动后打开浏览器访问：
- 公开效果预览：`http://localhost:5173/`
- 本地管理台：`http://localhost:5173/#/admin`

### 3. 关联 GitHub 仓库并开启 GitHub Pages

1. 在 GitHub 上新建一个**公开仓库**（例如 `my-prompt-log`）。
2. 在本项目目录运行：

```bash
git init
git add .
git commit -m "init: promptlog site"
git branch -M main
git remote add origin https://github.com/<你的用户名>/<你的仓库名>.git
git push -u origin main
```

3. 打开 GitHub 仓库的 **Settings -> Pages -> Build and deployment -> Source**，选择 **GitHub Actions**。
4. 等待约 1 分钟部署完成后，即可通过 `https://<你的用户名>.github.io/<你的仓库名>/` 分享给其他人！

## 日常使用流程

1. 运行 `npm.cmd run studio`，打开 `http://localhost:5173/#/admin`。
2. 切换到「今天」或「未发布」，点击预览对话并检查脱敏数量，编辑标题/摘要/标签。
3. 点击「发布到站点」（或勾选多条后「批量发布」）。
4. 点击顶部「一键推送到 GitHub」，等待 Actions 自动更新网页。
