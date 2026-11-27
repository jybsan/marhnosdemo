import Fastify from 'fastify';
import cors from '@fastify/cors';
import formbody from '@fastify/formbody';
import jwt from '@fastify/jwt';
import { config } from './config/env.js';

// Routes
import authRoutes from './routes/auth.routes.js';
import assetsRoutes from './routes/assets.routes.js';
import assignmentsRoutes from './routes/assignments.routes.js';
import employeesRoutes from './routes/employees.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import catalogsRoutes from './routes/catalogs.routes.js';
import responsibilityRoutes from './routes/responsibility.routes.js';
import auditRoutes from './routes/audit.routes.js';

const app = Fastify({
  logger: {
    level: config.isDev ? 'info' : 'warn',
    transport: config.isDev
      ? { target: 'pino-pretty', options: { colorize: true } }
      : undefined,
  },
});

// ── Plugins ──────────────────────────────────────────────────
await app.register(cors, {
  origin: true,
  credentials: true,
});

await app.register(formbody);

await app.register(jwt, {
  secret: config.jwt.secret,
});

// ── Serve frontend in production ────────────────────────────
if (!config.isDev) {
  const fastifyStatic = await import('@fastify/static');
  const path = await import('path');
  const { fileURLToPath } = await import('url');
  const __dirname = path.default.dirname(fileURLToPath(import.meta.url));

  await app.register(fastifyStatic.default, {
    root: path.default.join(__dirname, '..', 'dist'),
    prefix: '/',
    decorateReply: true,
  });

  // SPA fallback: any non-API route serves index.html
  app.setNotFoundHandler((request, reply) => {
    if (request.url.startsWith('/api/')) {
      return reply.status(404).send({ error: 'Ruta no encontrada' });
    }
    return reply.sendFile('index.html');
  });
}

// ── Health check ─────────────────────────────────────────────
app.get('/health', async () => ({
  status: 'ok',
  timestamp: new Date().toISOString(),
  version: '1.0.0',
}));

// ── API Routes ───────────────────────────────────────────────
app.register(authRoutes, { prefix: '/api/auth' });
app.register(assetsRoutes, { prefix: '/api/assets' });
app.register(assignmentsRoutes, { prefix: '/api/assignments' });
app.register(employeesRoutes, { prefix: '/api/employees' });
app.register(dashboardRoutes, { prefix: '/api/dashboard' });
app.register(catalogsRoutes, { prefix: '/api/catalogs' });
app.register(responsibilityRoutes, { prefix: '/api/responsibility-sheets' });
app.register(auditRoutes, { prefix: '/api/audit' });

// ── Error handler ────────────────────────────────────────────
app.setErrorHandler((error, request, reply) => {
  request.log.error(error);

  // Prisma known errors
  if (error.code === 'P2002') {
    return reply.status(409).send({
      error: 'Ya existe un registro con esos datos',
      field: error.meta?.target,
    });
  }

  if (error.code === 'P2025') {
    return reply.status(404).send({ error: 'Registro no encontrado' });
  }

  return reply.status(error.statusCode || 500).send({
    error: config.isDev ? error.message : 'Error interno del servidor',
  });
});

// ── Start ────────────────────────────────────────────────────
try {
  await app.listen({ port: config.port, host: config.host });
  app.log.info(`🚀 Asset Manager API running on http://${config.host}:${config.port}`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
