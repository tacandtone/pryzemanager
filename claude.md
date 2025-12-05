# Price Management SaaS - Claude Code Instructions

A production-ready Node.js TypeScript SaaS for hierarchical price management with version control, deployable to Heroku.

## Quick Start

```bash
# Initialize project
npm init -y
npm install express @prisma/client bcrypt jsonwebtoken zod express-rate-limit bullmq ioredis cors helmet morgan swagger-ui-express
npm install -D typescript @types/node @types/express @types/bcrypt @types/jsonwebtoken ts-node-dev prisma vitest supertest @types/supertest

# Setup database
npx prisma init
npx prisma migrate dev --name init

# Deploy to Heroku
heroku create pryze-manager --region eu
heroku addons:create heroku-postgresql:essential-0
heroku addons:create heroku-redis:mini
heroku config:set JWT_SECRET=$(openssl rand -hex 32)
git push heroku main
```

## Core Architecture

**Tech Stack:**
- Backend: Node.js (TypeScript) + Express
- Database: PostgreSQL (ltree, jsonb, exclusion constraints)  
- ORM: Prisma
- Cache/Jobs: Redis + BullMQ
- Auth: JWT + bcrypt
- Testing: Vitest + Supertest

**Key Features:**
- Multi-tenant hierarchical pricing (Corporate → Regional → Local → Plant)
- Time-bounded prices with version control
- Adders (absolute/percentage) and bundles
- RBAC with ltree-based org hierarchy
- Audit trail and approval workflows

## Implementation Status Checklist

- [ ] Project structure initialized
- [ ] Prisma schema configured
- [ ] Authentication system (JWT)
- [ ] RBAC with hierarchical permissions
- [ ] Price resolution engine
- [ ] Version control & releases
- [ ] Background job processing
- [ ] API documentation (OpenAPI)
- [ ] Test suite configured
- [ ] Heroku deployment ready

## Project Structure

### Directory Layout

Create a new Node.js TypeScript project with the following structure:

```
pryze-manager/
├── src/
│   ├── server.ts              # Express entry
│   ├── config/                # Database, Redis, env
│   ├── middleware/            # Auth, RBAC, validation
│   ├── routes/                # API endpoints
│   ├── services/              # Business logic
│   ├── jobs/                  # Background workers
│   └── utils/                 # Helpers
├── prisma/                    # Database schema
├── tests/                     # Test suites
└── [config files]             # package.json, tsconfig, etc
```

### Package.json Configuration

Scripts:

```json
{
  "scripts": {
    "dev": "ts-node-dev --respawn --transpile-only src/server.ts",
    "build": "tsc",
    "start": "node dist/server.js",
    "worker": "node dist/jobs/worker.js",
    "migrate": "prisma migrate deploy",
    "seed": "ts-node src/scripts/seed.ts",
    "test": "vitest",
    "test:coverage": "vitest --coverage"
  }
}
```

**Procfile:**
```
web: npm run migrate && npm start
worker: npm run worker
```

## Database Schema (Prisma)

### Key Models & Relationships

