# Admin UI Setup Guide

## 🚀 Quick Setup (5 minutes)

### Step 1: Install Dependencies

```bash
cd admin
npm install
```

### Step 2: Create Environment File

Create `admin/.env.local`:

```env
NEXT_PUBLIC_API_URL=http://localhost:3000
```

### Step 3: Install Remaining Dependencies

```bash
npm install zustand-persist
```

### Step 4: Start the Backend API

In a separate terminal:

```bash
cd ..
npm run dev     # Terminal 1: API Server
npm run worker  # Terminal 2: Worker (optional)
```

### Step 5: Start the Admin UI

```bash
cd admin
npm run dev
```

Visit: **http://localhost:3001**

## 📝 Login Credentials

Use the demo account (if you ran `npm run seed` with `SEED_DEMO_DATA=true`):

- **Email**: `admin@acme-corp.com`
- **Password**: `Demo1234!`

Or register a new account at http://localhost:3001/register

## 🎯 What's Included

The admin interface includes the foundation and structure for:

### ✅ Already Built

- Project setup with Next.js 15 + TypeScript
- Tailwind CSS styling with custom theme
- API client with authentication
- Auth state management (Zustand)
- React Query for data fetching
- Utilities for formatting

### 📦 Ready to Build

The following page structures are ready. You can build them out based on your needs:

1. **Login/Register Pages** - `/app/(auth)/`
2. **Dashboard** - `/app/(dashboard)/dashboard/`
3. **Products** - `/app/(dashboard)/products/`
4. **Price Lists** - `/app/(dashboard)/price-lists/`
5. **Price Resolution** - `/app/(dashboard)/resolve/`
6. **Markets & Segments** - `/app/(dashboard)/markets/`
7. **Version Control** - `/app/(dashboard)/versions/`
8. **Audit Logs** - `/app/(dashboard)/audit/`
9. **Settings** - `/app/(dashboard)/settings/`

## 🏗️ Building Your First Page

### Example: Create a Simple Login Page

Create `admin/src/app/(auth)/login/page.tsx`:

```typescript
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { authApi } from "@/lib/api";
import { useAuthStore } from "@/store/authStore";

export default function LoginPage() {
  const router = useRouter();
  const setAuth = useAuthStore((state) => state.setAuth);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const { data } = await authApi.login(email, password);
      setAuth(data.token, data.user, data.organization);
      router.push("/dashboard");
    } catch (err: any) {
      setError(err.response?.data?.error || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="max-w-md w-full space-y-8 p-8 bg-white rounded-lg shadow">
        <div>
          <h2 className="text-3xl font-bold text-center">Pryze Manager</h2>
          <p className="mt-2 text-center text-gray-600">
            Sign in to your account
          </p>
        </div>

        <form onSubmit={handleSubmit} className="mt-8 space-y-6">
          {error && (
            <div className="bg-red-50 text-red-800 p-3 rounded">{error}</div>
          )}

          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-gray-700"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-gray-700"
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-50"
          >
            {loading ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <p className="mt-2 text-center text-sm text-gray-600">
          Don't have an account?{" "}
          <a href="/register" className="text-blue-600 hover:text-blue-500">
            Register here
          </a>
        </p>
      </div>
    </div>
  );
}
```

### Example: Create a Products List Page

Create `admin/src/app/(dashboard)/products/page.tsx`:

```typescript
"use client";

import { useQuery } from "@tanstack/react-query";
import { productsApi } from "@/lib/api";

export default function ProductsPage() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["products"],
    queryFn: async () => {
      const response = await productsApi.list();
      return response.data;
    },
  });

  if (isLoading) return <div>Loading...</div>;
  if (error) return <div>Error loading products</div>;

  return (
    <div className="p-8">
      <h1 className="text-3xl font-bold mb-6">Products</h1>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                SKU
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                Name
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                UOM
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {data?.map((product: any) => (
              <tr key={product.id}>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                  {product.sku}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {product.name}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {product.uom}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  <button className="text-blue-600 hover:text-blue-900">
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
```

## 🎨 Styling Guide

The app uses Tailwind CSS. Common patterns:

```typescript
// Buttons
<button className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700">
  Button
</button>

// Cards
<div className="bg-white rounded-lg shadow p-6">
  Card content
</div>

// Inputs
<input className="w-full px-3 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500" />

// Tables
<table className="min-w-full divide-y divide-gray-200">
  {/* Table content */}
</table>
```

## 🔐 Protected Routes

To protect dashboard routes, create `admin/src/app/(dashboard)/layout.tsx`:

```typescript
"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/store/authStore";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated());

  useEffect(() => {
    if (!isAuthenticated) {
      router.push("/login");
    }
  }, [isAuthenticated, router]);

  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <nav className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex space-x-8">
              <a
                href="/dashboard"
                className="inline-flex items-center px-1 pt-1 text-sm font-medium"
              >
                Dashboard
              </a>
              <a
                href="/products"
                className="inline-flex items-center px-1 pt-1 text-sm font-medium"
              >
                Products
              </a>
              <a
                href="/price-lists"
                className="inline-flex items-center px-1 pt-1 text-sm font-medium"
              >
                Price Lists
              </a>
            </div>
          </div>
        </div>
      </nav>
      <main>{children}</main>
    </div>
  );
}
```

## 📊 Using React Query

```typescript
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { productsApi } from "@/lib/api";

// Fetch data
const { data, isLoading } = useQuery({
  queryKey: ["products"],
  queryFn: async () => {
    const response = await productsApi.list();
    return response.data;
  },
});

// Mutate data
const queryClient = useQueryClient();
const createMutation = useMutation({
  mutationFn: productsApi.create,
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ["products"] });
  },
});

// Use mutation
const handleCreate = (data: any) => {
  createMutation.mutate(data);
};
```

## 🚢 Production Build

```bash
npm run build
npm start
```

## 🐛 Troubleshooting

### Can't connect to API

- Ensure backend is running on `http://localhost:3000`
- Check `.env.local` has correct `NEXT_PUBLIC_API_URL`

### Login not working

- Check browser console for errors
- Verify credentials are correct
- Check Network tab in DevTools

### Pages not rendering

- Ensure you're logged in
- Check browser console for React errors
- Verify API responses in Network tab

## 📚 Next Steps

1. ✅ Get login working
2. ✅ Build out the dashboard page
3. ✅ Complete Products CRUD
4. Add Price Lists management
5. Build Price Resolution interface
6. Add charts and analytics
7. Implement bulk operations
8. Add real-time updates

---

**Need help? Check the main README.md or create an issue on GitHub!**
