import bcrypt from 'bcryptjs';
import prisma from '../config/prisma.js';
import { authenticate } from '../middleware/auth.js';
import { logAudit } from '../utils/audit.js';

export default async function authRoutes(fastify) {

  // ── LOGIN ──────────────────────────────────────────────────
  fastify.post('/login', async (request, reply) => {
    const { email, password } = request.body;

    if (!email || !password) {
      return reply.status(400).send({ error: 'Email y contraseña son requeridos' });
    }

    const user = await prisma.user.findFirst({
      where: { email: email.toLowerCase() },
      include: { company: true },
    });

    if (!user) {
      return reply.status(401).send({ error: 'Credenciales inválidas' });
    }

    if (!user.isActive) {
      return reply.status(403).send({ error: 'Usuario desactivado' });
    }

    const validPassword = await bcrypt.compare(password, user.passwordHash);
    if (!validPassword) {
      return reply.status(401).send({ error: 'Credenciales inválidas' });
    }

    // Actualizar último login
    await prisma.user.update({
      where: { id: user.id },
      data: { lastLogin: new Date() },
    });

    // Generar JWT
    const token = fastify.jwt.sign(
      { id: user.id, email: user.email, role: user.role, companyId: user.companyId },
      { expiresIn: '24h' }
    );

    await logAudit({
      companyId: user.companyId,
      userId: user.id,
      action: 'LOGIN',
      entityType: 'user',
      entityId: user.id,
      description: `Login exitoso: ${user.email}`,
      request,
    });

    return {
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        company: {
          id: user.company.id,
          name: user.company.name,
          tradeName: user.company.tradeName,
        },
      },
    };
  });

  // ── ME (perfil del usuario actual) ─────────────────────────
  fastify.get('/me', {
    preHandler: [authenticate],
  }, async (request) => {
    const user = request.currentUser;
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      company: {
        id: user.company.id,
        name: user.company.name,
        tradeName: user.company.tradeName,
      },
    };
  });

  // ── CAMBIAR CONTRASEÑA ─────────────────────────────────────
  fastify.post('/change-password', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    const { currentPassword, newPassword } = request.body;

    if (!currentPassword || !newPassword) {
      return reply.status(400).send({ error: 'Contraseña actual y nueva son requeridas' });
    }

    if (newPassword.length < 6) {
      return reply.status(400).send({ error: 'La nueva contraseña debe tener al menos 6 caracteres' });
    }

    const user = await prisma.user.findUnique({
      where: { id: request.currentUser.id },
    });

    const validPassword = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!validPassword) {
      return reply.status(400).send({ error: 'Contraseña actual incorrecta' });
    }

    const hash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: hash },
    });

    return { message: 'Contraseña actualizada exitosamente' };
  });
}