```prisma
generator client {
  provider        = "prisma-client-js"
  previewFeatures = ["postgresqlExtensions"]
}

datasource db {
  provider   = "postgresql"
  url        = env("DATABASE_URL")
  extensions = [ltree, pgcrypto]
}

// ==================== IDENTITY & ORG ====================

model User {
  id            String   @id @default(cuid())
  email         String   @unique
  name          String
  passwordHash  String   @map("password_hash")
  isActive      Boolean  @default(true) @map("is_active")
  createdAt     DateTime @default(now()) @map("created_at")
  updatedAt     DateTime @updatedAt @map("updated_at")

  memberships   UserOrgMembership[]
  roleAssignments UserRoleAssignment[]
  auditLogs     AuditLog[]

  @@map("users")
}

model Organization {
  id        String   @id @default(cuid())
  name      String
  slug      String   @unique
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  memberships UserOrgMembership[]
  orgUnits    OrgUnit[]
  products    Product[]
  markets     Market[]
  segments    Segment[]
  plants      Plant[]
  priceLists  PriceList[]
  priceAdders PriceAdder[]
  bundles     Bundle[]
  priceBooks  PriceBook[]
  releases    Release[]
  auditLogs   AuditLog[]
  approvals   Approval[]

  @@map("organizations")
}

model OrgUnit {
  id             String   @id @default(cuid())
  organizationId String   @map("organization_id")
  name           String
  pathLtree      String   @map("path_ltree") @db.VarChar(500) // PostgreSQL ltree type
  parentId       String?  @map("parent_id")
  createdAt      DateTime @default(now()) @map("created_at")
  updatedAt      DateTime @updatedAt @map("updated_at")

  organization Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  parent       OrgUnit?     @relation("OrgUnitHierarchy", fields: [parentId], references: [id])
  children     OrgUnit[]    @relation("OrgUnitHierarchy")

  roleAssignments UserRoleAssignment[]
  priceLists      PriceList[]
  plants          Plant[]

  @@index([pathLtree], type: Gist) // GiST index for ltree
  @@map("org_units")
}

model Role {
  id          String   @id @default(cuid())
  key         String   @unique // e.g., ORG_ADMIN, PRICING_MANAGER
  description String?
  createdAt   DateTime @default(now()) @map("created_at")

  permissions RolePermission[]
  assignments UserRoleAssignment[]

  @@map("roles")
}

model Permission {
  id        String   @id @default(cuid())
  key       String   @unique // e.g., price.read, price.write
  description String?
  createdAt DateTime @default(now()) @map("created_at")

  roles RolePermission[]

  @@map("permissions")
}

model RolePermission {
  roleId       String @map("role_id")
  permissionId String @map("permission_id")

  role       Role       @relation(fields: [roleId], references: [id], onDelete: Cascade)
  permission Permission @relation(fields: [permissionId], references: [id], onDelete: Cascade)

  @@id([roleId, permissionId])
  @@map("role_permissions")
}

model UserOrgMembership {
  userId         String @map("user_id")
  organizationId String @map("organization_id")

  user         User         @relation(fields: [userId], references: [id], onDelete: Cascade)
  organization Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  @@id([userId, organizationId])
  @@map("user_org_memberships")
}

model UserRoleAssignment {
  id        String   @id @default(cuid())
  userId    String   @map("user_id")
  roleId    String   @map("role_id")
  orgUnitId String   @map("org_unit_id")
  createdAt DateTime @default(now()) @map("created_at")

  user    User    @relation(fields: [userId], references: [id], onDelete: Cascade)
  role    Role    @relation(fields: [roleId], references: [id], onDelete: Cascade)
  orgUnit OrgUnit @relation(fields: [orgUnitId], references: [id], onDelete: Cascade)

  @@unique([userId, roleId, orgUnitId])
  @@map("user_role_assignments")
}

// ==================== CATALOG & SEGMENTATION ====================

model Product {
  id             String   @id @default(cuid())
  organizationId String   @map("organization_id")
  sku            String
  name           String
  uom            String   @default("EA") // Unit of measure
  createdAt      DateTime @default(now()) @map("created_at")
  updatedAt      DateTime @updatedAt @map("updated_at")

  organization Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  priceItems   PriceItem[]

  @@unique([organizationId, sku])
  @@map("products")
}

model Market {
  id             String   @id @default(cuid())
  organizationId String   @map("organization_id")
  code           String
  name           String
  locale         String?  @default("en-US")
  createdAt      DateTime @default(now()) @map("created_at")

  organization Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  @@unique([organizationId, code])
  @@map("markets")
}

model Segment {
  id             String   @id @default(cuid())
  organizationId String   @map("organization_id")
  code           String
  name           String
  createdAt      DateTime @default(now()) @map("created_at")

  organization Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  @@unique([organizationId, code])
  @@map("segments")
}

model Plant {
  id             String   @id @default(cuid())
  organizationId String   @map("organization_id")
  code           String
  name           String
  orgUnitId      String?  @map("org_unit_id")
  createdAt      DateTime @default(now()) @map("created_at")

  organization Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  orgUnit      OrgUnit?     @relation(fields: [orgUnitId], references: [id])

  @@unique([organizationId, code])
  @@map("plants")
}

// ==================== PRICING ====================

enum PriceLevel {
  CORPORATE
  REGIONAL
  LOCAL
  PLANT

  @@map("price_level")
}

model PriceList {
  id             String     @id @default(cuid())
  organizationId String     @map("organization_id")
  name           String
  level          PriceLevel
  orgUnitId      String?    @map("org_unit_id")
  isActive       Boolean    @default(true) @map("is_active")
  createdAt      DateTime   @default(now()) @map("created_at")
  updatedAt      DateTime   @updatedAt @map("updated_at")

  organization Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  orgUnit      OrgUnit?     @relation(fields: [orgUnitId], references: [id])
  priceItems   PriceItem[]

  @@map("price_lists")
}

model PriceItem {
  id          String    @id @default(cuid())
  priceListId String    @map("price_list_id")
  productId   String    @map("product_id")
  currency    String    @default("USD")
  amount      Decimal   @db.Decimal(18, 4)
  startAt     DateTime? @map("start_at")
  endAt       DateTime? @map("end_at")
  conditions  Json?     // { marketId, segmentId, plantId, locale, etc. }
  createdAt   DateTime  @default(now()) @map("created_at")
  updatedAt   DateTime  @updatedAt @map("updated_at")

  priceList PriceList @relation(fields: [priceListId], references: [id], onDelete: Cascade)
  product   Product   @relation(fields: [productId], references: [id], onDelete: Cascade)

  @@index([productId, startAt, endAt])
  @@index([conditions], type: Gin)
  @@map("price_items")
}

enum CalculationType {
  ABSOLUTE
  PCT

  @@map("calculation_type")
}

model PriceAdder {
  id             String          @id @default(cuid())
  organizationId String          @map("organization_id")
  key            String
  description    String?
  calculation    CalculationType
  value          Decimal         @db.Decimal(18, 4)
  startAt        DateTime?       @map("start_at")
  endAt          DateTime?       @map("end_at")
  conditions     Json?
  createdAt      DateTime        @default(now()) @map("created_at")
  updatedAt      DateTime        @updatedAt @map("updated_at")

  organization Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  @@unique([organizationId, key])
  @@index([conditions], type: Gin)
  @@map("price_adders")
}

model Bundle {
  id             String    @id @default(cuid())
  organizationId String    @map("organization_id")
  code           String
  name           String
  startAt        DateTime? @map("start_at")
  endAt          DateTime? @map("end_at")
  rules          Json      // { components: [{ sku, qty }], bundlePrice?, allocation: 'proportional' | 'fixed' }
  createdAt      DateTime  @default(now()) @map("created_at")
  updatedAt      DateTime  @updatedAt @map("updated_at")

  organization Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)

  @@unique([organizationId, code])
  @@map("bundles")
}

// ==================== VERSIONING & RELEASE ====================

model PriceBook {
  id             String   @id @default(cuid())
  organizationId String   @map("organization_id")
  name           String
  description    String?
  createdAt      DateTime @default(now()) @map("created_at")
  updatedAt      DateTime @updatedAt @map("updated_at")

  organization Organization       @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  versions     PriceBookVersion[]

  @@map("price_books")
}

enum VersionStatus {
  DRAFT
  STAGED
  RELEASED
  ROLLED_BACK

  @@map("version_status")
}

model PriceBookVersion {
  id                 String        @id @default(cuid())
  priceBookId        String        @map("price_book_id")
  version            Int
  status             VersionStatus @default(DRAFT)
  createdBy          String        @map("created_by")
  createdAt          DateTime      @default(now()) @map("created_at")
  scheduledReleaseAt DateTime?     @map("scheduled_release_at")
  releasedAt         DateTime?     @map("released_at")
  notes              String?

  priceBook PriceBook           @relation(fields: [priceBookId], references: [id], onDelete: Cascade)
  changes   PriceBookChange[]
  releases  Release[]
  approvals Approval[]

  @@unique([priceBookId, version])
  @@map("price_book_versions")
}

enum ChangeKind {
  PRICE_ITEM
  ADDER
  BUNDLE

  @@map("change_kind")
}

enum ChangeType {
  CREATE
  UPDATE
  DELETE

  @@map("change_type")
}

model PriceBookChange {
  id         String     @id @default(cuid())
  versionId  String     @map("version_id")
  kind       ChangeKind
  entityId   String     @map("entity_id")
  changeType ChangeType @map("change_type")
  before     Json?
  after      Json?
  createdAt  DateTime   @default(now()) @map("created_at")

  version PriceBookVersion @relation(fields: [versionId], references: [id], onDelete: Cascade)

  @@index([versionId, kind])
  @@map("price_book_changes")
}

enum ReleaseStatus {
  PENDING
  IN_PROGRESS
  SUCCESS
  FAILED

  @@map("release_status")
}

model Release {
  id             String        @id @default(cuid())
  organizationId String        @map("organization_id")
  versionId      String        @map("version_id")
  status         ReleaseStatus @default(PENDING)
  initiatedBy    String        @map("initiated_by")
  initiatedAt    DateTime      @default(now()) @map("initiated_at")
  completedAt    DateTime?     @map("completed_at")
  errorMessage   String?       @map("error_message")

  organization Organization     @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  version      PriceBookVersion @relation(fields: [versionId], references: [id], onDelete: Cascade)

  @@map("releases")
}

// ==================== AUDIT & APPROVALS ====================

model AuditLog {
  id             String   @id @default(cuid())
  organizationId String   @map("organization_id")
  actorId        String   @map("actor_id")
  action         String
  entityType     String   @map("entity_type")
  entityId       String   @map("entity_id")
  before         Json?
  after          Json?
  timestamp      DateTime @default(now())

  organization Organization @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  actor        User         @relation(fields: [actorId], references: [id])

  @@index([organizationId, entityType, entityId])
  @@index([timestamp])
  @@map("audit_logs")
}

enum ApprovalState {
  REQUESTED
  APPROVED
  REJECTED

  @@map("approval_state")
}

model Approval {
  id             String        @id @default(cuid())
  organizationId String        @map("organization_id")
  subjectType    String        @map("subject_type") // 'PriceBookVersion'
  subjectId      String        @map("subject_id")
  state          ApprovalState @default(REQUESTED)
  requestedBy    String        @map("requested_by")
  decidedBy      String?       @map("decided_by")
  decidedAt      DateTime?     @map("decided_at")
  comment        String?
  createdAt      DateTime      @default(now()) @map("created_at")

  organization Organization      @relation(fields: [organizationId], references: [id], onDelete: Cascade)
  version      PriceBookVersion? @relation(fields: [subjectId], references: [id])

  @@index([organizationId, subjectType, subjectId])
  @@map("approvals")
}

// ==================== BACKGROUND JOBS ====================

model Job {
  id        String   @id @default(cuid())
  type      String
  payload   Json
  status    String   @default("pending")
  runAt     DateTime @default(now()) @map("run_at")
  attempts  Int      @default(0)
  createdAt DateTime @default(now()) @map("created_at")
  updatedAt DateTime @updatedAt @map("updated_at")

  @@index([status, runAt])
  @@map("jobs")
}
```

