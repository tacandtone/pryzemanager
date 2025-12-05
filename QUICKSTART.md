# Quick Start Guide

Get up and running with Pryze Manager in 5 minutes!

## Prerequisites

- Node.js 20.x
- PostgreSQL 14.x
- Redis 6.x

## Installation

### 1. Install Dependencies

```bash
npm install
```

### 2. Setup Environment

```bash
# Copy environment file
cp .env.example .env

# Generate JWT secret
openssl rand -hex 32

# Edit .env and paste the JWT secret
```

### 3. Setup Database

```bash
# Create database
createdb pryze_manager

# Enable extensions (run in psql)
psql pryze_manager -c "CREATE EXTENSION IF NOT EXISTS ltree;"
psql pryze_manager -c "CREATE EXTENSION IF NOT EXISTS pgcrypto;"

# Generate Prisma client
npm run prisma:generate

# Run migrations
npm run migrate:dev

# Seed database (creates roles, permissions, and demo data)
npm run seed
```

### 4. Start Application

```bash
# Terminal 1: Start API server
npm run dev

# Terminal 2: Start worker
npm run worker
```

The server is now running at `http://localhost:3000`

## Test the API

### 1. Register a User

```bash
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "name": "Test User",
    "password": "password123",
    "organizationName": "Test Corp",
    "organizationSlug": "test-corp"
  }'
```

Save the returned `token`.

### 2. Create a Product

```bash
curl -X POST http://localhost:3000/api/products \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "sku": "WIDGET-001",
    "name": "Super Widget",
    "uom": "EA"
  }'
```

Save the returned `id`.

### 3. Create a Price List

```bash
curl -X POST http://localhost:3000/api/price-lists \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "name": "Standard Prices 2025",
    "level": "CORPORATE"
  }'
```

Save the returned `id`.

### 4. Add a Price Item

```bash
curl -X POST http://localhost:3000/api/price-items \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "priceListId": "PRICE_LIST_ID",
    "productId": "PRODUCT_ID",
    "amount": 99.99,
    "currency": "USD"
  }'
```

### 5. Resolve a Price

```bash
curl -X POST http://localhost:3000/api/resolve \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "productId": "PRODUCT_ID"
  }'
```

You should get back:
```json
{
  "basePrice": "99.9900",
  "currency": "USD",
  "source": {
    "priceItemId": "...",
    "priceListId": "...",
    "level": "CORPORATE"
  },
  "adders": [],
  "finalPrice": "99.9900",
  "computedAt": "2025-10-27T..."
}
```

## Using Demo Data

If you enabled `SEED_DEMO_DATA=true` in your `.env`:

```bash
# Login with demo user
curl -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "admin@acme-corp.com",
    "password": "Demo1234!"
  }'
```

The demo data includes:
- Organization: ACME Corporation
- Products: Widget A, Widget B, Service Package
- Markets: US, EU, Sweden

## Next Steps

- Read the [full documentation](README.md)
- Explore [API endpoints](http://localhost:3000/api-docs)
- Check out the [Prisma schema](prisma/schema.prisma)
- Review [example workflows](claude.md)

## Troubleshooting

### Database Connection Error

Make sure PostgreSQL is running:
```bash
# macOS
brew services start postgresql

# Linux
sudo systemctl start postgresql
```

### Redis Connection Error

Make sure Redis is running:
```bash
# macOS
brew services start redis

# Linux
sudo systemctl start redis
```

### Migration Errors

Reset the database:
```bash
npx prisma migrate reset
npm run seed
```

### Port Already in Use

Change the port in `.env`:
```env
PORT=3001
```

## Production Checklist

Before deploying to production:

- [ ] Change JWT_SECRET to a strong random value
- [ ] Set NODE_ENV=production
- [ ] Configure DATABASE_URL for production database
- [ ] Set up proper Redis instance
- [ ] Enable HTTPS
- [ ] Set up monitoring and logging
- [ ] Configure backup strategy
- [ ] Review rate limits
- [ ] Set SEED_DEMO_DATA=false

---

**Need Help?** Check the [README](README.md) or create an issue on GitHub.

