import { PrismaClient, Role } from '@prisma/client';
import { DEFAULT_ROLE_PERMISSIONS, expandRoleGrants } from '@dawood/contracts';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const LOCAL_PASSWORD = 'DawoodLocal!2026';
const DAWOOD_COMPANY_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

const users: Array<{ email: string; fullName: string; role: Role }> = [
  { email: 'admin@dawood.local', fullName: 'Local Super Admin', role: 'SUPER_ADMIN' },
  { email: 'management@dawood.local', fullName: 'Local Management', role: 'MANAGEMENT' },
  { email: 'design@dawood.local', fullName: 'Local Design Engineer', role: 'INTERIOR_DESIGN_ENGINEER' },
  { email: 'quality@dawood.local', fullName: 'Local Quality Engineer', role: 'QUALITY_PROCUREMENT_ENGINEER' },
  { email: 'worker@dawood.local', fullName: 'Local Site Worker', role: 'EXECUTION_TEAM_WORKER' },
  { email: 'finance@dawood.local', fullName: 'Local Accountant', role: 'FINANCE_ACCOUNTANT' },
  { email: 'client.a@dawood.local', fullName: 'Client A', role: 'CLIENT' },
  { email: 'client.b@dawood.local', fullName: 'Client B', role: 'CLIENT' },
];

const SYSTEM_ROLES: Array<{ code: Role; name: string }> = [
  { code: 'SUPER_ADMIN', name: 'Super Admin' },
  { code: 'MANAGEMENT', name: 'Management' },
  { code: 'INTERIOR_DESIGN_ENGINEER', name: 'Interior Design Engineer' },
  { code: 'QUALITY_PROCUREMENT_ENGINEER', name: 'Quality & Procurement Engineer' },
  { code: 'EXECUTION_TEAM_WORKER', name: 'Execution Team / Worker' },
  { code: 'FINANCE_ACCOUNTANT', name: 'Finance / Accountant' },
  { code: 'CLIENT', name: 'Client' },
];