Enable PostgreSQL extensions:
```sql
CREATE EXTENSION IF NOT EXISTS ltree;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
```

## Configuration Templates

### Environment Variables

```env
NODE_ENV=production
PORT=3000
DATABASE_URL=postgresql://...
REDIS_URL=redis://...
JWT_SECRET=[32-char-min]
JWT_EXPIRES_IN=7d
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

### Environment Validation (src/config/env.ts)

```typescript
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z.string().default("3000"),
  DATABASE_URL: z.string(),
  REDIS_URL: z.string(),
  JWT_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default("7d"),
  RATE_LIMIT_WINDOW_MS: z.string().default("900000"),
  RATE_LIMIT_MAX_REQUESTS: z.string().default("100"),
});

export const env = envSchema.parse(process.env);
```

## Core Implementation Patterns

### Database & Redis Setup

```typescript
// Database (src/config/database.ts)
const prisma = new PrismaClient({
  log: process.env.NODE_ENV === "development" 
    ? ["query", "error", "warn"] : ["error"]
});

// Redis (src/config/redis.ts)
export const redisClient = new Redis(env.REDIS_URL);
export const releaseQueue = new Queue("releases", { connection: redisClient });
export const cachePrefix = "pryze:";
```

### Authentication Pattern

```typescript
// JWT utilities (src/utils/jwt.ts)
export interface JWTPayload {
  userId: string;
  organizationId: string;
  email: string;
}

