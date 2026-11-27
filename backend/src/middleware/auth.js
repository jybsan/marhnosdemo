import prisma from '../config/prisma.js';

/**
 * Fastify middleware: verifica JWT y carga el usuario del sistema.
 */
export async function authenticate(request, reply) {
  try {
    await request.jwtVerify();
  } catch (err) {
    return reply.status(401).send({ error: 'Token inválido o expirado' });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: request.user.id },
      include: { company: true },
    });

    if (!user || !user.isActive) {
      return reply.status(403).send({ error: 'Usuario no registrado o inactivo en el sistema' });
    }

    request.currentUser = user;
    request.companyId = user.companyId;
  } catch (err) {
    request.log.error(err, 'Error en autenticación');
    return reply.status(500).send({ error: 'Error interno de autenticación' });
  }
}

/**
 * Guard de roles. Uso: { preHandler: [authenticate, authorize('ADMIN', 'OPERATOR')] }
 */
export function authorize(...roles) {
  return async (request, reply) => {
    if (!request.currentUser) {
      return reply.status(401).send({ error: 'No autenticado' });
    }
    if (!roles.includes(request.currentUser.role)) {
      return reply.status(403).send({
        error: `Acceso denegado. Se requiere rol: ${roles.join(' o ')}`,
      });
    }
  };
}
