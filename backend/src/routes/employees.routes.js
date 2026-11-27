import prisma from '../config/prisma.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { logAudit } from '../utils/audit.js';
import { parsePagination, paginatedResponse } from '../utils/pagination.js';

export default async function employeesRoutes(fastify) {

  // ── LIST / SEARCH ──────────────────────────────────────────
  fastify.get('/', {
    preHandler: [authenticate],
  }, async (request) => {
    const { page, limit, skip } = parsePagination(request.query);
    const { search, departmentId, active } = request.query;

    const where = { companyId: request.companyId };

    if (search) {
      where.OR = [
        { firstName: { contains: search, mode: 'insensitive' } },
        { lastName: { contains: search, mode: 'insensitive' } },
        { employeeCode: { contains: search, mode: 'insensitive' } },
        { email: { contains: search, mode: 'insensitive' } },
        { adUsername: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (departmentId) where.departmentId = departmentId;
    if (active !== undefined) where.isActive = active === 'true';

    const [data, total] = await Promise.all([
      prisma.employee.findMany({
        where,
        include: {
          department: { select: { id: true, name: true } },
          _count: { select: { assignments: { where: { returnedAt: null } } } },
        },
        skip,
        take: limit,
        orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
      }),
      prisma.employee.count({ where }),
    ]);

    return paginatedResponse(data, total, { page, limit });
  });

  // ── GET BY ID (con activos asignados) ──────────────────────
  fastify.get('/:id', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    const employee = await prisma.employee.findFirst({
      where: { id: request.params.id, companyId: request.companyId },
      include: {
        department: true,
        assignments: {
          where: { returnedAt: null },
          include: {
            asset: {
              include: {
                assetType: { select: { name: true, icon: true } },
              },
            },
          },
        },
        responsibilitySheets: {
          orderBy: { generatedAt: 'desc' },
          take: 5,
        },
      },
    });

    if (!employee) {
      return reply.status(404).send({ error: 'Colaborador no encontrado' });
    }

    return employee;
  });

  // ── CREATE ─────────────────────────────────────────────────
  fastify.post('/', {
    preHandler: [authenticate, authorize('ADMIN', 'OPERATOR')],
  }, async (request) => {
    const data = request.body;

    const employee = await prisma.employee.create({
      data: {
        ...data,
        companyId: request.companyId,
      },
      include: { department: true },
    });

    await logAudit({
      companyId: request.companyId,
      userId: request.currentUser.id,
      action: 'CREATE',
      entityType: 'employee',
      entityId: employee.id,
      description: `Colaborador creado: ${employee.firstName} ${employee.lastName}`,
      newValues: data,
      request,
    });

    return employee;
  });

  // ── UPDATE ─────────────────────────────────────────────────
  fastify.put('/:id', {
    preHandler: [authenticate, authorize('ADMIN', 'OPERATOR')],
  }, async (request, reply) => {
    const existing = await prisma.employee.findFirst({
      where: { id: request.params.id, companyId: request.companyId },
    });

    if (!existing) {
      return reply.status(404).send({ error: 'Colaborador no encontrado' });
    }

    const data = request.body;
    const employee = await prisma.employee.update({
      where: { id: request.params.id },
      data,
      include: { department: true },
    });

    await logAudit({
      companyId: request.companyId,
      userId: request.currentUser.id,
      action: 'UPDATE',
      entityType: 'employee',
      entityId: employee.id,
      description: `Colaborador actualizado: ${employee.firstName} ${employee.lastName}`,
      oldValues: existing,
      newValues: data,
      request,
    });

    return employee;
  });

  // ── DEACTIVATE (dar de baja y forzar devolución) ───────────
  fastify.post('/:id/deactivate', {
    preHandler: [authenticate, authorize('ADMIN')],
  }, async (request, reply) => {
    const employee = await prisma.employee.findFirst({
      where: { id: request.params.id, companyId: request.companyId },
    });

    if (!employee) {
      return reply.status(404).send({ error: 'Colaborador no encontrado' });
    }

    // Devolver todos los activos asignados
    const activeAssignments = await prisma.assignment.findMany({
      where: { employeeId: employee.id, returnedAt: null },
    });

    await prisma.$transaction([
      // Marcar todas las asignaciones como devueltas
      ...activeAssignments.map((a) =>
        prisma.assignment.update({
          where: { id: a.id },
          data: {
            returnedAt: new Date(),
            returnedBy: request.currentUser.id,
            returnNotes: 'Devolución automática por baja de colaborador',
          },
        })
      ),
      // Liberar los activos
      ...activeAssignments.map((a) =>
        prisma.asset.update({
          where: { id: a.assetId },
          data: { status: 'AVAILABLE' },
        })
      ),
      // Desactivar al colaborador
      prisma.employee.update({
        where: { id: employee.id },
        data: { isActive: false },
      }),
    ]);

    await logAudit({
      companyId: request.companyId,
      userId: request.currentUser.id,
      action: 'STATUS_CHANGE',
      entityType: 'employee',
      entityId: employee.id,
      description: `Colaborador dado de baja: ${employee.firstName} ${employee.lastName}. ${activeAssignments.length} activos devueltos automáticamente.`,
      request,
    });

    return {
      message: 'Colaborador dado de baja exitosamente',
      assetsReturned: activeAssignments.length,
    };
  });
}
