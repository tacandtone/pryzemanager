# 🐛 Complete Debugging Guide

## 📋 Debug Options in VS Code

Press **F5** in VS Code and you'll see these options:

### 🌟 Recommended (Use These!)

1. **🚀 Debug Full Stack (Backend + Admin)**

   - Starts BOTH backend and admin UI with debugger
   - Backend: http://localhost:3000
   - Admin UI: http://localhost:3001
   - **Best for full-stack development**

2. **🔥 Debug Everything (Backend + Admin + Worker)**
   - Starts backend, admin UI, AND background worker
   - All three processes with debugger attached
   - **Best for testing release workflows**

### 🔧 Individual Processes

3. **🚀 Debug Backend API (Port 3000)**

   - Only starts the backend API
   - Good for debugging API endpoints
   - Admin UI must be started separately if needed

4. **🎨 Debug Admin UI (Port 3001)**

   - Only starts the admin interface
   - **Requires backend to be running!**
   - Good for debugging UI components

5. **⚙️ Debug Worker**
   - Only starts the background worker
   - **Requires backend to be running!**
   - Good for debugging job processing

### 🏭 Production Testing

6. **🏭 Debug Production Mode (Unified App)**
   - Builds and runs the combined app (like Heroku)
   - Everything at http://localhost:3000
   - **Note:** This builds first (takes time)

### 🧪 Testing

7. **🧪 Debug Tests**
   - Runs test suite with debugger
   - Good for debugging failing tests

---

## 🎯 Quick Start - Which Option to Use?

### I Want to Debug the Full App

→ Select **"🚀 Debug Full Stack (Backend + Admin)"** and press F5

This starts both servers and you can debug everything!

### I Only Want to Debug the Backend API

→ Select **"🚀 Debug Backend API (Port 3000)"** and press F5

### I Only Want to Debug the Admin UI

1. First, manually start backend: `npm run dev` (in terminal)
2. Then select **"🎨 Debug Admin UI (Port 3001)"** and press F5

### I Want to Test How It Works on Heroku

→ Select **"🏭 Debug Production Mode (Unified App)"** and press F5

---

## 🔍 Step-by-Step: Debug Your First Request

### Example: Debug the Login Process

**Step 1:** Start Full Stack Debugger

- Press **F5**
- Select **"🚀 Debug Full Stack (Backend + Admin)"**
- Wait for both servers to start

**Step 2:** Set Breakpoint in Backend

- Open `src/routes/auth.routes.ts`
- Find line ~1475 (inside `router.post('/login', ...`)
- Click on the line number to add a red breakpoint dot

**Step 3:** Trigger the Login

- Open browser: http://localhost:3001
- Enter credentials and click "Sign In"

**Step 4:** Debugger Pauses!

- VS Code will pause at your breakpoint
- Hover over variables to see values
- Use the Debug toolbar:
  - Continue (F5)
  - Step Over (F10)
  - Step Into (F11)
  - Step Out (Shift+F11)

**Step 5:** Inspect Variables

- Check `req.body` to see email/password
- Check `user` to see database result
- Watch the `token` being generated

---

## 🎨 Debug Admin UI Components

### Debug React Components

**Step 1:** Start Admin UI Debugger

- Make sure backend is running: `npm run dev`
- Press F5 → Select **"🎨 Debug Admin UI (Port 3001)"**

**Step 2:** Set Breakpoint in Frontend

- Open `admin/src/app/login/page.tsx`
- Set breakpoint in `handleSubmit` function

**Step 3:** Use Browser DevTools

- Open http://localhost:3001
- Open Chrome DevTools (F12)
- Network tab shows API calls
- Console shows React errors
- React DevTools for component inspection

---

## 🔥 Debug Compounds (Multiple Processes)

### What Are Compounds?

Compounds start multiple debuggers at once. Perfect for full-stack debugging!

### Option 1: Backend + Admin

```
🚀 Debug Full Stack (Backend + Admin)
├─ Starts backend on port 3000
└─ Starts admin on port 3001
```

**Use when:** Building features that touch both frontend and backend

### Option 2: Everything

```
🔥 Debug Everything (Backend + Admin + Worker)
├─ Starts backend on port 3000
├─ Starts admin on port 3001
└─ Starts worker process
```

**Use when:** Testing release workflows, scheduled jobs, background processing

---

## 🛠️ Advanced Debugging

### Debug a Specific Service

1. Open the service file (e.g., `src/services/pricing.service.ts`)
2. Set breakpoint in the function you want to debug
3. Start backend debugger
4. Make an API call that triggers that service
5. Debugger pauses at your breakpoint!

### Debug Database Queries

Add this to your `.env`:

```env
DEBUG=prisma:*
```

Restart the backend and you'll see ALL database queries in the console!

### Debug Redis Operations

Add logging in `src/config/redis.ts`:

```typescript
redisClient.on("connect", () => {
  console.log("✅ Redis connected");
});

redisClient.on("error", (err) => {
  console.error("❌ Redis error:", err);
});
```

### Debug Background Jobs

