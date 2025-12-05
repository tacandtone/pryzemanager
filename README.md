# Pryze Manager

> **Enterprise-grade Price Management SaaS** with multi-tenant support, hierarchical pricing, version control, and integrated admin interface.

[![TypeScript](https://img.shields.io/badge/TypeScript-5.5-blue.svg)](https://www.typescriptlang.org/)
[![Node.js](https://img.shields.io/badge/Node.js-20.x-green.svg)](https://nodejs.org/)
[![Next.js](https://img.shields.io/badge/Next.js-15-black.svg)](https://nextjs.org/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)

## 🚀 Unified Application

**Backend API + Admin UI in ONE application!**

- 🎯 **Single Deployment** - Deploy everything to Heroku with one command
- 🔄 **Seamless Integration** - Admin UI and API work together perfectly
- 🚢 **Production Ready** - Optimized build process for Heroku
- 💻 **Great DX** - Separate dev servers with hot reload

## 📦 Quick Start

### Prerequisites

- Node.js 20.x
- PostgreSQL 14.x
- Redis 6.x

### Installation

```bash
# Clone and install
git clone <your-repo>
cd PryzeManager
npm install

# Setup database
createdb pryze_manager
psql pryze_manager -c "CREATE EXTENSION IF NOT EXISTS ltree;"
psql pryze_manager -c "CREATE EXTENSION IF NOT EXISTS pgcrypto;"

# Configure environment
cp .env.example .env
# Edit .env with your settings

# Run migrations
npm run migrate:dev

# Seed database
npm run seed
```

### Development Mode

**Option 1: Separate Servers (Recommended)**

```bash
# Terminal 1: Backend API
npm run dev

# Terminal 2: Admin UI (with hot reload)
npm run dev:admin

# Terminal 3: Worker (optional)
npm run worker
```

- Backend API: http://localhost:3000
- Admin UI: http://localhost:3001 (with hot reload!)

**Option 2: Production-like**

```bash
# Build everything
npm run build

# Start as one app
NODE_ENV=production npm start
```

- Everything at: http://localhost:3000

### Production Deployment

```bash
# Deploy to Heroku (builds both backend + admin automatically)
git push heroku main

# Or build and test locally
npm run build
NODE_ENV=production npm start
```

## 🎨 Features

### Backend API

- **Multi-Tenant Architecture** - Complete organization isolation
- **Hierarchical Pricing** - PLANT > LOCAL > REGIONAL > CORPORATE
- **Smart Price Resolution** - Precedence-based with conditions
- **Price Adders** - Absolute & percentage calculations
- **Bundles** - Grouped SKUs with custom rules
- **Time-Bounded Prices** - Start/end dates support
- **Version Control** - Draft → Staged → Released workflow
- **Release Management** - Scheduled releases & rollback
- **Approval Workflows** - Request/approve/reject
- **Complete Audit Trail** - All changes logged
- **RBAC** - Role-based access with ltree hierarchy
- **Background Jobs** - Redis + BullMQ for async processing

### Admin Interface

- 🔐 **Authentication** - Login/Register with JWT
- 📊 **Dashboard** - Overview with analytics
- 📦 **Products Management** - CRUD for products
- 💵 **Price Lists** - Hierarchical price management
- 🔍 **Price Resolution** - Test calculations in real-time
- 🌍 **Markets & Segments** - Geographic and customer segmentation
- 📋 **Version Control** - Visual release management
- ✅ **Approvals** - Workflow interface
- 📈 **Audit Log** - Complete history viewer
- ⚙️ **Settings** - Org units and user management

## 📁 Project Structure

```
PryzeManager/
├── src/                        # Backend (Express + Prisma)
│   ├── config/                 # Configuration
│   ├── middleware/             # Express middleware
│   ├── routes/                 # API routes
│   ├── services/               # Business logic
│   ├── jobs/                   # Background workers
│   └── server.ts               # Main server (serves API + UI)
├── admin/                      # Admin UI (Next.js)
│   ├── src/
│   │   ├── app/                # Pages (login, dashboard, etc.)
│   │   ├── lib/                # API client
│   │   ├── components/         # React components
│   │   └── store/              # State management
│   └── out/                    # Built static files (production)
├── prisma/
│   └── schema.prisma           # Database schema
├── dist/                       # Compiled backend
├── package.json                # Root package with unified scripts
├── Procfile                    # Heroku deployment
├── DEPLOYMENT.md               # Detailed deployment guide
└── README.md                   # This file
```

## 🔐 Login

After seeding, use these credentials:

- **Email**: `admin@acme-corp.com`
- **Password**: `Demo1234!`

## 📖 API Documentation

### Base URL

- Development: `http://localhost:3000`
- Production: `https://your-app.herokuapp.com`

### Authentication

```bash
POST /auth/login
POST /auth/register
```

### Core Endpoints

- `/api/products` - Product management
- `/api/price-lists` - Price list management
- `/api/price-items` - Price item management
- `/api/resolve` - Price resolution
- `/api/markets` - Market management
- `/api/segments` - Segment management
- `/api/price-books` - Version control
- `/api/versions` - Release management
- `/api/audit` - Audit logs
- `/api/org-units` - Organization management

Full API documentation: http://localhost:3000/api-docs

## 🚀 Deployment to Heroku

### One-Time Setup

```bash
# Login and create app
heroku login
heroku create your-pryze-manager

# Add services
heroku addons:create heroku-postgresql:essential-0
heroku addons:create heroku-redis:mini

# Set environment
heroku config:set JWT_SECRET=$(openssl rand -hex 32)
heroku config:set NODE_ENV=production

# Deploy
git push heroku main

# Initialize
heroku run npm run migrate
heroku run npm run seed
heroku ps:scale worker=1
```

### Updates

```bash
git add .
git commit -m "Your changes"
git push heroku main
```

Heroku automatically:

1. Installs dependencies
2. Builds backend (TypeScript → dist/)
3. Builds admin UI (Next.js → admin/out/)
4. Starts the server
5. Serves everything on one port!

See `DEPLOYMENT.md` for detailed deployment instructions.

## 🧪 Testing

```bash
# Run tests
npm test

# With coverage
npm run test:coverage

# Debug tests
npm run test:debug
```

## 🛠️ Development

### Project Scripts

```bash
# Development
npm run dev              # Start backend API
npm run dev:admin        # Start admin UI (separate)
npm run worker           # Start background worker

# Building
npm run build            # Build everything (backend + admin)
npm run build:backend    # Build backend only
npm run build:admin      # Build admin UI only

# Database
npm run migrate:dev      # Run migrations (dev)
npm run migrate          # Run migrations (prod)
npm run seed             # Seed database
npm run prisma:generate  # Generate Prisma client
npm run prisma:studio    # Open Prisma Studio

# Production
npm start                # Start in production mode
```

### Environment Variables

```env
# Required
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://user:pass@localhost/pryze_manager
REDIS_URL=redis://localhost:6379
JWT_SECRET=your-secret-at-least-32-chars

# Optional
JWT_EXPIRES_IN=7d
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
SEED_DEMO_DATA=true
```

## 📊 Architecture

### Tech Stack

**Backend:**

- Node.js 20 + TypeScript
- Express.js
- Prisma ORM
- PostgreSQL (ltree, pgcrypto)
- Redis + BullMQ
- JWT + bcrypt

**Admin UI:**

- Next.js 15 (Static Export)
- React 19
- TypeScript
- Tailwind CSS
- React Query
- Zustand
- Axios

### How They Work Together

**Development:**

- Backend runs on port 3000
- Admin UI runs on port 3001 (Next.js dev server)
- Admin makes API calls to localhost:3000

**Production:**

- Backend compiles to `dist/`
- Admin builds to static files in `admin/out/`
- Express serves both:
  - `/api/*`, `/auth/*` → Backend API
  - `/*` → Admin UI static files
- Everything on ONE port!

## 🐛 Troubleshooting

### Can't connect to database

```bash
# Check PostgreSQL is running
brew services list | grep postgresql
brew services start postgresql
```

### Redis connection error

```bash
# Check Redis is running
brew services list | grep redis
brew services start redis
```

### Admin UI not building

```bash
cd admin
rm -rf node_modules .next out
npm install
npm run build
```

### Build fails on Heroku

```bash
# Check logs
heroku logs --tail

# Common fixes
heroku config:set NODE_ENV=production
heroku buildpacks:clear
heroku buildpacks:add heroku/nodejs
```

## 📚 Documentation

- **DEPLOYMENT.md** - Detailed Heroku deployment guide
- **admin/README.md** - Admin UI documentation
- **admin/SETUP.md** - Admin UI development guide
- **ADMIN_UI_COMPLETE.md** - Integration overview
- **claude.md** - Full specification

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📄 License

MIT License - see LICENSE file

## 🙏 Acknowledgments

- Built with [Prisma](https://www.prisma.io/)
- Powered by [Express.js](https://expressjs.com/) & [Next.js](https://nextjs.org/)
- Job queue by [BullMQ](https://docs.bullmq.io/)

## 📞 Support

- Health check: `/health`
- API docs: `/api-docs`
- Heroku logs: `heroku logs --tail`

---

**🎉 Your complete price management platform - backend + admin in one app!**

**Start developing:**

```bash
npm run dev          # Backend
npm run dev:admin    # Admin UI
```

**Deploy to production:**

```bash
git push heroku main
```

**That's it!** 🚀
