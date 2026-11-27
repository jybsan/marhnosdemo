import prisma from '../config/prisma.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { logAudit } from '../utils/audit.js';
import { parsePagination, paginatedResponse } from '../utils/pagination.js';

/**
 * Rutas CRUD de Activos
 */
export default async function assetsRoutes(fastify) {
  // ── LIST / SEARCH ──────────────────────────────────────────
  fastify.get('/', {
    preHandler: [authenticate],
  }, async (request) => {
    const { page, limit, skip } = parsePagination(request.query);
    const { search, status, typeId, locationId, sort = 'createdAt', order = 'desc' } = request.query;

    const where = { companyId: request.companyId };

    if (search) {
      where.OR = [
        { internalCode: { contains: search, mode: 'insensitive' } },
        { serialNumber: { contains: search, mode: 'insensitive' } },
        { brand: { contains: search, mode: 'insensitive' } },
        { model: { contains: search, mode: 'insensitive' } },
        { name: { contains: search, mode: 'insensitive' } },
        { barcode: { contains: search, mode: 'insensitive' } },
        { adComputerName: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (status) where.status = status;
    if (typeId) where.assetTypeId = typeId;
    if (locationId) where.locationId = locationId;

    const [data, total] = await Promise.all([
      prisma.asset.findMany({
        where,
        include: {
          assetType: { select: { id: true, name: true, icon: true } },
          location: { select: { id: true, name: true } },
          assignments: {
            where: { returnedAt: null },
            include: { employee: { select: { id: true, firstName: true, lastName: true, position: true } } },
            take: 1,
          },
        },
        skip,
        take: limit,
        orderBy: { [sort]: order },
      }),
      prisma.asset.count({ where }),
    ]);

    return paginatedResponse(data, total, { page, limit });
  });

  // ── GET BY ID ──────────────────────────────────────────────
  fastify.get('/:id', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    const asset = await prisma.asset.findFirst({
      where: { id: request.params.id, companyId: request.companyId },
      include: {
        assetType: true,
        location: true,
        assignments: {
          include: {
            employee: { select: { id: true, firstName: true, lastName: true, position: true, departmentId: true } },
          },
          orderBy: { assignedAt: 'desc' },
        },
        maintenanceRecords: {
          orderBy: { createdAt: 'desc' },
          take: 10,
        },
        customFieldValues: {
          include: { field: true },
        },
      },
    });

    if (!asset) {
      return reply.status(404).send({ error: 'Activo no encontrado' });
    }

    return asset;
  });

  // ── CREATE ─────────────────────────────────────────────────
  fastify.post('/', {
    preHandler: [authenticate, authorize('ADMIN', 'OPERATOR')],
  }, async (request) => {
    const data = request.body;

    const asset = await prisma.asset.create({
      data: {
        ...data,
        companyId: request.companyId,
      },
      include: { assetType: true, location: true },
    });

    await logAudit({
      companyId: request.companyId,
      userId: request.currentUser.id,
      action: 'CREATE',
      entityType: 'asset',
      entityId: asset.id,
      description: `Activo creado: ${asset.internalCode} - ${asset.brand} ${asset.model}`,
      newValues: data,
      request,
    });

    return asset;
  });

  // ── UPDATE ─────────────────────────────────────────────────
  fastify.put('/:id', {
    preHandler: [authenticate, authorize('ADMIN', 'OPERATOR')],
  }, async (request, reply) => {
    const existing = await prisma.asset.findFirst({
      where: { id: request.params.id, companyId: request.companyId },
    });

    if (!existing) {
      return reply.status(404).send({ error: 'Activo no encontrado' });
    }

    const data = request.body;
    const asset = await prisma.asset.update({
      where: { id: request.params.id },
      data,
      include: { assetType: true, location: true },
    });

    await logAudit({
      companyId: request.companyId,
      userId: request.currentUser.id,
      action: 'UPDATE',
      entityType: 'asset',
      entityId: asset.id,
      description: `Activo actualizado: ${asset.internalCode}`,
      oldValues: existing,
      newValues: data,
      request,
    });

    return asset;
  });

  // ── DELETE (soft: cambiar estado a RETIRED) ────────────────
  fastify.delete('/:id', {
    preHandler: [authenticate, authorize('ADMIN')],
  }, async (request, reply) => {
    const existing = await prisma.asset.findFirst({
      where: { id: request.params.id, companyId: request.companyId },
    });

    if (!existing) {
      return reply.status(404).send({ error: 'Activo no encontrado' });
    }

    // Verificar que no esté asignado
    const activeAssignment = await prisma.assignment.findFirst({
      where: { assetId: existing.id, returnedAt: null },
    });

    if (activeAssignment) {
      return reply.status(400).send({
        error: 'No se puede dar de baja un activo asignado. Primero debe devolverse.',
      });
    }

    const asset = await prisma.asset.update({
      where: { id: request.params.id },
      data: { status: 'RETIRED' },
    });

    await logAudit({
      companyId: request.companyId,
      userId: request.currentUser.id,
      action: 'STATUS_CHANGE',
      entityType: 'asset',
      entityId: asset.id,
      description: `Activo dado de baja: ${asset.internalCode}`,
      oldValues: { status: existing.status },
      newValues: { status: 'RETIRED' },
      request,
    });

    return { message: 'Activo dado de baja exitosamente', asset };
  });
}
