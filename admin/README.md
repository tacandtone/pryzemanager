# Pryze Manager - Admin Interface

Modern admin interface for the Pryze Manager Price Management SaaS platform.

## 🎨 Features

- **Authentication** - Login/Register with JWT
- **Dashboard** - Overview with analytics
- **Products Management** - CRUD operations for products
- **Price Lists** - Manage hierarchical price lists (Corporate, Regional, Local, Plant)
- **Price Items** - Set prices with conditions and time bounds
- **Price Resolution** - Test price resolution with real-time preview
- **Markets & Segments** - Manage market and customer segments
- **Version Control** - Draft, stage, and release price changes
- **Approvals** - Request and manage approvals
- **Audit Log** - Complete activity history
- **Organizations** - Manage org units and role assignments

## 🚀 Getting Started

### Prerequisites

- Node.js 20.x
- Running backend API on http://localhost:3000

### Installation

```bash
cd admin
npm install
```

### Configuration

The admin app connects to your API at `http://localhost:3000` by default.

To change this, set the environment variable in `.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:3000
```

### Run Development Server

```bash
npm run dev
```

The admin interface will be available at **http://localhost:3001**

###Build for Production

```bash
npm run build
npm start
```

## 📁 Project Structure

```
admin/
├── src/
│   ├── app/                    # Next.js app router
│   │   ├── (auth)/            # Auth pages (login, register)
│   │   ├── (dashboard)/       # Dashboard pages
│   │   │   ├── dashboard/     # Main dashboard
│   │   │   ├── products/      # Products management
│   │   │   ├── price-lists/   # Price lists
│   │   │   ├── price-items/   # Price items
│   │   │   ├── resolve/       # Price resolution
│   │   │   ├── markets/       # Markets & segments
│   │   │   ├── versions/      # Version control
│   │   │   ├── audit/         # Audit logs
│   │   │   └── settings/      # Settings & org management
│   │   ├── layout.tsx         # Root layout
│   │   └── page.tsx           # Redirect to login
│   ├── components/            # Reusable components
│   │   ├── ui/               # UI primitives
│   │   ├── layout/           # Layout components
│   │   └── providers.tsx     # React Query provider
│   ├── lib/                  # Utilities
│   │   ├── api.ts            # API client
│   │   └── utils.ts          # Helper functions
│   └── store/                # State management
│       └── authStore.ts      # Auth state (Zustand)
├── public/                   # Static assets
├── package.json
├── tsconfig.json
├── tailwind.config.ts
└── next.config.js
```

## 🔐 Authentication

### Login

Default demo credentials (if seeded):

- Email: `admin@acme-corp.com`
- Password: `Demo1234!`

Or register a new account directly from the interface.

## 📊 Main Features

### 1. Dashboard

- Overview statistics
- Recent activities
- Quick actions
- Analytics charts

### 2. Products Management

- List all products
- Create/Edit/Delete products
- Filter and search
- Bulk operations

### 3. Price Lists

- Hierarchical price lists (Corporate → Regional → Local → Plant)
- Associate with org units
- Active/Inactive status
- View price items

### 4. Price Items

- Set prices for products
- Add conditions (market, segment, plant, locale)
- Time-bounded prices (start/end dates)
- Currency support

### 5. Price Resolution

- Test price resolution
- Select product and context (market, segment, plant)
- See price breakdown
- View applied adders
- Real-time calculation

### 6. Version Control

- Create price books
- Add versions (drafts)
- Stage and review changes
- Release or schedule releases
- Rollback functionality

### 7. Audit Log

- View all changes
- Filter by entity type, user, date
- See before/after diffs
- Export logs

## 🎨 UI Components

The admin interface uses custom UI components built with Tailwind CSS:

- **Button** - Multiple variants (primary, secondary, outline, ghost)
- **Card** - Content containers
- **Input** - Form inputs with validation
- **Select** - Dropdown selects
- **Table** - Data tables with sorting/filtering
- **Modal** - Dialogs and overlays
- **Badge** - Status indicators
- **Alert** - Notifications
- **Tabs** - Tabbed interfaces
- **Form** - Form handling with validation

## 🔧 API Integration

All API calls are handled through `src/lib/api.ts`:

```typescript
import { productsApi } from "@/lib/api";

// List products
const { data } = await productsApi.list();

// Create product
await productsApi.create({
  sku: "PROD-001",
  name: "Widget",
  uom: "EA",
});
```

## 📱 Responsive Design

The admin interface is fully responsive:

- ✅ Desktop (1920x1080+)
- ✅ Laptop (1366x768+)
- ✅ Tablet (768x1024)
- ✅ Mobile (375x667+)

## 🚢 Deployment

### Deploy to Vercel

```bash
npm install -g vercel
vercel
```

### Deploy to Netlify

```bash
npm run build
# Deploy the .next folder
```

### Docker

```bash
docker build -t pryze-admin .
docker run -p 3001:3001 -e NEXT_PUBLIC_API_URL=http://api:3000 pryze-admin
```

## 🛠️ Development

### Add a New Page

1. Create page in `src/app/(dashboard)/your-page/page.tsx`
2. Add route to navigation in `src/components/layout/Sidebar.tsx`
3. Create API functions in `src/lib/api.ts`
4. Build components in `src/components/your-page/`

### Add New API Endpoint

```typescript
// In src/lib/api.ts
export const yourApi = {
  list: () => api.get("/api/your-endpoint"),
  create: (data: any) => api.post("/api/your-endpoint", data),
};
```

## 🐛 Debugging

### Check API Connection

```bash
curl http://localhost:3000/health
```

### View Network Requests

Open browser DevTools → Network tab to see all API calls

### Check Auth Token

```javascript
localStorage.getItem("token");
```

## 📝 TODO

- [ ] Add data export (CSV, Excel)
- [ ] Implement bulk operations
- [ ] Add price history charts
- [ ] Real-time notifications (WebSockets)
- [ ] Advanced filtering and search
- [ ] Dark mode toggle
- [ ] Multi-language support
- [ ] Email notifications
- [ ] Role-based UI (hide features based on permissions)

## 🤝 Contributing

1. Create a feature branch
2. Make your changes
3. Test thoroughly
4. Submit a pull request

## 📄 License

MIT License - see LICENSE file

---

**Built with Next.js 15, React 19, TypeScript, Tailwind CSS, and ❤️**
