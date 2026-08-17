# 婚礼电子邀请函 · Web 版（Vercel）

从微信小程序 `miniprogram-3` 迁移的网页版，功能尽量保持一致：
主图 + 两个透明热区（导航 / 游戏彩蛋）、底部三个按钮（出行攻略 / 婚纱照墙 / 入住信息填报）、
进入引导弹窗、入住信息表单、婚纱视频播放。可直接在浏览器打开，微信内也能分享。

## 目录结构
```
wedding-web/
├─ public/
│  ├─ index.html        # 主页（邀请函）
│  ├─ admin.html        # 入住信息汇总（需管理员口令）
│  ├─ css/style.css
│  ├─ js/config.js      # 文案 / 坐标 / 热区（改这里即可）
│  ├─ js/app.js         # 页面逻辑
│  └─ media/            # 主图 invitation.png、视频 wedding.mp4、按钮图
└─ api/
   └─ rsvp.js           # 提交/查看 入住信息（Serverless）
```

## 本地预览
任选其一（需在本机、非受限环境）：
```bash
# 方式 A：静态预览（不含 /api）
npx serve public
# 方式 B：含 Serverless API 的本地环境
npm i -g vercel
vercel dev
```
打开终端提示的地址即可。

## 部署到 Vercel
1. 安装并登录：`npm i -g vercel && vercel login`
2. 在 `wedding-web/` 目录执行：`vercel`（首次）→ 之后 `vercel --prod`
   - 或者把该目录推到 GitHub，在 vercel.com 导入仓库，Framework 选 “Other”。
3. 部署完成后会得到一个 `https://xxx.vercel.app` 链接，直接发给宾客即可。

> 媒体文件：主图 ~7MB、视频 ~40MB 已放在 `public/media/`，随部署一起托管，无需云存储。

## 入住信息存储（可选，推荐）
默认情况下，提交的入住信息会保存在**填写者本人的浏览器**里，并尝试 POST 到 `/api/rsvp`。
若希望你能集中查看所有人的填报，请配置 Vercel KV：

1. Vercel 项目 → Storage → 创建 **KV** 数据库并关联到本项目
   （会自动注入 `KV_REST_API_URL`、`KV_REST_API_TOKEN` 环境变量）。
2. 再新增一个环境变量 `ADMIN_TOKEN`，值自定义（作为你查看数据的口令）。
3. 重新部署。之后：
   - 宾客提交 → 数据写入 KV。
   - 你打开 `https://xxx.vercel.app/admin.html`，输入 `ADMIN_TOKEN` 即可查看/导出全部填报。

未配置 KV 也能正常使用，只是数据不汇总（仅存在各自浏览器）。

## 修改内容
- 文案 / 导航坐标 / 主图热区位置：改 `public/js/config.js`
- 主图或视频：替换 `public/media/invitation.png`、`public/media/wedding.mp4`
- 热区位置以主图“显示尺寸”的百分比定位，和小程序一致（`heroButtons`）。

## 与小程序的差异
- 导航：网页无法调用 `wx.openLocation`，改为跳转高德/Apple 地图（gcj02 坐标）。
- 登录态：网页没有微信 openid，去重按“同一浏览器”处理；集中存储用 KV + 管理员口令。