export const signToken = (payload: JWTPayload): string =>
  jwt.sign(payload, env.JWT_SECRET, { expiresIn: env.JWT_EXPIRES_IN });

export const verifyToken = (token: string): JWTPayload =>
  jwt.verify(token, env.JWT_SECRET) as JWTPayload;

// Password hashing (src/utils/hash.ts)
export const hashPassword = (password: string) => bcrypt.hash(password, 10);
export const comparePassword = (password: string, hash: string) => 
  bcrypt.compare(password, hash);
```

### Middleware Components

```typescript
// Authentication middleware (src/middleware/auth.ts)
export interface AuthRequest extends Request {
  user?: { userId: string; organizationId: string; email: string; };
}

export const authenticate = (req: AuthRequest, res: Response, next: NextFunction) => {
  const token = req.headers.authorization?.substring(7);
  if (!token) return res.status(401).json({ error: "Unauthorized" });
  
  try {
    req.user = verifyToken(token);
    next();
  } catch {
    return res.status(401).json({ error: "Invalid token" });
  }
};
```

```typescript
// RBAC middleware (src/middleware/rbac.ts)
export const requirePermission = (permission: string) => 
  async (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" });
    
    const hasPermission = await checkPermission(
      req.user.userId, req.user.organizationId, permission
    );
    
    if (!hasPermission) 
      return res.status(403).json({ error: "Insufficient permissions" });
    
    next();
  };
