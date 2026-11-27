import prisma from '../config/prisma.js';
import { authenticate } from '../middleware/auth.js';

export default async function auditRoutes(fastify) {

  // GET / — lista paginada de logs con filtros
  fastify.get('/', {
    preHandler: [authenticate],
  }, async (request) => {
    const companyId = request.companyId;
    const {
      page = 1,
      limit = 30,
      action,
      entityType,
      search,
      dateFrom,
      dateTo,
      userId,
    } = request.query;

    const skip = (parseInt(page) - 1) * parseInt(limit);
    const take = parseInt(limit);

    const where = { companyId };

    if (action) {
      where.action = action;
    }

    if (entityType) {
      where.entityType = entityType;
    }

    if (userId) {
      where.userId = userId;
    }

    if (dateFrom || dateTo) {
      where.createdAt = {};
      if (dateFrom) where.createdAt.gte = new Date(dateFrom);
      if (dateTo) {
        const to = new Date(dateTo);
        to.setHours(23, 59, 59, 999);
        where.createdAt.lte = to;
      }
    }

    if (search) {
      where.OR = [
        { description: { contains: search } },
        { entityId: { contains: search } },
      ];
    }

    const [data, total] = await Promise.all([
      prisma.auditLog.findMany({
        where,
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      prisma.auditLog.count({ where }),
    ]);

    return {
      data,
      pagination: {
        page: parseInt(page),
        limit: take,
        total,
        totalPages: Math.ceil(total / take),
        hasPrev: parseInt(page) > 1,
        hasNext: parseInt(page) * take < total,
      },
    };
  });

  // GET /filters — valores únicos para los dropdowns de filtros
  fastify.get('/filters', {
    preHandler: [authenticate],
  }, async (request) => {
    const companyId = request.companyId;

    const [actions, entityTypes, users] = await Promise.all([
      prisma.auditLog.findMany({
        where: { companyId },
        distinct: ['action'],
        select: { action: true },
      }),
      prisma.auditLog.findMany({
        where: { companyId },
        distinct: ['entityType'],
        select: { entityType: true },
      }),
      prisma.user.findMany({
        where: { companyId, isActive: true },
        select: { id: true, name: true },
        orderBy: { name: 'asc' },
      }),
    ]);

    return {
      actions: actions.map((a) => a.action).sort(),
      entityTypes: entityTypes.map((e) => e.entityType).sort(),
      users,
    };
  });

  // GET /export — CSV de logs con los mismos filtros
  fastify.get('/export', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    const companyId = request.companyId;
    const { action, entityType, search, dateFrom, dateTo, userId } = request.query;

    const where = { companyId };
    if (action) where.action = action;
    if (entityType) where.entityType = entityType;
    if (userId) where.userId = userId;
    if (dateFrom || dateTo) {
      where.createdAt = {};
      if (dateFrom) where.createdAt.gte = new Date(dateFrom);
      if (dateTo) {
        const to = new Date(dateTo);
        to.setHours(23, 59, 59, 999);
        where.createdAt.lte = to;
      }
    }
    if (search) {
      where.OR = [
        { description: { contains: search } },
        { entityId: { contains: search } },
      ];
    }

    const logs = await prisma.auditLog.findMany({
      where,
      include: {
        user: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 5000,
    });

    // Build CSV
    const header = 'Fecha,Hora,Accion,Tipo Entidad,ID Entidad,Descripcion,Usuario,Email,IP\n';
    const rows = logs.map((l) => {
      const d = new Date(l.createdAt);
      const fecha = d.toLocaleDateString('es-GT');
      const hora = d.toLocaleTimeString('es-GT', { hour: '2-digit', minute: '2-digit' });
      const esc = (s) => `"${(s || '').replace(/"/g, '""')}"`;
      return [
        fecha, hora, l.action, l.entityType, l.entityId || '',
        esc(l.description), l.user?.name || '', l.user?.email || '', l.ipAddress || '',
      ].join(',');
    }).join('\n');

    const csv = '﻿' + header + rows; // BOM for Excel

    reply
      .header('Content-Type', 'text/csv; charset=utf-8')
      .header('Content-Disposition', `attachment; filename=bitacora_${new Date().toISOString().slice(0,10)}.csv`)
      .send(csv);
  });
}
