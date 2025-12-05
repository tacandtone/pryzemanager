# 🎉 Combined Application - Quick Start

Your backend API and admin UI are now **unified into ONE application**!

## ✅ What Changed

### Before

- 🔴 Two separate apps
- 🔴 Two deployment processes
- 🔴 Two URLs to manage

### After

- ✅ **One unified app**
- ✅ **One deployment to Heroku**
- ✅ **One URL for everything**

## 🚀 How to Run

### Development (Recommended - with Hot Reload)

**Terminal 1 - Backend API:**

```bash
npm run dev
```

→ http://localhost:3000 (API)

**Terminal 2 - Admin UI:**

```bash
npm run dev:admin
```

→ http://localhost:3001 (Admin with hot reload)

**Terminal 3 - Worker (optional):**

```bash
npm run worker
```

### Production Mode (Test Heroku Deployment Locally)

```bash
# Build everything (backend + admin)
npm run build

# Start in production mode
NODE_ENV=production npm start
```

→ http://localhost:3000 (API + Admin in ONE app!)

## 🏗️ Build Process Explained

When you run `npm run build`:

1. **Backend Build** (`npm run build:backend`)

   - TypeScript compiles to `dist/`
   - Express server code ready

2. **Admin Build** (`npm run build:admin`)

   - cd into `admin/`
   - npm install dependencies
   - Next.js builds static HTML/CSS/JS to `admin/out/`

3. **Result:**
   ```
   dist/           # Compiled backend
   admin/out/      # Static admin UI
     ├── index.html
     ├── login/
     ├── dashboard/
     └── _next/    # JavaScript bundles
   ```

## 🌐 How Express Serves Everything

In **production mode**, Express handles ALL requests:

| Request                | Handler                           |
| ---------------------- | --------------------------------- |
| `/health`              | Express route → JSON response     |
| `/auth/login`          | Express route → Authentication    |
| `/api/*`               | Express routes → API endpoints    |
| `/api-docs`            | Express route → API documentation |
| `/*` (everything else) | Express static files → Admin UI   |

In **development mode**:

- Backend serves API only
- Admin UI runs on separate Next.js dev server (port 3001)

## 🚢 Deploy to Heroku (Single Command!)

### Initial Setup

```bash
# Create Heroku app
heroku create your-pryze-manager

# Add services
heroku addons:create heroku-postgresql:essential-0
heroku addons:create heroku-redis:mini

# Set environment
heroku config:set JWT_SECRET=$(openssl rand -hex 32)
heroku config:set NODE_ENV=production

# Deploy (this builds EVERYTHING automatically!)
git push heroku main

# Initialize database
heroku run npm run migrate
heroku run npm run seed

# Start worker
heroku ps:scale worker=1

# Open app (admin UI loads!)
heroku open
```

### What Happens on Heroku

When you `git push heroku main`:

1. ✅ Heroku detects Node.js project
2. ✅ Runs `npm install` (backend dependencies)
3. ✅ Runs `heroku-postbuild` → `npm run build`
   - Builds backend (TypeScript)
   - cd admin + npm install
   - Builds admin UI (Next.js static export)
4. ✅ Starts with `Procfile`: `npm start`
5. ✅ Express serves API + Admin UI on Heroku's dynamic port

**Result**: One URL serves everything! 🎉

## 🧪 Test It Locally

### Test Production Build

```bash
# 1. Build
npm run build

# 2. Set environment
export NODE_ENV=production
export DATABASE_URL="postgresql://mathias.roitto@localhost:5432/pryze_manager?schema=public"
export REDIS_URL="redis://localhost:6379"
export JWT_SECRET="your-secret-here"
export PORT=3000

# 3. Start
npm start

# 4. Visit
open http://localhost:3000
```

You should see:

- ✅ Admin UI at http://localhost:3000
- ✅ Login page at http://localhost:3000/login
- ✅ Dashboard at http://localhost:3000/dashboard
- ✅ API at http://localhost:3000/api/\*
- ✅ Health at http://localhost:3000/health