```

```typescript
// Error handling (src/middleware/errorHandler.ts)
export class AppError extends Error {
  constructor(message: string, public statusCode = 500) {
    super(message);
  }
}

// Validation (src/middleware/validator.ts)
export const validate = (schema: ZodSchema) => 
  (req: Request, res: Response, next: NextFunction) => {
    try {
      schema.parse(req.body);
      next();
    } catch (error: any) {
      res.status(400).json({ error: error.errors });
    }
  };

// Rate limiting (src/middleware/rateLimiter.ts)
export const authLimiter = rateLimit({
  windowMs: parseInt(env.RATE_LIMIT_WINDOW_MS),
  max: parseInt(env.RATE_LIMIT_MAX_REQUESTS)
});
```

## Core Services

### RBAC Service (Hierarchical Permissions)

```typescript
export const checkPermission = async (
  userId: string, organizationId: string, permissionKey: string
): Promise<boolean> => {
  const cacheKey = `${cachePrefix}permissions:${userId}:${organizationId}`;
  
  // Check cache first
  const cached = await redisClient.get(cacheKey);
  if (cached) {
    return JSON.parse(cached).includes(permissionKey);
  }
  
  // Fetch from database using ltree hierarchy
  const permissions = await getEffectivePermissions(userId, organizationId);
  
  // Cache for 5 minutes
  await redisClient.setex(cacheKey, 300, JSON.stringify(permissions));
  return permissions.includes(permissionKey);
};

// Resolves permissions from all assigned roles in org hierarchy
export const getEffectivePermissions = async (
  userId: string, organizationId: string
): Promise<string[]> => {
  const assignments = await prisma.userRoleAssignment.findMany({
    where: { userId },
    include: { role: { include: { permissions: { include: { permission: true }}}}, orgUnit: true }
  });
  
  return [...new Set(assignments.flatMap(a => 
    a.role.permissions.map(rp => rp.permission.key)
  ))];
};
```

### Price Resolution Service

```typescript
export const resolvePrice = async (req: PriceResolutionRequest): Promise<PriceBreakdown | null> => {
  const at = req.at || new Date();
  
  // 1. Fetch applicable prices for time window
  const priceItems = await prisma.priceItem.findMany({
    where: {
      productId: req.productId,
      priceList: { organizationId: req.organizationId, isActive: true },
      OR: [
        { startAt: null, endAt: null },
        { startAt: { lte: at }, endAt: { gte: at } }
      ]
    },
    include: { priceList: true, product: true }
  });
  
  if (!priceItems.length) return null;
  
  // 2. Score by specificity & org level (Plant > Local > Regional > Corporate)
  const scored = priceItems.map(item => ({
    item,
    score: getLevelScore(item.priceList.level) + getSpecificityScore(item.conditions, req)
  })).sort((a, b) => b.score - a.score);
  
  const bestPrice = scored[0].item;
  
  // 3. Apply adders (absolute first, then percentage)
  const adders = await fetchApplicableAdders(req.organizationId, at);
  let finalPrice = new Decimal(bestPrice.amount);
  const appliedAdders = [];
  
  // Apply absolute adders
  for (const adder of adders.filter(a => a.calculation === "ABSOLUTE")) {
    finalPrice = finalPrice.plus(adder.value);
    appliedAdders.push(formatAdder(adder));
  }
  
  // Apply percentage adders
  for (const adder of adders.filter(a => a.calculation === "PCT")) {
    const amount = finalPrice.times(adder.value).div(100);
    finalPrice = finalPrice.plus(amount);
    appliedAdders.push({ ...formatAdder(adder), appliedAmount: amount });
  }
  
  return {
    basePrice: new Decimal(bestPrice.amount),
    currency: bestPrice.currency,
    source: { 
      priceItemId: bestPrice.id, 
      priceListId: bestPrice.priceListId,
      level: bestPrice.priceList.level 
    },
    adders: appliedAdders,
    finalPrice
  };
};

