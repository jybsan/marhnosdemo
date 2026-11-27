import prisma from '../config/prisma.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { logAudit } from '../utils/audit.js';

/**
 * Rutas para Hojas de Responsabilidad (PDF generation)
 */
export default async function responsibilityRoutes(fastify) {

  // ── GENERAR HOJA DE RESPONSABILIDAD ───────────────────────
  fastify.post('/generate/:employeeId', {
    preHandler: [authenticate, authorize('ADMIN', 'OPERATOR')],
  }, async (request, reply) => {
    const { employeeId } = request.params;

    // Obtener colaborador con activos asignados
    const employee = await prisma.employee.findFirst({
      where: { id: employeeId, companyId: request.companyId },
      include: {
        department: true,
        assignments: {
          where: { returnedAt: null },
          include: {
            asset: {
              include: { assetType: { select: { name: true } } },
            },
          },
        },
      },
    });

    if (!employee) {
      return reply.status(404).send({ error: 'Colaborador no encontrado' });
    }

    if (employee.assignments.length === 0) {
      return reply.status(400).send({ error: 'El colaborador no tiene activos asignados' });
    }

    // Obtener datos de la empresa
    const company = await prisma.company.findUnique({
      where: { id: request.companyId },
    });

    // Generar número de hoja
    const count = await prisma.responsibilitySheet.count({
      where: { companyId: request.companyId },
    });
    const sheetNumber = `HR-${String(count + 1).padStart(5, '0')}`;

    // Snapshot de activos actuales
    const assetsSnapshot = employee.assignments.map((a) => ({
      internalCode: a.asset.internalCode,
      type: a.asset.assetType?.name,
      brand: a.asset.brand,
      model: a.asset.model,
      serialNumber: a.asset.serialNumber,
      condition: a.conditionOnAssign || a.asset.condition,
      assignedAt: a.assignedAt,
    }));

    // Crear registro de hoja de responsabilidad
    const sheet = await prisma.responsibilitySheet.create({
      data: {
        companyId: request.companyId,
        employeeId,
        sheetNumber,
        generatedBy: request.currentUser.id,
        assetsSnapshot: JSON.stringify(assetsSnapshot),
        clauseText: company.responsibilityClause,
      },
    });

    await logAudit({
      companyId: request.companyId,
      userId: request.currentUser.id,
      action: 'CREATE',
      entityType: 'responsibility_sheet',
      entityId: sheet.id,
      description: `Hoja de responsabilidad ${sheetNumber} generada para ${employee.firstName} ${employee.lastName}`,
      request,
    });

    // Devolver datos para generar PDF en el frontend
    return {
      sheet: {
        id: sheet.id,
        sheetNumber: sheet.sheetNumber,
        generatedAt: sheet.generatedAt,
      },
      company: {
        name: company.name,
        tradeName: company.tradeName,
        address: company.address,
        phone: company.phone,
        email: company.email,
      },
      employee: {
        firstName: employee.firstName,
        lastName: employee.lastName,
        employeeCode: employee.employeeCode,
        position: employee.position,
        department: employee.department?.name,
        dpiNumber: employee.dpiNumber,
        email: employee.email,
      },
      assets: assetsSnapshot,
      clauseText: company.responsibilityClause,
    };
  });

  // ── LISTAR HOJAS DE UN COLABORADOR ────────────────────────
  fastify.get('/employee/:employeeId', {
    preHandler: [authenticate],
  }, async (request) => {
    const sheets = await prisma.responsibilitySheet.findMany({
      where: {
        employeeId: request.params.employeeId,
        companyId: request.companyId,
      },
      orderBy: { generatedAt: 'desc' },
    });
    return sheets;
  });
}
