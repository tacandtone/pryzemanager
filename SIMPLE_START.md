# 🎯 SIMPLEST Way to Start

## The Problem

In development, you need TWO processes running because:

- **Backend** needs to run (handles API requests)
- **Admin UI** needs hot-reload (for instant updates when you edit code)

BUT - I've configured Next.js to **proxy** API requests, so you **only visit ONE URL**: http://localhost:3001

## ✅ Super Simple: Just Two Commands

### Terminal 1: Start Backend

```bash
npm run dev
```

→ Backend runs on port 3000 (you don't visit this)

### Terminal 2: Start Admin

```bash
npm run dev:admin
```

→ Admin runs on port 3001 (visit this!)

### Visit: http://localhost:3001

That's it! Everything works from port 3001 because Next.js proxies /api/_ and /auth/_ to the backend!

---

## 🎯 Even Simpler: One Port (Production Mode)

If you don't need hot-reload and just want ONE port:

```bash
# Build everything (takes ~30 seconds)
npm run build

# Start on ONE port
npm run start:prod
```

→ Visit: http://localhost:3000 (everything in one place!)

**Downside:** No hot reload - you need to rebuild after changes.

---

## 🚀 In VS Code Debugger

Press **F5** and you'll see:

1. **"Start Full App (Backend + Admin)"** ← Select this
2. "Backend Only"
3. "Admin Only"

Option 1 is the simplest - just press F5!

---

## 💡 Why Two Ports in Development?

**Technical explanation:**

| Port | Process     | Why?                                   |
| ---- | ----------- | -------------------------------------- |
| 3000 | Backend API | Express server with your API routes    |
| 3001 | Admin UI    | Next.js dev server with **hot reload** |

Next.js on port 3001 **automatically forwards** API requests to port 3000, so you only visit http://localhost:3001!

**Benefits:**

- ✅ Hot reload - Edit React code, see changes instantly
- ✅ Fast refresh - No page reload needed
- ✅ TypeScript checking - Instant error detection
- ✅ Best development experience

---

## 🎯 What URL to Use

### Development (Two Processes)

**Only visit:** http://localhost:3001

- Admin UI loads from port 3001
- API calls automatically go to port 3000 (proxied)
- You never need to visit port 3000!

### Production (One Process)

**Visit:** http://localhost:3000 (or your Heroku URL)

- Everything served from one port
- No proxy needed

---

## ✅ Recommended Workflow

**Daily development:**

```bash
# Terminal 1
npm run dev

# Terminal 2
npm run dev:admin

# Browser
open http://localhost:3001
```

**Testing production build:**

```bash
npm run build
npm run start:prod

# Browser
open http://localhost:3000
```

---

## 🎉 Summary

**Yes, you CAN use one port** - but you have to choose:

**Option A: Two ports with hot reload (BEST for development)**

- Start both: `npm run dev` + `npm run dev:admin`
- Visit: http://localhost:3001
- Hot reload works!

**Option B: One port without hot reload (BEST for testing production)**

- Build: `npm run build`
- Start: `npm run start:prod`
- Visit: http://localhost:3000
- No hot reload, but exactly like Heroku!

**For daily work, use Option A - it's worth the two processes for the hot reload!** 🔥

---

**Still want it simpler?** Just press **F5** in VS Code and select the first option! 🚀
