# 🚀 Unified Deployment Guide

Your backend API and admin UI are now **combined into a single application** that can be deployed to Heroku!

## 📦 What Changed

### ✅ Unified Architecture

**Before:** Two separate applications

- Backend API on port 3000
- Admin UI on port 3001

**After:** Single application

- Backend API serves both API endpoints AND the admin UI
- Everything runs on ONE port (3000 in dev, dynamic on Heroku)
- Admin UI is built as static files and served by Express

### How It Works

1. **Development Mode:**
   - Backend: `npm run dev` (port 3000)
   - Admin UI: `npm run dev:admin` (port 3001) - separate Next.js dev server
2. **Production Mode:**
   - Next.js builds to static files (`admin/out/`)
   - Express serves the static files
   - API routes (`/api/*`, `/auth/*`) handled by Express
   - All other routes serve the admin UI HTML

## 🏗️ Build Process

### Local Build Test

```bash
# Build everything
npm run build

# This runs:
# 1. npm run build:backend  - Compiles TypeScript to dist/
# 2. npm run build:admin    - Builds Next.js to admin/out/

# Start in production mode
NODE_ENV=production npm start
```

Visit: http://localhost:3000 (both API and UI!)

### What Gets Built

```
dist/                    # Backend TypeScript compiled
admin/out/              # Next.js static export
  ├── index.html
  ├── login.html
  ├── dashboard.html
  ├── _next/           # JavaScript bundles
  ├── assets/
  └── ...
```

## 🚢 Deploy to Heroku

### First Time Setup

```bash
# Login to Heroku
heroku login

# Create app
heroku create your-pryze-manager

# Add PostgreSQL
heroku addons:create heroku-postgresql:essential-0

# Add Redis
heroku addons:create heroku-redis:mini

# Set environment variables
heroku config:set JWT_SECRET=$(openssl rand -hex 32)
heroku config:set NODE_ENV=production

# Deploy
git add .
git commit -m "Combined backend and admin UI"
git push heroku main

# Run migrations
heroku run npm run migrate

# Seed database
heroku run npm run seed

# Scale worker
heroku ps:scale worker=1

# Open app
heroku open
```

### Deployment Flow

When you push to Heroku:

1. **Heroku detects Node.js** (package.json)
2. **Runs `npm install`** (backend dependencies)
3. **Runs `heroku-postbuild` script** (builds backend + admin)
4. **Starts with Procfile** (`npm start`)
5. **Express serves everything!**

### Environment Variables on Heroku

Required:

```bash
DATABASE_URL          # Auto-set by Heroku Postgres
REDIS_URL             # Auto-set by Heroku Redis
JWT_SECRET            # You set this
NODE_ENV=production   # You set this
PORT                  # Auto-set by Heroku
```

No need for `NEXT_PUBLIC_API_URL` - the admin UI uses relative URLs in production!

## 🔄 Update Deployment

```bash
# Make changes
git add .
git commit -m "Your changes"
git push heroku main

# Heroku automatically:
# - Installs dependencies
# - Builds backend + admin
# - Restarts the app
```

## 🧪 Test Production Build Locally

```bash
# Build everything
npm run build

# Set production environment
export NODE_ENV=production
export DATABASE_URL="your-local-db-url"
export REDIS_URL="redis://localhost:6379"
export JWT_SECRET="your-secret"
export PORT=3000

# Start
npm start
```

Visit: http://localhost:3000

You should see:

- ✅ Admin UI login page at http://localhost:3000
- ✅ API at http://localhost:3000/health
- ✅ All API routes working
- ✅ Admin UI routing working

## 📁 Updated Structure

```
PryzeManager/
├── src/                    # Backend (Express + Prisma)
├── admin/                  # Admin UI (Next.js)
│   ├── out/               # Built static files (git-ignored)
│   └── ...
├── dist/                   # Compiled backend (git-ignored)
├── package.json           # Root package.json with unified scripts
├── Procfile              # Heroku process file
└── DEPLOYMENT.md         # This file
```

## 🛠️ Development Workflow

### Option 1: Separate Processes (Recommended for Development)

Terminal 1 - Backend API:

