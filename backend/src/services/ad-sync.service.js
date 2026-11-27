import ldap from 'ldapjs';
import prisma from '../config/prisma.js';
import { logAudit } from '../utils/audit.js';

/**
 * Servicio de sincronización con Active Directory / LDAP.
 * Importa usuarios y computadoras desde AD hacia el sistema.
 */

/**
 * Crea una conexión LDAP autenticada.
 */
function createLdapClient(adConfig) {
  const url = adConfig.adUseSsl
    ? `ldaps://${adConfig.adHost}:${adConfig.adPort || 636}`
    : `ldap://${adConfig.adHost}:${adConfig.adPort || 389}`;

  return new Promise((resolve, reject) => {
    const client = ldap.createClient({
      url,
      tlsOptions: { rejectUnauthorized: false }, // For self-signed certs
    });

    client.bind(adConfig.adBindUser, adConfig.adBindPass, (err) => {
      if (err) {
        client.destroy();
        reject(new Error(`LDAP bind failed: ${err.message}`));
      } else {
        resolve(client);
      }
    });
  });
}

/**
 * Ejecuta una búsqueda LDAP y devuelve todas las entradas.
 */
function ldapSearch(client, baseDn, options) {
  return new Promise((resolve, reject) => {
    const entries = [];

    client.search(baseDn, options, (err, res) => {
      if (err) return reject(err);

      res.on('searchEntry', (entry) => {
        entries.push(entry.pojo);
      });
      res.on('error', (err) => reject(err));
      res.on('end', () => resolve(entries));
    });
  });
}

/**
 * Sincroniza usuarios desde AD → tabla employees.
 * Crea nuevos, actualiza existentes, desactiva los que ya no están en AD.
 */
export async function syncEmployeesFromAD(companyId) {
  const company = await prisma.company.findUnique({ where: { id: companyId } });

  if (!company?.adEnabled || !company.adHost) {
    throw new Error('Active Directory no está configurado para esta empresa');
  }

  const client = await createLdapClient(company);

  try {
    // Buscar usuarios activos en AD
    const entries = await ldapSearch(client, company.adBaseDn, {
      scope: 'sub',
      filter: '(&(objectClass=user)(objectCategory=person)(!(userAccountControl:1.2.840.113556.1.4.803:=2)))',
      attributes: [
        'sAMAccountName', 'objectGUID', 'distinguishedName',
        'givenName', 'sn', 'displayName', 'mail',
        'title', 'department', 'telephoneNumber',
      ],
    });

    let created = 0;
    let updated = 0;
    let skipped = 0;

    for (const entry of entries) {
      const attrs = Object.fromEntries(
        entry.attributes.map((a) => [a.type, a.values?.[0] ?? null])
      );

      const objectGuid = attrs.objectGUID;
      if (!objectGuid) { skipped++; continue; }

      const employeeData = {
        firstName: attrs.givenName || attrs.displayName || attrs.sAMAccountName,
        lastName: attrs.sn || '',
        email: attrs.mail || null,
        position: attrs.title || null,
        phone: attrs.telephoneNumber || null,
        adUsername: attrs.sAMAccountName,
        adObjectGuid: objectGuid,
        adDn: attrs.distinguishedName,
        isActive: true,
      };

      // Buscar departamento si existe
      if (attrs.department) {
        const dept = await prisma.department.findFirst({
          where: { companyId, name: attrs.department },
        });
        if (dept) {
          employeeData.departmentId = dept.id;
        }
      }

      // Upsert por objectGUID
      const existing = await prisma.employee.findFirst({
        where: { companyId, adObjectGuid: objectGuid },
      });

      if (existing) {
        await prisma.employee.update({
          where: { id: existing.id },
          data: employeeData,
        });
        updated++;
      } else {
        await prisma.employee.create({
          data: {
            ...employeeData,
            companyId,
            employeeCode: `AD-${attrs.sAMAccountName}`,
          },
        });
        created++;
      }
    }

    // Actualizar timestamp de última sincronización
    await prisma.company.update({
      where: { id: companyId },
      data: { adLastSync: new Date() },
    });

    await logAudit({
      companyId,
      action: 'AD_SYNC',
      entityType: 'employee',
      description: `AD sync completed: ${created} created, ${updated} updated, ${skipped} skipped`,
      newValues: { created, updated, skipped, totalEntries: entries.length },
    });

    return { created, updated, skipped, total: entries.length };

  } finally {
    client.unbind();
  }
}

/**
 * Sincroniza computadoras desde AD → tabla assets.
 */
export async function syncComputersFromAD(companyId) {
  const company = await prisma.company.findUnique({ where: { id: companyId } });

  if (!company?.adEnabled || !company.adHost) {
    throw new Error('Active Directory no está configurado para esta empresa');
  }

  const client = await createLdapClient(company);

  try {
    const entries = await ldapSearch(client, company.adBaseDn, {
      scope: 'sub',
      filter: '(objectClass=computer)',
      attributes: [
        'cn', 'objectGUID', 'distinguishedName',
        'operatingSystem', 'operatingSystemVersion',
        'dNSHostName', 'description',
      ],
    });

    // Buscar o crear el tipo "Desktop" para computadoras de AD
    let computerType = await prisma.assetType.findFirst({
      where: { companyId, name: 'Desktop' },
    });
    if (!computerType) {
      computerType = await prisma.assetType.create({
        data: {
          companyId,
          name: 'Desktop',
          icon: 'Monitor',
          trackProcessor: true,
          trackRam: true,
          trackStorage: true,
        },
      });
    }

    let created = 0;
    let updated = 0;

    for (const entry of entries) {
      const attrs = Object.fromEntries(
        entry.attributes.map((a) => [a.type, a.values?.[0] ?? null])
      );

      const objectGuid = attrs.objectGUID;
      if (!objectGuid) continue;

      const assetData = {
        adComputerName: attrs.cn,
        adObjectGuid: objectGuid,
        os: attrs.operatingSystem
          ? `${attrs.operatingSystem} ${attrs.operatingSystemVersion || ''}`.trim()
          : null,
        name: attrs.dNSHostName || attrs.cn,
        notes: attrs.description || null,
      };

      const existing = await prisma.asset.findFirst({
        where: { companyId, adObjectGuid: objectGuid },
      });

      if (existing) {
        await prisma.asset.update({
          where: { id: existing.id },
          data: assetData,
        });
        updated++;
      } else {
        await prisma.asset.create({
          data: {
            ...assetData,
            companyId,
            assetTypeId: computerType.id,
            internalCode: `AD-${attrs.cn}`,
            brand: 'Importado desde AD',
          },
        });
        created++;
      }
    }

    await logAudit({
      companyId,
      action: 'AD_SYNC',
      entityType: 'asset',
      description: `AD computer sync: ${created} created, ${updated} updated`,
      newValues: { created, updated, total: entries.length },
    });

    return { created, updated, total: entries.length };

  } finally {
    client.unbind();
  }
}
