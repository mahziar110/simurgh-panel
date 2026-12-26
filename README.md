# Simurgh Panel

The web panel for [simurgh-core](https://github.com/mahziar110/simurgh-core). It covers the identity endpoints: sign-in, users, roles, permissions, and your own account and devices.

Built with React, TypeScript and Vite.

## Run it

You need Node.js 22.12 or newer (or 20.19 and up), and simurgh-core running.

```bash
npm install
npm run dev
```

Open http://localhost:5173 and sign in. On its first start, simurgh-core creates the user `admin` with the password `simurgh`. Change it after you sign in, or set `SIMURGH_ADMIN_PASSWORD` before the first start.

The panel expects simurgh-core at `http://localhost:8080`. To use another address, copy `.env.example` to `.env` and change it there.

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the panel and reloads it as you edit |
| `npm run build` | Checks the types and builds into `dist` |
| `npm run preview` | Serves the build, to try it locally |
| `npm test` | Runs the unit tests |
| `npm run lint` | Checks the code |

## Put it on a server

Serve `dist` and simurgh-core from the same address, so the browser needs no cross-origin setup. With nginx:

```nginx
location / {
  root /var/www/simurgh-panel;
  try_files $uri /index.html;
}
location /api/ {
  proxy_pass http://localhost:8080;
  proxy_set_header X-Forwarded-For $remote_addr;
}
```

Use https. Behind a proxy, simurgh-core records the proxy's address for every device. To record the real one, set `server.forward-headers-strategy: native` in simurgh-core.

## How it is laid out

| Folder | What is in it |
| --- | --- |
| `src/api` | Requests to simurgh-core, tokens and error messages |
| `src/app` | Routes, menu, the signed-in session and cached data |
| `src/pages` | One file or folder per screen |
| `src/ui` | Shared parts such as buttons, cards and dialogs |
| `src/lib` | Formatting, validation and the permission grid |
| `src/theme` | Colors |

**Themes.** Every color comes from a block in `src/theme/themes.css`. To add a theme, copy a block, change its colors, and add its name in `src/theme/theme.ts`.

**Right to left.** Styles use start and end instead of left and right, so setting `dir="rtl"` in `index.html` mirrors the layout. The text is English only for now.

**Permissions.** The panel hides what the signed-in user can't do. simurgh-core still checks every request.

**Tokens.** simurgh-core ends a session when a refresh token is used twice. Tabs therefore share one set of tokens and take turns to refresh. See `src/api/client.ts`.
