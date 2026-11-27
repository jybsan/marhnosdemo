import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // ── Empresa demo ───────────────────────────────────────────
  const company = await prisma.company.create({
    data: {
      name: 'Empresa Demo S.A.',
      tradeName: 'Demo Corp',
      taxId: '1234567-8',
      address: 'Ciudad de Guatemala, Guatemala',
      phone: '+502 2222-3333',
      email: 'it@demo.com.gt',
      responsibilityClause:
        'El colaborador se compromete a hacer uso adecuado de los activos asignados, ' +
        'mantenerlos en buen estado y reportar cualquier daño o pérdida de inmediato al ' +
        'departamento de TI. En caso de pérdida o daño por negligencia, el colaborador ' +
        'acepta la responsabilidad según las políticas internas de la empresa.',
    },
  });

  // ── Ubicaciones ────────────────────────────────────────────
  const [sedeCentral, agenciaZ10] = await Promise.all([
    prisma.location.create({
      data: { companyId: company.id, name: 'Sede Central', address: 'Zona 1, Ciudad de Guatemala', floor: 'Piso 5' },
    }),
    prisma.location.create({
      data: { companyId: company.id, name: 'Agencia Zona 10', address: 'Zona 10, Ciudad de Guatemala' },
    }),
  ]);

  // ── Departamentos ──────────────────────────────────────────
  const [deptTI, deptContabilidad, deptRRHH, deptOperaciones] = await Promise.all([
    prisma.department.create({ data: { companyId: company.id, name: 'Tecnología de Información', code: 'TI' } }),
    prisma.department.create({ data: { companyId: company.id, name: 'Contabilidad', code: 'CONT' } }),
    prisma.department.create({ data: { companyId: company.id, name: 'Recursos Humanos', code: 'RRHH' } }),
    prisma.department.create({ data: { companyId: company.id, name: 'Operaciones', code: 'OPS' } }),
  ]);

  // ── Tipos de activo ────────────────────────────────────────
  const [tDesktop, tLaptop, tImpresora, tMonitor] = await Promise.all([
    prisma.assetType.create({
      data: {
        companyId: company.id, name: 'Desktop', icon: 'Monitor',
        trackProcessor: true, trackRam: true, trackStorage: true,
      },
    }),
    prisma.assetType.create({
      data: {
        companyId: company.id, name: 'Laptop', icon: 'Laptop',
        trackProcessor: true, trackRam: true, trackStorage: true, trackScreen: true,
      },
    }),
    prisma.assetType.create({
      data: {
        companyId: company.id, name: 'Impresora', icon: 'Printer',
        trackPrintType: true,
      },
    }),
    prisma.assetType.create({
      data: { companyId: company.id, name: 'Monitor', icon: 'MonitorSpeaker', trackScreen: true },
    }),
  ]);

  // ── Colaboradores demo ─────────────────────────────────────
  const [emp1, emp2, emp3] = await Promise.all([
    prisma.employee.create({
      data: {
        companyId: company.id, departmentId: deptTI.id,
        employeeCode: 'EMP-001', firstName: 'Carlos', lastName: 'Méndez',
        email: 'carlos.mendez@demo.com.gt', position: 'Administrador de Sistemas',
      },
    }),
    prisma.employee.create({
      data: {
        companyId: company.id, departmentId: deptContabilidad.id,
        employeeCode: 'EMP-002', firstName: 'María', lastName: 'López',
        email: 'maria.lopez@demo.com.gt', position: 'Contadora General',
      },
    }),
    prisma.employee.create({
      data: {
        companyId: company.id, departmentId: deptRRHH.id,
        employeeCode: 'EMP-003', firstName: 'Ana', lastName: 'García',
        email: 'ana.garcia@demo.com.gt', position: 'Coordinadora de RRHH',
      },
    }),
  ]);

  // ── Activos demo ───────────────────────────────────────────
  const assets = await Promise.all([
    prisma.asset.create({
      data: {
        companyId: company.id, assetTypeId: tLaptop.id, locationId: sedeCentral.id,
        internalCode: 'LAP-001', serialNumber: 'SN-DELL-2024-001',
        brand: 'Dell', model: 'Latitude 5540', name: 'Laptop TI-01',
        processor: 'Intel Core i7-1365U', ramGb: 16, storageGb: 512, storageType: 'SSD',
        screenSize: '15.6"', os: 'Windows 11 Pro',
        purchaseDate: new Date('2024-03-15'), purchasePrice: 8500,
        warrantyStart: new Date('2024-03-15'), warrantyEnd: new Date('2027-03-15'),
        warrantyProvider: 'Dell Guatemala',
        status: 'AVAILABLE', condition: 'NEW',
      },
    }),
    prisma.asset.create({
      data: {
        companyId: company.id, assetTypeId: tDesktop.id, locationId: sedeCentral.id,
        internalCode: 'DES-001', serialNumber: 'SN-HP-2023-055',
        brand: 'HP', model: 'ProDesk 400 G7', name: 'Desktop Contabilidad-01',
        processor: 'Intel Core i5-10500', ramGb: 8, storageGb: 256, storageType: 'SSD',
        os: 'Windows 10 Pro',
        purchaseDate: new Date('2023-06-01'), purchasePrice: 5200,
        warrantyStart: new Date('2023-06-01'), warrantyEnd: new Date('2026-06-01'),
        status: 'AVAILABLE', condition: 'GOOD',
      },
    }),
    prisma.asset.create({
      data: {
        companyId: company.id, assetTypeId: tImpresora.id, locationId: agenciaZ10.id,
        internalCode: 'IMP-001', serialNumber: 'SN-BROTHER-2024-012',
        brand: 'Brother', model: 'HL-L2370DW', name: 'Impresora Agencia Z10',
        printType: 'Láser monocromática',
        purchaseDate: new Date('2024-01-10'), purchasePrice: 2100,
        warrantyStart: new Date('2024-01-10'), warrantyEnd: new Date('2026-01-10'),
        status: 'AVAILABLE', condition: 'NEW',
      },
    }),
  ]);

  // ── Usuario admin del sistema ──────────────────────────────
  const passwordHash = await bcrypt.hash('admin123', 10);
  await prisma.user.create({
    data: {
      companyId: company.id,
      email: 'admin@demo.com.gt',
      name: 'Administrador',
      role: 'ADMIN',
      passwordHash,
    },
  });

  console.log('✅ Seed completed!');
  console.log(`   Company: ${company.name} (${company.id})`);
  console.log(`   Locations: ${2}`);
  console.log(`   Departments: ${4}`);
  console.log(`   Asset Types: ${4}`);
  console.log(`   Employees: ${3}`);
  console.log(`   Assets: ${assets.length}`);
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
