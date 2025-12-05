# 🎯 START HERE - Complete Guide

Welcome to **Pryze Manager** - Your complete price management solution!

## ✨ What You Have

✅ **Backend API** - Node.js + Express + PostgreSQL + Redis  
✅ **Admin UI** - Next.js + React + Tailwind CSS  
✅ **Combined Deployment** - ONE app for Heroku  
✅ **Complete Features** - 40+ API endpoints, auth, RBAC, versioning, audit

## 🚀 Quick Start (3 Commands!)

### 1. Make sure database is setup (one-time)

```bash
# Create database (if not done yet)
createdb pryze_manager
psql pryze_manager -c "CREATE EXTENSION IF NOT EXISTS ltree;"
psql pryze_manager -c "CREATE EXTENSION IF NOT EXISTS pgcrypto;"

# Run migrations and seed
npm run migrate:dev
npm run seed
```

### 2. Start Development

```bash
# Terminal 1: Backend API
npm run dev

# Terminal 2: Admin UI (in new terminal)
npm run dev:admin
```

### 3. Login to Admin

Visit: http://localhost:3001

Login with:

- Email: `admin@acme-corp.com`
- Password: `Demo1234!`

**That's it! You're running!** 🎉

## 📚 What to Read Next

### Just Want to Use It?

→ See above Quick Start

### Want to Deploy to Heroku?

→ Read **DEPLOYMENT.md**

### Want to Understand the Combined App?

→ Read **COMBINED_APP_GUIDE.md**

### Want to Customize the Admin UI?

→ Read **admin/SETUP.md**

### Want to Learn the API?

→ Read **README.md** or visit http://localhost:3000/api-docs

### Want to Debug?

→ Use VS Code debugger (press F5)

## 🎯 Common Tasks

### Start Development

```bash
npm run dev          # Backend
npm run dev:admin    # Admin UI
```

### Test Production Build

```bash
npm run build
NODE_ENV=production npm start
# Visit http://localhost:3000
```

### Deploy to Heroku

```bash
git push heroku main
```

### Run Database Migrations

```bash
npm run migrate:dev    # Development
heroku run npm run migrate  # Production
```

### View Logs

```bash
# Local
Check terminal output

# Heroku
heroku logs --tail
```

## 🏗️ Architecture at a Glance

```
┌─────────────────────────────────────────┐
│         Pryze Manager (ONE APP)         │
├─────────────────────────────────────────┤
│                                         │
│  Frontend (Next.js)                     │
│  └─ Admin UI on port 3001 (dev)        │
│     └─ Static files in prod            │
│                                         │
│  Backend (Express + Node.js)            │
│  ├─ API Routes (/api/*)                │
│  ├─ Auth (/auth/*)                     │
│  ├─ Serves Admin UI (production)       │
│  └─ Port 3000                           │
│                                         │
│  Database (PostgreSQL)                  │
│  └─ Prisma ORM                          │
│                                         │
│  Cache/Queue (Redis)                    │
│  └─ BullMQ Workers                      │
│                                         │
└─────────────────────────────────────────┘
```

## 🎨 Features You Can Use Right Now

Once logged in to the admin UI:

1. ✅ **View Demo Data** - See products, markets
2. ✅ **Create Products** - Add new products
3. ✅ **Create Price Lists** - Set up pricing
4. ✅ **Resolve Prices** - Test the pricing engine
5. ✅ **View Audit Logs** - See all changes

More features ready to build:

- Price Items with conditions
- Market segmentation
- Version control workflow
- Approval process
- Organization management

## 💰 Costs

### Local Development

**FREE!** - Runs on your machine

### Heroku Production

- Essential Postgres: $5/mo
- Mini Redis: $3/mo
- Eco Dynos (2x): $10/mo
  **Total: ~$18/mo**

### Free Alternatives

- Railway.app - Free tier available
- Render.com - Free tier available
- Fly.io - Free tier available

## 🆘 Troubleshooting

### Port 3000 already in use

```bash
lsof -ti:3000 | xargs kill -9
```

### Database connection error

```bash
brew services start postgresql
```

### Redis connection error

```bash
brew services start redis
```

### Admin UI won't start

```bash
cd admin
rm -rf node_modules .next
npm install
```

### Build fails

```bash
# Clean and rebuild
rm -rf dist admin/out admin/node_modules
npm run build
```

## 🎓 Learning Path

**Day 1:** Setup and run locally  
**Day 2:** Explore the admin UI  
**Day 3:** Test the API with curl/Postman  
**Day 4:** Deploy to Heroku  
**Day 5:** Customize and extend

## 📞 Get Help

- ❓ **General questions** - Check README.md
- 🚢 **Deployment** - Check DEPLOYMENT.md
- 🎨 **Admin UI** - Check admin/README.md
- 🐛 **Debugging** - Use VS Code debugger (F5)
- 📖 **API** - Visit http://localhost:3000/api-docs

## ✅ Next Steps

1. **✅ Start the app** (see Quick Start above)
2. **✅ Login to admin UI** (http://localhost:3001)
3. **✅ Test creating a product**
4. **✅ Test price resolution**
5. **✅ Build more pages** (use admin/SETUP.md)
6. **✅ Deploy to Heroku** (use DEPLOYMENT.md)

---

## 🎉 You're All Set!

Your complete price management platform is ready!

**Start now:**

```bash
npm run dev
npm run dev:admin
```

**Happy coding! 🚀💰**