// Scoring helpers
const getLevelScore = (level: string) => 
  ({ PLANT: 400, LOCAL: 300, REGIONAL: 200, CORPORATE: 100 }[level] || 0);

const getSpecificityScore = (conditions: any, req: PriceResolutionRequest) => {
  let score = 0;
  if (conditions?.marketId === req.marketId) score += 10;
  if (conditions?.segmentId === req.segmentId) score += 10;
  if (conditions?.plantId === req.plantId) score += 10;
  return score;
};
```

### Versioning & Release Management

```typescript
// Version control workflow
export const createVersion = async (priceBookId: string, createdBy: string) => {
  const latestVersion = await prisma.priceBookVersion.findFirst({
    where: { priceBookId },
    orderBy: { version: "desc" }
  });
  
  return prisma.priceBookVersion.create({
    data: {
      priceBookId,
      version: (latestVersion?.version || 0) + 1,
      createdBy,
      status: "DRAFT"
    }
  });
};

export const stageVersion = async (versionId: string) => {
  const version = await validateVersionStatus(versionId, "DRAFT");
  await detectConflicts(version.changes);
  return updateVersionStatus(versionId, "STAGED");
};

export const releaseVersion = async (
  versionId: string, organizationId: string, initiatedBy: string, scheduledAt?: Date
) => {
  await validateVersionStatus(versionId, "STAGED");
  
  const release = await prisma.release.create({
    data: { organizationId, versionId, initiatedBy, status: "PENDING" }
  });
  
  // Queue for background processing
  await releaseQueue.add("processRelease", { releaseId: release.id }, 
    { delay: scheduledAt ? scheduledAt.getTime() - Date.now() : 0 });
  
  return release;
};
```

### Audit & Background Jobs

```typescript
// Audit logging
export const logAudit = async (data: AuditData) => 
  prisma.auditLog.create({ data });

export const getAuditLogs = async (organizationId: string, filters: AuditFilters) =>
  prisma.auditLog.findMany({
    where: { organizationId, ...filters },
    orderBy: { timestamp: "desc" },
    include: { actor: { select: { id: true, email: true, name: true }}}
  });
```

```typescript
// Background job processor (src/jobs/releaseProcessor.ts)
export const releaseWorker = new Worker("releases", async (job) => {
  const { releaseId } = job.data;
  
  try {
    await prisma.release.update({ 
      where: { id: releaseId }, 
      data: { status: "IN_PROGRESS" }
    });
    
    const release = await fetchReleaseWithChanges(releaseId);
    
    // Apply changes in transaction
    await prisma.$transaction(async (tx) => {
      for (const change of release.version.changes) {
        await applyChange(tx, change);
      }
      
      await tx.priceBookVersion.update({
        where: { id: release.versionId },
        data: { status: "RELEASED", releasedAt: new Date() }
      });
    });
    
    await markReleaseComplete(releaseId);
  } catch (error) {
    await markReleaseFailed(releaseId, error.message);
    throw error;
  }
}, { connection: redisClient });
```

## API Route Patterns

### Authentication Routes

```typescript
const router = Router();

// Registration with organization setup
router.post("/register", authLimiter, validate(registerSchema), async (req, res, next) => {
  try {
    const { email, name, password, organizationName, organizationSlug } = req.body;
    
    // Create org, user, and assign admin role in transaction
    const result = await prisma.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: { name: organizationName, slug: organizationSlug }
      });
      
      const user = await tx.user.create({
        data: {
          email, name,
          passwordHash: await hashPassword(password),
          memberships: { create: { organizationId: org.id }}
        }
      });
      
      await assignDefaultRole(tx, user.id, org.id);
      return { user, org };
    });
    
    const token = signToken({
      userId: result.user.id,
      organizationId: result.org.id,
      email: result.user.email
    });
    
    res.status(201).json({ token, user: result.user });
  } catch (error) {
    next(error);
  }
});