```bash
npm run dev
```

Terminal 2 - Admin UI (with hot reload):

```bash
npm run dev:admin
```

Terminal 3 - Worker (optional):

```bash
npm run worker
```

- Backend: http://localhost:3000
- Admin UI: http://localhost:3001

### Option 2: Production-like Mode

```bash
# Build and run as one app
npm run build
NODE_ENV=production npm start
```

- Everything: http://localhost:3000

## 🔍 Troubleshooting

### Build fails on Heroku

Check build logs:

```bash
heroku logs --tail
```

Common issues:

- Missing environment variables
- Build timeout (increase dyno size temporarily)
- Node version mismatch

### Admin UI shows blank page

1. Check browser console for errors
2. Verify build completed:

```bash
heroku run ls -la admin/out
```

3. Check Express is serving files:

```bash
curl https://your-app.herokuapp.com
```

### API not working

1. Check health endpoint:

```bash
curl https://your-app.herokuapp.com/health
```

2. Check logs:

```bash
heroku logs --tail --source app
```

### Worker not processing jobs

```bash
# Check worker is running
heroku ps

# Scale worker if needed
heroku ps:scale worker=1

# Check worker logs
heroku logs --tail --dyno worker
```

## 📊 Monitoring

### View Logs

```bash
# All logs
heroku logs --tail

# Just web dyno
heroku logs --tail --dyno web

# Just worker
heroku logs --tail --dyno worker

# Last 1000 lines
heroku logs -n 1000
```

### Check Status

```bash
# See running dynos
heroku ps

# See resource usage
heroku ps:autoscale

# See database info
heroku pg:info

# See Redis info
heroku redis:info
```

## 💰 Cost Optimization

### Free/Hobby Tier

- Essential Postgres: $5/month
- Mini Redis: $3/month
- Eco Dyno (web): $5/month
- Eco Dyno (worker): $5/month
  **Total: ~$18/month**

### Scale Down for Testing

```bash
# Stop worker to save costs
heroku ps:scale worker=0

# Restart when needed
heroku ps:scale worker=1
```

## 🔒 Security Checklist

- ✅ JWT_SECRET is strong and random
- ✅ NODE_ENV=production on Heroku
- ✅ CORS configured properly
- ✅ Helmet security headers enabled
- ✅ Rate limiting active
- ✅ Database uses SSL
- ✅ Redis uses TLS

## 🎯 Production Checklist

Before going live:

- [ ] Set strong JWT_SECRET
- [ ] Run migrations: `heroku run npm run migrate`
- [ ] Seed initial data: `heroku run npm run seed`
- [ ] Test login flow
- [ ] Test API endpoints
- [ ] Test admin UI navigation
- [ ] Enable worker dyno
- [ ] Set up monitoring/alerts
- [ ] Configure custom domain (optional)
- [ ] Enable automated backups for Postgres

## 🌐 Custom Domain (Optional)

```bash
# Add domain
heroku domains:add www.your-domain.com

# Get DNS target
heroku domains

# Update your DNS provider
# Add CNAME: www -> your-dns-target.herokudns.com
```

## 🔄 CI/CD (Optional)

Connect to GitHub for automatic deploys:

1. Go to Heroku Dashboard
2. Select your app
3. Deploy → GitHub → Connect
4. Enable "Automatic Deploys" from main branch

Now every push to main automatically deploys!

## 📚 Useful Commands

```bash
# Open app in browser
heroku open

# Open Heroku dashboard
heroku dashboard

# Run one-off command
heroku run npm run seed

# Connect to database
heroku pg:psql

# Connect to Redis
heroku redis:cli

# View config
heroku config

# Set config
heroku config:set KEY=value

# Restart app
heroku restart

# View releases
heroku releases

# Rollback to previous release
heroku rollback
```

## 🎉 You're Done!

Your application is now **unified and production-ready**!

**Development:**

- Backend: `npm run dev`
- Admin: `npm run dev:admin`

**Production:**

- Single command: `git push heroku main`
- Heroku handles everything else!

Visit your app: https://your-app-name.herokuapp.com

---

**Need help?** Check Heroku logs with `heroku logs --tail`
