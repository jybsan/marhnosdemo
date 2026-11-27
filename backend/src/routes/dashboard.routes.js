import prisma from '../config/prisma.js';
import { authenticate } from '../middleware/auth.js';

export default async function dashboardRoutes(fastify) {

  fastify.get('/stats', {
    preHandler: [authenticate],
  }, async (request) => {
    const companyId = request.companyId;

    const [
      totalAssets,
      assetsByStatus,
      assetsByType,
      assetsByLocation,
      totalEmployees,
      activeAssignments,
      recentMovements,
      warrantyExpiring,
    ] = await Promise.all([
      // Total de activos
      prisma.asset.count({ where: { companyId } }),

      // Activos por estado
      prisma.asset.groupBy({
        by: ['status'],
        where: { companyId },
        _count: true,
      }),

      // Activos por tipo
      prisma.asset.groupBy({
        by: ['assetTypeId'],
        where: { companyId },
        _count: true,
      }),

      // Activos por ubicación
      prisma.asset.groupBy({
        by: ['locationId'],
        where: { companyId, locationId: { not: null } },
        _count: true,
      }),

      // Total empleados activos
      prisma.employee.count({ where: { companyId, isActive: true } }),

      // Asignaciones activas
      prisma.assignment.count({
        where: { companyId, returnedAt: null },
      }),

      // Últimos 10 movimientos
      prisma.auditLog.findMany({
        where: {
          companyId,
          action: { in: ['ASSIGN', 'UNASSIGN', 'CREATE', 'STATUS_CHANGE'] },
        },
        include: {
          user: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),

      // Garantías que vencen en los próximos 90 días
      prisma.asset.findMany({
        where: {
          companyId,
          warrantyEnd: {
            gte: new Date(),
            lte: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
          },
        },
        select: {
          id: true,
          internalCode: true,
          brand: true,
          model: true,
          warrantyEnd: true,
          warrantyProvider: true,
        },
        orderBy: { warrantyEnd: 'asc' },
      }),
    ]);

    // Enriquecer tipos y ubicaciones con nombres
    const types = await prisma.assetType.findMany({
      where: { companyId },
      select: { id: true, name: true, icon: true },
    });
    const locations = await prisma.location.findMany({
      where: { companyId },
      select: { id: true, name: true },
    });

    const typesMap = Object.fromEntries(types.map((t) => [t.id, t]));
    const locationsMap = Object.fromEntries(locations.map((l) => [l.id, l]));

    return {
      summary: {
        totalAssets,
        totalEmployees,
        activeAssignments,
        availableAssets: assetsByStatus.find((s) => s.status === 'AVAILABLE')?._count || 0,
        warrantyExpiringCount: warrantyExpiring.length,
      },
      assetsByStatus: assetsByStatus.map((s) => ({
        status: s.status,
        count: s._count,
      })),
      assetsByType: assetsByType.map((t) => ({
        type: typesMap[t.assetTypeId]?.name || 'Sin tipo',
        icon: typesMap[t.assetTypeId]?.icon,
        count: t._count,
      })),
      assetsByLocation: assetsByLocation.map((l) => ({
        location: locationsMap[l.locationId]?.name || 'Sin ubicación',
        count: l._count,
      })),
      recentMovements,
      warrantyExpiring,
    };
  });
}
