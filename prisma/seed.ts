import { PrismaClient, Role } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

const LOCAL_PASSWORD = 'DawoodLocal!2026';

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

async function main() {
  const passwordHash = await bcrypt.hash(LOCAL_PASSWORD, 10);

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
    update: {},
    create: {
      id: '11111111-1111-4111-8111-111111111111',
      fullName: 'Client A Household',
      phone: '01000000001',
      email: 'client.a@dawood.local',
    },
  });

  const customerB = await prisma.customer.upsert({
    where: { id: '22222222-2222-4222-8222-222222222222' },
    update: {},
    create: {
      id: '22222222-2222-4222-8222-222222222222',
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
    await prisma.user.upsert({
      where: { email: user.email },
      update: { passwordHash, fullName: user.fullName, role: user.role, clientId, isActive: true },
      create: { ...user, passwordHash, clientId },
    });
  }

  const management = await prisma.user.findUniqueOrThrow({ where: { email: 'management@dawood.local' } });

  const existingLead = await prisma.lead.findFirst({ where: { phone: '01011111111' } });
  if (!existingLead) {
    await prisma.lead.create({
      data: {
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
    update: {},
    create: {
      id: '33333333-3333-4333-8333-333333333333',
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
    update: {},
    create: {
      id: '44444444-4444-4444-8444-444444444444',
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
        userId: workerUser.id,
        fullName: workerUser.fullName,
        trade: 'finishing',
        salaryAmount: '8500.0000',
        salaryCurrency: 'EGP',
      },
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