// Login
router.post("/login", authLimiter, validate(loginSchema), async (req, res, next) => {
  try {
    const user = await authenticateUser(req.body.email, req.body.password);
    const token = signToken({ 
      userId: user.id, 
      organizationId: user.organizationId, 
      email: user.email 
    });
    res.json({ token, user });
  } catch (error) {
    next(error);
  }
});
```

### Price Resolution Route

```typescript
router.post("/resolve", 
  authenticate, 
  requirePermission("price.read"),
  validate(resolveSchema),
  async (req: AuthRequest, res, next) => {
    try {
      const price = await resolvePrice({
        ...req.body,
        organizationId: req.user!.organizationId,
        at: req.body.at ? new Date(req.body.at) : undefined
      });
      
      if (!price) return res.status(404).json({ error: "No price found" });
      res.json(price);
    } catch (error) {
      next(error);
    }
  }
);
```

### Main Server Setup

```typescript
const app = express();

// Security & middleware
app.use(helmet());
app.use(cors());
app.use(morgan("combined"));
app.use(express.json());

// Route mounting
app.use("/auth", authRoutes);
app.use("/api", resolveRoutes);
app.use("/api/orgs", orgRoutes);
app.use("/api/products", productRoutes);
app.use("/api/pricing", pricingRoutes);
app.use("/api/versions", versioningRoutes);
app.use("/api/audit", auditRoutes);

// Health check
app.get("/health", (req, res) => 
  res.json({ status: "ok", timestamp: new Date().toISOString() }));

// Error handling
app.use(errorHandler);

app.listen(parseInt(env.PORT), () => 
  console.log(`Server running on port ${env.PORT}`));
```

## Initial Setup

### Seed Script

```typescript
async function seed() {
  // Create default roles
  const roles = [
    { key: "ORG_ADMIN", description: "Organization administrator" },
    { key: "PRICING_MANAGER", description: "Manage pricing" },
    { key: "APPROVER", description: "Approve releases" },
    { key: "VIEWER", description: "Read-only access" }
  ];
  
  // Create permissions
  const permissions = [
    "price.read", "price.write", "release.manage", 
    "admin.users", "audit.view"
  ];
  
  // Upsert roles and permissions
  for (const role of roles) {
    await prisma.role.upsert({ where: { key: role.key }, update: {}, create: role });
  }
  
  for (const key of permissions) {
    await prisma.permission.upsert({ where: { key }, update: {}, create: { key }});
  }
  
  // Assign all permissions to ORG_ADMIN
  await assignAllPermissionsToAdmin();
}
```

### Testing Configuration

```typescript
// vitest.config.ts
export default defineConfig({
  test: { globals: true, environment: "node", setupFiles: ["./tests/setup.ts"] }
});

// Example test
describe("Auth Routes", () => {
  it("should register a new user", async () => {
    const res = await request(app).post("/auth/register").send(testUserData);
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty("token");
  });
});
```

## Heroku Deployment

```bash
# Setup
heroku create pryze-manager --region eu
heroku addons:create heroku-postgresql:essential-0
heroku addons:create heroku-redis:mini
heroku config:set JWT_SECRET=$(openssl rand -hex 32)
heroku config:set NODE_ENV=production

# Deploy
git push heroku main
heroku run npx prisma migrate deploy
heroku run npm run seed
heroku ps:scale worker=1
```

Ensure `package.json` includes:
```json
{ "engines": { "node": "20.x", "npm": "10.x" }}
```

## Route Implementation Guide

**Required Routes:**
- `/api/orgs` - Organization & unit management
- `/api/products` - Product catalog
- `/api/pricing` - Price lists, items, adders, bundles
- `/api/versions` - Price books & releases
- `/api/approvals` - Approval workflows
- `/api/audit` - Audit logs

**Pattern for all routes:**
```typescript
router.[method](path, authenticate, requirePermission(perm), validate(schema), handler);
```

## API Documentation

Generate OpenAPI docs with tsoa or serve static spec:
```typescript
app.use("/api-docs", swaggerUi.serve, swaggerUi.setup(swaggerDocument));
```

## Key Implementation Notes

- Use database transactions for critical operations
- Implement exclusion constraints for overlapping price ranges
- Cache resolved prices in Redis with TTL
- Monitor Redis queue health and job failures
- Apply rate limiting to all public endpoints
- Set up structured logging and error tracking (Sentry)

## Optional Enhancements

- Bulk import/export (CSV/Excel)
- Price simulation for future dates
- Webhook notifications on releases
- React/Next.js admin dashboard
- Multi-currency with exchange rates
- Analytics and reporting

---

**Version:** 3.0 (Optimized)
**Author:** Mathias Roitto
**Last Updated:** 2025-10-28