## 📝 Development Workflow

### Day-to-Day Development

```bash
# Terminal 1: API
npm run dev

# Terminal 2: Admin (with hot reload!)
npm run dev:admin

# Terminal 3: Worker (if needed)
npm run worker
```

Work on:

- Backend: Edit files in `src/`
- Admin UI: Edit files in `admin/src/`
- Both have hot reload! 🔥

### Making Changes

**Backend Changes:**

1. Edit `src/**/*.ts`
2. ts-node-dev auto-restarts
3. Test at http://localhost:3000

**Admin UI Changes:**

1. Edit `admin/src/**/*.tsx`
2. Next.js hot-reloads instantly
3. See changes at http://localhost:3001

### Before Deploying

```bash
# Test production build
npm run build
NODE_ENV=production npm start

# Visit http://localhost:3000
# Test everything works!

# Deploy
git push heroku main
```

## 🎯 URL Structure

### Development

- Backend API: http://localhost:3000
- Admin UI: http://localhost:3001

### Production (Heroku)

- Everything: https://your-app.herokuapp.com
  - Admin UI: https://your-app.herokuapp.com
  - Login: https://your-app.herokuapp.com/login
  - Dashboard: https://your-app.herokuapp.com/dashboard
  - API: https://your-app.herokuapp.com/api/*
  - Health: https://your-app.herokuapp.com/health

## 🔍 Verify Deployment

After deploying to Heroku:

```bash
# 1. Check health
curl https://your-app.herokuapp.com/health

# 2. Check admin UI loads
curl -I https://your-app.herokuapp.com

# 3. Check API works
curl https://your-app.herokuapp.com/api-docs

# 4. Open in browser
heroku open
```

## 📊 File Sizes

After building:

```bash
# Check backend size
du -sh dist/

# Check admin size
du -sh admin/out/

# Total deployment size
du -sh dist/ admin/out/
```

Typical sizes:

- Backend: ~5-10 MB
- Admin UI: ~15-25 MB
- **Total: ~20-35 MB** (well within Heroku limits!)

## 🐛 Troubleshooting

### Build fails on Heroku

```bash
# Check logs
heroku logs --tail

# Common issues:
# 1. Out of memory - upgrade dyno temporarily
# 2. Missing dependencies - check package.json
# 3. Build timeout - check build scripts
```

### Admin UI shows blank page in production

```bash
# 1. Verify build succeeded
heroku run ls -la admin/out/

# 2. Check Express is serving files
heroku logs --tail | grep "static"

# 3. Check browser console
# Open https://your-app.herokuapp.com and check DevTools
```

### API works but UI doesn't

```bash
# Check Next.js build output exists
ls -la admin/out/

# Rebuild manually
cd admin && npm run build

# Check index.html exists
cat admin/out/index.html
```

### Hot reload not working in dev

```bash
# Make sure you're using dev:admin
npm run dev:admin

# Not: npm start (that's production)
```

## 💡 Pro Tips

### 1. Quick Deploy Script

Create `deploy.sh`:

```bash
#!/bin/bash
npm run build && \
git add . && \
git commit -m "Deploy: $(date)" && \
git push heroku main
```

### 2. Environment-Specific Config

The app automatically detects:

- `NODE_ENV=development` → Separate servers
- `NODE_ENV=production` → Unified server

### 3. Bypass Admin in Dev

If you only need the API:

```bash
npm run dev
# Access API at http://localhost:3000
# Skip running admin UI
```

## 🎉 Summary

### Development

```bash
npm run dev         # Backend
npm run dev:admin   # Admin UI (separate, hot reload)
```

### Production Build

```bash
npm run build       # Builds both
npm start           # Serves both from one server
```

### Heroku Deploy

```bash
git push heroku main  # Builds and deploys everything!
```

**That's it! One command deploys your entire application!** 🚀

---

**Questions?** Check `DEPLOYMENT.md` for detailed deployment guide!
