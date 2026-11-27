import prisma from '../config/prisma.js';

/**
 * Registra una acción en el audit log.
 *
 * @param {Object} params
 * @param {string} params.companyId
 * @param {string} [params.userId]
 * @param {string} params.action - CREATE, UPDATE, DELETE, ASSIGN, UNASSIGN, STATUS_CHANGE, etc.
 * @param {string} params.entityType - "asset", "employee", "assignment", etc.
 * @param {string} [params.entityId]
 * @param {string} [params.description]
 * @param {Object} [params.oldValues]
 * @param {Object} [params.newValues]
 * @param {Object} [params.request] - Fastify request (para IP y user-agent)
 */
export async function logAudit({
  companyId,
  userId,
  action,
  entityType,
  entityId,
  description,
  oldValues,
  newValues,
  request,
}) {
  try {
    await prisma.auditLog.create({
      data: {
        companyId,
        userId,
        action,
        entityType,
        entityId,
        description,
        oldValues: oldValues ?? undefined,
        newValues: newValues ?? undefined,
        ipAddress: request?.ip,
        userAgent: request?.headers?.['user-agent'],
      },
    });
  } catch (err) {
    // Audit log failure should not break the main operation
    console.error('Failed to write audit log:', err);
  }
}