async function main() {
  const passwordHash = await bcrypt.hash(LOCAL_PASSWORD, 10);

  await prisma.company.upsert({
    where: { id: DAWOOD_COMPANY_ID },
    update: { name: 'Dawood Construct', slug: 'dawood-construct', isActive: true },
    create: { id: DAWOOD_COMPANY_ID, name: 'Dawood Construct', slug: 'dawood-construct' },
  });
  await prisma.companySettings.upsert({
    where: { companyId: DAWOOD_COMPANY_ID },
    update: { defaultCurrency: 'EGP', vatRate: process.env.VAT_RATE ?? '0.14' },
    create: {
      companyId: DAWOOD_COMPANY_ID,
      defaultCurrency: 'EGP',
      vatRate: process.env.VAT_RATE ?? '0.14',
    },
  });
  await prisma.companyBranding.upsert({
    where: { companyId: DAWOOD_COMPANY_ID },
    update: { displayName: 'Dawood Construct' },
    create: { companyId: DAWOOD_COMPANY_ID, displayName: 'Dawood Construct' },
  });
  for (const role of SYSTEM_ROLES) {
    const savedRole = await prisma.companyRole.upsert({
      where: { companyId_code: { companyId: DAWOOD_COMPANY_ID, code: role.code } },
      update: { name: role.name, isSystem: true },
      create: { companyId: DAWOOD_COMPANY_ID, code: role.code, name: role.name, isSystem: true },
    });
    const defaults = expandRoleGrants(role.code, DEFAULT_ROLE_PERMISSIONS[role.code] ?? []);
    for (const permission of defaults) {
      await prisma.companyPermission.upsert({
        where: { roleId_code: { roleId: savedRole.id, code: permission } },
        update: {},
        create: { companyId: DAWOOD_COMPANY_ID, roleId: savedRole.id, code: permission },
      });
    }
    await prisma.companyPermission.deleteMany({
      where: { roleId: savedRole.id, code: { notIn: defaults } },
    });
  }
  await prisma.companyApprovalPolicy.upsert({
    where: { companyId_action: { companyId: DAWOOD_COMPANY_ID, action: 'PROCUREMENT_APPROVE' } },
    update: { requiredRole: 'MANAGEMENT', segregationOfDuties: true },
    create: {
      companyId: DAWOOD_COMPANY_ID,
      action: 'PROCUREMENT_APPROVE',
      requiredRole: 'MANAGEMENT',
      segregationOfDuties: true,
    },
  });
  await prisma.companyApprovalPolicy.upsert({
    where: { companyId_action: { companyId: DAWOOD_COMPANY_ID, action: 'EXPENSE_APPROVE' } },
    update: { requiredRole: 'MANAGEMENT', segregationOfDuties: true },
    create: {
      companyId: DAWOOD_COMPANY_ID,
      action: 'EXPENSE_APPROVE',
      requiredRole: 'MANAGEMENT',
      segregationOfDuties: true,
    },
  });
  await prisma.companyApprovalPolicy.upsert({
    where: { companyId_action: { companyId: DAWOOD_COMPANY_ID, action: 'FINANCE_POST' } },
    update: { requiredRole: 'FINANCE_ACCOUNTANT', segregationOfDuties: true },
    create: {
      companyId: DAWOOD_COMPANY_ID,
      action: 'FINANCE_POST',
      requiredRole: 'FINANCE_ACCOUNTANT',
      segregationOfDuties: true,
    },
  });

  await prisma.appConfig.upsert({
    where: { key: 'VAT_RATE' },
    update: { value: process.env.VAT_RATE ?? '0.14' },
    create: { key: 'VAT_RATE', value: process.env.VAT_RATE ?? '0.14' },
  });
  await prisma.appConfig.upsert({
    where: { key: 'DEFAULT_CURRENCY' },
    update: { value: 'EGP' },
    create: { key: 'DEFAULT_CURRENCY', value: 'EGP' },
  });

  const customerA = await prisma.customer.upsert({
    where: { id: '11111111-1111-4111-8111-111111111111' },
    update: { companyId: DAWOOD_COMPANY_ID },
    create: {
      id: '11111111-1111-4111-8111-111111111111',
      companyId: DAWOOD_COMPANY_ID,
      fullName: 'Client A Household',
      phone: '01000000001',
      email: 'client.a@dawood.local',
    },
  });

  const customerB = await prisma.customer.upsert({
    where: { id: '22222222-2222-4222-8222-222222222222' },
    update: { companyId: DAWOOD_COMPANY_ID },
    create: {
      id: '22222222-2222-4222-8222-222222222222',
      companyId: DAWOOD_COMPANY_ID,
      fullName: 'Client B Household',
      phone: '01000000002',
      email: 'client.b@dawood.local',
    },
  });

  for (const user of users) {
    const clientId =
      user.email === 'client.a@dawood.local'
        ? customerA.id
        : user.email === 'client.b@dawood.local'
          ? customerB.id
          : null;
    const saved = await prisma.user.upsert({
      where: { email: user.email },
      update: {
        passwordHash,
        fullName: user.fullName,
        role: user.role,
        clientId,
        isActive: true,
        companyId: DAWOOD_COMPANY_ID,
        isPlatformAdmin: user.role === 'SUPER_ADMIN',
      },
      create: {
        ...user,
        passwordHash,
        clientId,
        companyId: DAWOOD_COMPANY_ID,
        isPlatformAdmin: user.role === 'SUPER_ADMIN',
      },
    });
    const membership = await prisma.companyMembership.upsert({
      where: { companyId_userId: { companyId: DAWOOD_COMPANY_ID, userId: saved.id } },
      update: { role: user.role, isActive: true },
      create: { companyId: DAWOOD_COMPANY_ID, userId: saved.id, role: user.role, isActive: true },
    });
    const companyRole = await prisma.companyRole.findFirstOrThrow({
      where: { companyId: DAWOOD_COMPANY_ID, code: user.role },
    });
    await prisma.companyMembershipRole.upsert({
      where: { membershipId_roleId: { membershipId: membership.id, roleId: companyRole.id } },
      update: {},
      create: {
        companyId: DAWOOD_COMPANY_ID,
        membershipId: membership.id,
        roleId: companyRole.id,
      },
    });
  }

  const management = await prisma.user.findUniqueOrThrow({ where: { email: 'management@dawood.local' } });

  const existingLead = await prisma.lead.findFirst({ where: { phone: '01011111111', companyId: DAWOOD_COMPANY_ID } });
  if (!existingLead) {
    await prisma.lead.create({
      data: {
        companyId: DAWOOD_COMPANY_ID,
        fullName: 'Nour Hassan',
        phone: '01011111111',
        email: 'nour.hassan@example.local',
        source: 'walk-in',
        siteAddress: 'Nasr City, Cairo',
        status: 'NEW',
        createdById: management.id,
      },
    });
  }

  const propertyA = await prisma.property.upsert({
    where: { id: '33333333-3333-4333-8333-333333333333' },
    update: { companyId: DAWOOD_COMPANY_ID },
    create: {
      id: '33333333-3333-4333-8333-333333333333',
      companyId: DAWOOD_COMPANY_ID,
      customerId: customerA.id,
      clientId: customerA.id,
      name: 'Client A Apartment',
      address: 'Zamalek, Cairo',
      city: 'Cairo',
      unitLabel: '4B',
    },
  });

  await prisma.property.upsert({
    where: { id: '44444444-4444-4444-8444-444444444444' },
    update: { companyId: DAWOOD_COMPANY_ID },
    create: {
      id: '44444444-4444-4444-8444-444444444444',
      companyId: DAWOOD_COMPANY_ID,
      customerId: customerB.id,
      clientId: customerB.id,
      name: 'Client B Villa',
      address: 'Sheikh Zayed, Giza',
      city: 'Giza',
    },
  });

  const workerUser = await prisma.user.findUniqueOrThrow({ where: { email: 'worker@dawood.local' } });
  const existingWorker = await prisma.worker.findFirst({ where: { userId: workerUser.id } });
  if (!existingWorker) {
    await prisma.worker.create({
      data: {
        companyId: DAWOOD_COMPANY_ID,
        userId: workerUser.id,
        fullName: workerUser.fullName,
        trade: 'finishing',
        salaryAmount: '8500.0000',
        salaryCurrency: 'EGP',
      },
    });
  } else if (existingWorker.companyId !== DAWOOD_COMPANY_ID) {
    await prisma.worker.update({
      where: { id: existingWorker.id },
      data: { companyId: DAWOOD_COMPANY_ID },
    });
  }

  console.log('Seed complete.');
  console.log('Local password for all seeded users:', LOCAL_PASSWORD);
  console.log('Sample property for Client A:', propertyA.name);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
