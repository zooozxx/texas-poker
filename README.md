# 🃏 德州扑克 App

好友对战模式的德州扑克，支持 H5 网页和 Android（React Native 打包）。

## 功能特性

- 👥 2-9 人好友对战
- 🎰 虚拟筹码（初始 1000，娱乐用途）
- 🔐 账号系统（注册/登录，JWT 认证）
- ⚡ 实时对战（WebSocket）
- 📱 H5 + Android 支持

## 项目结构

```
texas-poker/
├── server/                 # 后端 Node.js
│   ├── src/
│   │   ├── index.js        # 入口（Express + Socket.io）
│   │   ├── db.js           # SQLite 数据库
│   │   ├── auth.js         # 注册/登录 API
│   │   ├── room-manager.js # 房间管理
│   │   ├── socket-handler.js # WebSocket 事件
│   │   └── game/
│   │       ├── deck.js         # 牌组
│   │       ├── hand-evaluator.js # 手牌评估
│   │       └── poker-game.js   # 游戏核心逻辑
│   ├── Dockerfile
│   ├── railway.json
│   └── package.json
└── client/                 # 前端 React (Vite)
    ├── src/
    │   ├── App.jsx         # 路由 + Auth Context
    │   ├── api.js          # HTTP API
    │   ├── socket.js       # Socket.io 封装
    │   ├── pages/
    │   │   ├── Login.jsx   # 登录/注册
    │   │   ├── Lobby.jsx   # 大厅（房间列表）
    │   │   └── Game.jsx    # 游戏牌桌
    │   └── components/
    │       ├── Card.jsx    # 扑克牌
    │       └── PlayerSeat.jsx # 玩家座位
    └── package.json
```

## 本地运行

### 1. 启动后端

```bash
cd server
npm install
cp .env.example .env
# 编辑 .env，设置 JWT_SECRET
npm run dev
# 后端运行在 http://localhost:3001
```

### 2. 启动前端

```bash
cd client
npm install
cp .env.example .env
# .env 里 VITE_API_URL=http://localhost:3001
npm run dev
# 前端运行在 http://localhost:5173
```

### 3. 打开浏览器

访问 `http://localhost:5173`，注册账号，创建房间，邀请好友加入。

## 部署到 Railway（免费）

### 部署后端

1. 把代码推送到 GitHub
2. 登录 [railway.app](https://railway.app)
3. New Project → Deploy from GitHub
4. 选择你的仓库，设置 Root Directory 为 `server`
5. 添加环境变量：
   - `JWT_SECRET` = 随机字符串（越长越安全）
   - `CLIENT_ORIGIN` = 你的前端地址（部署后更新）
   - `NODE_ENV` = `production`
6. 部署完成后，Railway 会给你一个 URL，如 `https://texas-poker-server.railway.app`

### 部署前端

选项 A：**Vercel**（推荐）
```bash
cd client
npm run build
# 把 dist/ 文件夹部署到 Vercel
```

选项 B：**Netlify**
```bash
cd client
npm run build
# 拖拽 dist/ 到 netlify.com/drop
```

部署前端时设置环境变量：
- `VITE_API_URL` = 你的 Railway 后端 URL

## Android 打包（Capacitor）

```bash
cd client
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init "德州扑克" "com.yourname.texaspoker"
npm run build
npx cap add android
npx cap copy android
npx cap open android
# 在 Android Studio 中构建 APK
```

## 游戏玩法

1. 注册/登录账号
2. 在大厅创建房间（设置盲注）
3. 分享房间号给好友
4. 好友输入房间号加入
5. 房主点击「开始游戏」（至少2人）
6. 每轮操作：fold（弃牌）/ call（跟注）/ raise（加注）/ check（过牌）/ all-in

## 技术栈

| 层 | 技术 |
|---|---|
| 后端 | Node.js + Express + Socket.io |
| 数据库 | SQLite（better-sqlite3）|
| 认证 | JWT（jsonwebtoken）|
| 前端 | React + Vite |
| 实时通信 | Socket.io |
| 部署 | Railway（后端）+ Vercel（前端）|
