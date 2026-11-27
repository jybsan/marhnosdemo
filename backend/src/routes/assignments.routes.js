import prisma from '../config/prisma.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { logAudit } from '../utils/audit.js';

/**
 * Rutas de Asignación / Devolución de Activos
 */
export default async function assignmentsRoutes(fastify) {

  // ── LISTAR ASIGNACIONES ────────────────────────────────────
  fastify.get('/', {
    preHandler: [authenticate],
  }, async (request) => {
    const { status, search } = request.query;

    const where = { companyId: request.companyId };

    if (status === 'active') {
      where.returnedAt = null;
    } else if (status === 'returned') {
      where.returnedAt = { not: null };
    }

    if (search) {
      where.OR = [
        { asset: { internalCode: { contains: search } } },
        { asset: { brand: { contains: search } } },
        { asset: { model: { contains: search } } },
        { asset: { serialNumber: { contains: search } } },
        { employee: { firstName: { contains: search } } },
        { employee: { lastName: { contains: search } } },
        { employee: { employeeCode: { contains: search } } },
      ];
    }

    const assignments = await prisma.assignment.findMany({
      where,
      include: {
        asset: {
          select: {
            id: true, internalCode: true, brand: true, model: true, serialNumber: true,
            assetType: { select: { name: true, icon: true } },
          },
        },
        employee: {
          select: { id: true, firstName: true, lastName: true, employeeCode: true, position: true },
        },
      },
      orderBy: { assignedAt: 'desc' },
      take: 50,
    });

    return assignments;
  });

  // ── ASIGNAR ACTIVO A COLABORADOR ───────────────────────────
  fastify.post('/assign', {
    preHandler: [authenticate, authorize('ADMIN', 'OPERATOR')],
  }, async (request, reply) => {
    const { assetId, employeeId, notes, conditionOnAssign } = request.body;

    // Verificar que el activo existe y está disponible
    const asset = await prisma.asset.findFirst({
      where: { id: assetId, companyId: request.companyId },
    });

    if (!asset) {
      return reply.status(404).send({ error: 'Activo no encontrado' });
    }

    if (asset.status !== 'AVAILABLE') {
      return reply.status(400).send({
        error: `El activo no está disponible. Estado actual: ${asset.status}`,
      });
    }

    // Verificar que el empleado existe y está activo
    const employee = await prisma.employee.findFirst({
      where: { id: employeeId, companyId: request.companyId, isActive: true },
    });

    if (!employee) {
      return reply.status(404).send({ error: 'Colaborador no encontrado o inactivo' });
    }

    // Crear asignación y actualizar estado del activo en transacción
    const [assignment] = await prisma.$transaction([
      prisma.assignment.create({
        data: {
          companyId: request.companyId,
          assetId,
          employeeId,
          assignedBy: request.currentUser.id,
          assignNotes: notes,
          conditionOnAssign: conditionOnAssign || asset.condition,
        },
        include: {
          asset: { select: { internalCode: true, brand: true, model: true } },
          employee: { select: { firstName: true, lastName: true } },
        },
      }),
      prisma.asset.update({
        where: { id: assetId },
        data: { status: 'ASSIGNED' },
      }),
    ]);

    await logAudit({
      companyId: request.companyId,
      userId: request.currentUser.id,
      action: 'ASSIGN',
      entityType: 'assignment',
      entityId: assignment.id,
      description: `Activo ${asset.internalCode} asignado a ${employee.firstName} ${employee.lastName}`,
      newValues: { assetId, employeeId },
      request,
    });

    return assignment;
  });

  // ── DEVOLVER ACTIVO ────────────────────────────────────────
  fastify.post('/return', {
    preHandler: [authenticate, authorize('ADMIN', 'OPERATOR')],
  }, async (request, reply) => {
    const { assignmentId, notes, conditionOnReturn } = request.body;

    const assignment = await prisma.assignment.findFirst({
      where: { id: assignmentId, companyId: request.companyId, returnedAt: null },
      include: {
        asset: true,
        employee: { select: { firstName: true, lastName: true } },
      },
    });

    if (!assignment) {
      return reply.status(404).send({ error: 'Asignación activa no encontrada' });
    }

    const [updatedAssignment] = await prisma.$transaction([
      prisma.assignment.update({
        where: { id: assignmentId },
        data: {
          returnedAt: new Date(),
          returnedBy: request.currentUser.id,
          returnNotes: notes,
          conditionOnReturn: conditionOnReturn || assignment.asset.condition,
        },
      }),
      prisma.asset.update({
        where: { id: assignment.assetId },
        data: {
          status: 'AVAILABLE',
          condition: conditionOnReturn || assignment.asset.condition,
        },
      }),
    ]);

    await logAudit({
      companyId: request.companyId,
      userId: request.currentUser.id,
      action: 'UNASSIGN',
      entityType: 'assignment',
      entityId: assignmentId,
      description: `Activo ${assignment.asset.internalCode} devuelto por ${assignment.employee.firstName} ${assignment.employee.lastName}`,
      request,
    });

    return { message: 'Activo devuelto exitosamente', assignment: updatedAssignment };
  });

  // ── ACTIVOS ASIGNADOS A UN COLABORADOR ─────────────────────
  fastify.get('/employee/:employeeId', {
    preHandler: [authenticate],
  }, async (request) => {
    const assignments = await prisma.assignment.findMany({
      where: {
        companyId: request.companyId,
        employeeId: request.params.employeeId,
        returnedAt: null, // Solo asignaciones activas
      },
      include: {
        asset: {
          include: {
            assetType: { select: { name: true, icon: true } },
            location: { select: { name: true } },
          },
        },
      },
      orderBy: { assignedAt: 'desc' },
    });

    return assignments;
  });

  // ── HISTORIAL DE UN ACTIVO ─────────────────────────────────
  fastify.get('/asset/:assetId/history', {
    preHandler: [authenticate],
  }, async (request) => {
    const assignments = await prisma.assignment.findMany({
      where: {
        companyId: request.companyId,
        assetId: request.params.assetId,
      },
      include: {
        employee: { select: { id: true, firstName: true, lastName: true, position: true } },
      },
      orderBy: { assignedAt: 'desc' },
    });

    return assignments;
  });
}
