import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';
import { env } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import { apiLimiter } from './middleware/rateLimiter';

// Import routes
import authRoutes from './routes/auth.routes';
import resolveRoutes from './routes/resolve.routes';
import catalogRoutes from './routes/catalog.routes';
import productStructureRoutes from './routes/product-structure.routes';
import excelRoutes from './routes/excel.routes';
import pricingRoutes from './routes/pricing.routes';
import versioningRoutes from './routes/versioning.routes';
import approvalsRoutes from './routes/approvals.routes';
import auditRoutes from './routes/audit.routes';
import orgsRoutes from './routes/orgs.routes';
import lifecycleRoutes from './routes/lifecycle.routes';
import versionApprovalsRoutes from './routes/version-approvals.routes';
import draftContextRoutes from './routes/draft-context.routes';
import conflictsRoutes from './routes/conflicts.routes';

const app = express();

// Security middleware (adjusted for serving HTML)
app.use(
  helmet({
    contentSecurityPolicy: false, // Allow inline scripts for Next.js
    crossOriginEmbedderPolicy: false,
  })
);
app.use(cors());

// Logging
if (env.NODE_ENV !== 'test') {
  app.use(morgan('combined'));
}

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Health check (no auth required)
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    environment: env.NODE_ENV,
  });
});

// API routes (must come before static files)
app.use('/auth', authRoutes);
app.use('/api', apiLimiter); // Apply rate limiting to all API routes

app.use('/api', resolveRoutes);
app.use('/api', catalogRoutes);
app.use('/api', productStructureRoutes);
app.use('/api', excelRoutes);
app.use('/api', pricingRoutes);
app.use('/api', versioningRoutes);
app.use('/api', approvalsRoutes);
app.use('/api', auditRoutes);
app.use('/api', orgsRoutes);
app.use('/api', lifecycleRoutes);
app.use('/api', versionApprovalsRoutes);
app.use('/api', draftContextRoutes);
app.use('/api', conflictsRoutes);

// API documentation placeholder
app.get('/api-docs', (req, res) => {
  res.json({
    message: 'API documentation',
    version: '1.0.0',
    endpoints: {
      auth: ['/auth/register', '/auth/login'],
      catalog: [
        '/api/products',
        '/api/markets',
        '/api/segments',
        '/api/plants',
      ],
      pricing: [
        '/api/price-lists',
        '/api/price-items',
        '/api/adders',
        '/api/bundles',
      ],
      versioning: [
        '/api/price-books',
        '/api/versions',
        '/api/releases',
      ],
      approvals: ['/api/approvals'],
      audit: ['/api/audit'],
      orgs: ['/api/org-units', '/api/role-assignments', '/api/roles'],
      resolution: ['/api/resolve'],
    },
  });
});

// Serve static files from Next.js build (in production)
if (env.NODE_ENV === 'production') {
  const adminBuildPath = path.join(__dirname, '../admin/out');
  
  // Serve static files
  app.use(express.static(adminBuildPath));
  
  // Handle client-side routing - send all non-API requests to index.html
  app.get('*', (req, res) => {
    res.sendFile(path.join(adminBuildPath, 'index.html'));
  });
} else {
  // In development, show a helpful message
  app.get('*', (req, res) => {
    res.json({
      message: 'Development mode',
      info: 'API is running. Start admin UI separately with: cd admin && npm run dev',
      api: 'http://localhost:3000',
      admin: 'http://localhost:3001',
    });
  });
}

// Error handler (must be last)
app.use(errorHandler);

// Start server
const PORT = parseInt(env.PORT);

if (env.NODE_ENV !== 'test') {
  app.listen(PORT, () => {
    console.log('╔══════════════════════════════════════════╗');
    console.log('║   Pryze Manager - Price Management SaaS  ║');
    console.log('╚══════════════════════════════════════════╝');
    console.log(`🚀 Server running on port ${PORT}`);
    console.log(`📝 Environment: ${env.NODE_ENV}`);
    console.log(`🔗 Health check: http://localhost:${PORT}/health`);
    console.log(`📖 API docs: http://localhost:${PORT}/api-docs`);
    console.log('══════════════════════════════════════════');
  });
}

export default app;

