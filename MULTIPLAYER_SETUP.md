# Bid Wars — Multiplayer Setup

## Quick Start (Local Dev)

```bash
# 1. Copy and fill the env file
cp .env.example .env.local

# 2. Install dependencies (already done if you ran npm install)
npm install

# 3. Start Next.js + Socket.io server together
npm run dev:all

# 4. Open two browser tabs at http://localhost:3000
#    Tab 1: Create Room → share the code
#    Tab 2: Join with that code
```

---

## Environment Variables

| Variable | Where to get it | Required |
|---|---|---|
| `NEXT_PUBLIC_DISCORD_CLIENT_ID` | Discord Dev Portal → Your App → OAuth2 | For Discord Activity |
| `DISCORD_CLIENT_SECRET` | Discord Dev Portal → OAuth2 | For Discord Activity |
| `DISCORD_BOT_TOKEN` | Discord Dev Portal → Bot | For `/play` command |
| `NEXT_PUBLIC_SOCKET_URL` | Your Socket server URL | ✅ Always |
| `SOCKET_PORT` | Port for `server/index.js` | ✅ Always |
| `NEXT_PUBLIC_APP_URL` | Your Next.js app's public URL | For OAuth2 redirects |

---

## Discord Developer Portal Setup

### 1. Create Application
1. Go to https://discord.com/developers/applications
2. Click **New Application** → name it "Bid Wars"
3. Copy the **Application ID** → set as `NEXT_PUBLIC_DISCORD_CLIENT_ID`

### 2. OAuth2
1. Go to **OAuth2 → General**
2. Add Redirect URI: `http://localhost:3000/api/discord/token` (dev) or your prod URL
3. Copy the **Client Secret** → set as `DISCORD_CLIENT_SECRET`

### 3. Bot
1. Go to **Bot** → Click **Add Bot**
2. Copy the **Token** → set as `DISCORD_BOT_TOKEN`
3. Enable: **Message Content Intent**, **Server Members Intent**

### 4. Activity URL Mapping (for Discord Activities)
1. Go to **Activities → URL Mappings**
2. Add: `Prefix: /`, `Target: localhost:3000` (use ngrok for tunneling in dev)
3. Save changes

### 5. Register Bot Commands
```bash
npm run bot:start
# The bot auto-registers the /play slash command on startup
```

---

## Architecture

```
Browser (Next.js :3000)
  ├─ MultiplayerLobby.tsx  ← mode selection, room create/join UI
  ├─ src/lib/networkTransport.ts  ← Socket.io client wrapper
  └─ src/engine/gameStore.ts  ← Zustand store (dual practice/online mode)

Socket.io Server (:4000)
  ├─ server/index.js  ← rooms, game phases, bid validation
  └─ server/catalog.js  ← auction items, bot AI

Discord Bot
  └─ bot/index.js  ← /play slash command → launches Activity
```

---

## Deployment

1. **Socket.io server** must be publicly accessible (Fly.io, Railway, Render, etc.)
2. Set `NEXT_PUBLIC_SOCKET_URL` to your server's public URL
3. Set `NEXT_PUBLIC_APP_URL` to your Next.js app's public URL  
4. Update Discord OAuth2 redirect URIs with the production URL
5. Update Discord Activity URL mappings to your production domain
6. For Discord Activities, the app must be served over HTTPS

### Example (Fly.io)
```bash
fly launch --name bid-wars-server --dockerfile server/Dockerfile
fly secrets set SOCKET_PORT=4000
fly deploy
```
