import prisma from '../config/prisma.js';
import { authenticate } from '../middleware/auth.js';

/**
 * Rutas de catálogos: tipos de activo, ubicaciones, departamentos
 */
export default async function catalogsRoutes(fastify) {

  // ── ASSET TYPES ───────────────────────────────────────────
  fastify.get('/asset-types', {
    preHandler: [authenticate],
  }, async (request) => {
    const types = await prisma.assetType.findMany({
      where: { companyId: request.companyId, isActive: true },
      orderBy: { name: 'asc' },
    });
    return types;
  });

  // ── LOCATIONS ─────────────────────────────────────────────
  fastify.get('/locations', {
    preHandler: [authenticate],
  }, async (request) => {
    const locations = await prisma.location.findMany({
      where: { companyId: request.companyId, isActive: true },
      orderBy: { name: 'asc' },
    });
    return locations;
  });

  // ── DEPARTMENTS ───────────────────────────────────────────
  fastify.get('/departments', {
    preHandler: [authenticate],
  }, async (request) => {
    const departments = await prisma.department.findMany({
      where: { companyId: request.companyId, isActive: true },
      orderBy: { name: 'asc' },
    });
    return departments;
  });
}
