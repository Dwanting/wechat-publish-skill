---
name: wechat-publish
description: 将 Markdown 文章转换为微信公众号排版 HTML，并发布到草稿箱。支持多主题、自定义颜色、标题样式和固定后缀。触发词：「发公众号」「发布到微信」「公众号排版」「微信排版」「wechat publish」「排版」。
---

# 微信公众号排版发布

端到端流水线：Markdown → 微信公众号 HTML → API 发布草稿箱。

## 核心功能

- **多主题支持**：橙韵（渐变头图+杂志风）/ 默认（Claude 简约风）
- **标题样式**：胶囊 / 下划线 / 点缀，默认为胶囊风格
- **自定义颜色**：`--color #HEX` 自动通过 HSL 派生整套配色
- **固定后缀**：自动追加公众号引导关注文案
- **一键复制**：Clipboard API 直接粘贴到公众号编辑器

---

## 快速使用

```bash
node scripts/convert_md_to_wechat.js <input.md> <output.html> [选项]
```

### 推荐工作流

1. 读取飞书文档 → 转换为 Markdown
2. 生成 HTML 并预览截图确认效果
3. 一键复制 → 粘贴到公众号编辑器
4. 手动发布草稿箱

---

## 主题

| 主题 | 命令 | 风格 |
|------|------|------|
| **橙韵**（默认） | `--theme chengyun` | 橙色渐变头图、白色前言卡片、胶囊标题、暖黄引用块 |
| 默认 | `--theme default` | Claude 简约风、居中 H2 标题 |

---

## 标题样式（H2）

| 样式 | 命令 | 效果 |
|------|------|------|
| **胶囊**（默认） | `--h3style pill` | 暖黄渐变底色包裹标题，中文字体感 |
| 下划线 | `--h3style underline` | 居中大字 + 橙色渐变底线 |
| 点缀 | `--h3style line` | 居中大字 + 底部橙色小圆点 |

---

## 完整选项

```bash
node scripts/convert_md_to_wechat.js input.md output.html \
  --title    "文章标题"           # 文章标题
  --subtitle "副标题"              # 副标题（显示在标题下方）
  --author   "Wanting"           # 作者署名
  --tag      "深度解读"           # 头部分类标签（橙韵主题）
  --theme    "chengyun"           # 主题：chengyun | default
  --h3style  "pill"              # 标题样式：pill | underline | line
  --color    "#D97757"            # 主色（HSL 自动派生配色）
  --account  "小豆AI记"           # 公众号名称（后缀用）
  --account-desc "引导关注文案..."  # 自定义后缀文案
  --images   "cover.jpg"          # 图片路径（逗号分隔多张）
  --anchors  "锚点文字"           # 图片插入位置（对应文字）
  --captions "配图说明"           # 图片说明文字
  --style    "custom.json"       # 自定义完整样式 JSON
```

---

## Markdown 格式约定

文章顶部使用 YAML front matter 风格字段，转换器自动识别：

```
title: 文章标题
subtitle: 副标题
author: Wanting
tag: 深度解读
cover: cover.jpg

正文内容...
```

---

## 输出文件

- `article.html` — 预览页面（带占位图框）
- `article_full.html` — 完整预览（含 base64 图片，可直接发布）

---

## 预览服务

```bash
python3 -m http.server 8080 &
# 然后浏览器打开 http://localhost:8080/article_full.html
```

---

## 发布到草稿箱

```bash
node scripts/publish_to_wechat.js article_full.html \
  --title "标题" \
  --author "作者" \
  --summary "摘要" \
  --cover "cover.jpg"
```

需要环境变量或 `.env` 文件配置：
```
WECHAT_APP_ID=wx...
WECHAT_APP_SECRET=xxx...
```

---

## 依赖

- Node.js（convert_md_to_wechat.js）
- Python（预览服务）
- 微信公众号后台已配置 AppID / AppSecret 并添加服务器 IP 到白名单