1. Start the worker debugger: **"⚙️ Debug Worker"**
2. Set breakpoint in `src/jobs/releaseProcessor.ts`
3. Trigger a release from the admin UI or API
4. Worker pauses at your breakpoint!

---

## 💡 Debugging Tips

### 1. Use Console Logs Strategically

```typescript
// Good logging
console.log("🔍 Resolving price for:", { productId, marketId });
console.log("✅ Price resolved:", result);
console.error("❌ Error:", error);
```

### 2. Use the Debug Console

When paused at a breakpoint, type in Debug Console:

```javascript
// Inspect variables
req.user;
req.body;
product;

// Execute code
await prisma.product.count();
process.env.NODE_ENV;
```

### 3. Conditional Breakpoints

Right-click breakpoint → Edit Breakpoint → Add condition:

```javascript
req.user.email === "admin@acme-corp.com";
productId === "specific-id";
```

### 4. Logpoints

Right-click line number → Add Logpoint:

```javascript
User {req.user.name} is requesting {req.path}
```

Logs without stopping execution!

---

## 📊 Debug Different Scenarios

### Debug Price Resolution

1. Start: **"🚀 Debug Full Stack"**
2. Set breakpoint in `src/services/pricing.service.ts` (line ~1009)
3. In Admin UI or Postman, call `/api/resolve`
4. Step through the pricing algorithm!

### Debug Authentication

1. Start: **"🚀 Debug Backend API"**
2. Set breakpoint in `src/middleware/auth.ts` (line ~8)
3. Make any authenticated API call
4. Watch JWT verification!

### Debug RBAC Permissions

1. Start: **"🚀 Debug Backend API"**
2. Set breakpoint in `src/services/rbac.service.ts` (line ~11)
3. Make API call requiring permissions
4. See how permissions are checked!

### Debug Release Processing

1. Start: **"🔥 Debug Everything"** (includes worker)
2. Set breakpoint in `src/jobs/releaseProcessor.ts` (line ~25)
3. Create and release a price book version
4. Worker picks up job and pauses!

---

## 🚨 Common Debug Scenarios

### "Why isn't my breakpoint hitting?"

**Checklist:**

- ✅ Is the debugger actually attached? (see status bar)
- ✅ Is the code being executed? (add console.log to verify)
- ✅ Did you save the file? (unsaved changes shown with dot)
- ✅ Are you debugging the right process? (backend vs admin)

### "I can't see variable values"

**Solutions:**

- Hover over variables (wait a second)
- Check **Variables** panel in debug sidebar
- Use **Debug Console** to evaluate expressions
- Add variables to **Watch** panel

### "Admin UI is blank during debug"

**This is normal if:**

- You only started backend debugger
- Admin UI needs to be started separately or use compound

**Fix:**

- Use compound: **"🚀 Debug Full Stack"**
- Or manually start admin: `npm run dev:admin`

---

## 🎯 Debugging Workflows

### Workflow 1: Debug Backend Only

```bash
# Terminal: Start admin UI (no debugger)
npm run dev:admin

# VS Code: Debug backend
Press F5 → "🚀 Debug Backend API (Port 3000)"
```

### Workflow 2: Debug Both (Recommended)

```bash
# VS Code: Start both with debugger
Press F5 → "🚀 Debug Full Stack (Backend + Admin)"

# Everything runs with debugger attached!
```

### Workflow 3: Debug Production Build

```bash
# VS Code: Build and debug production mode
Press F5 → "🏭 Debug Production Mode (Unified App)"

# Builds everything, then starts with debugger
# Visit http://localhost:3000
```

---

## 🔧 Terminal-Based Debugging (Alternative)

If you prefer terminal debugging:

### Debug Backend

```bash
npm run dev:debug
```

Then in VS Code:

- Press F5 → Select **"🔌 Attach to Running Process"**

### Debug Worker

```bash
npm run worker:debug
```

Then attach debugger on port 9229

---

## 📝 Debug Checklist

Before debugging:

- [ ] Environment variables set (check `.env`)
- [ ] Database is running (`psql pryze_manager`)
- [ ] Redis is running (`redis-cli ping`)
- [ ] Dependencies installed (`npm install`)
- [ ] Prisma client generated (`npm run prisma:generate`)

During debugging:

- [ ] Set clear breakpoints
- [ ] Check Variables panel
- [ ] Use Debug Console for expressions
- [ ] Watch Call Stack for flow
- [ ] Check terminal output for logs

---

## 🎉 You're Ready to Debug!

**To start debugging NOW:**

1. Press **F5** in VS Code
2. Select **"🚀 Debug Full Stack (Backend + Admin)"**
3. Wait for both servers to start
4. Visit http://localhost:3001
5. Set breakpoints and start testing!

**Happy debugging! 🐛🔍**

---

## 💡 Pro Tips

1. **Use Compounds** for full-stack debugging
2. **Set breakpoints before starting** for faster debugging
3. **Use Debug Console** to test expressions
4. **Check terminal output** for valuable logs
5. **Use browser DevTools** alongside VS Code debugger

---

**Need more help?** Check the debug configurations in `.vscode/launch.json`!
