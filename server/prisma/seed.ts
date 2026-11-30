import { PrismaClient } from '@prisma/client';
import { seedPlatform } from './seedData';
import { assertSafeDatabaseTarget } from '../src/lib/dbGuard';

const prisma = new PrismaClient();

async function main() {
  const target = assertSafeDatabaseTarget('Database seed');
  console.log(`🌱 Starting InviteHub v6.1 database seed against ${target.host}/${target.database}...`);
  const summary = await seedPlatform(prisma);
  console.log('✅ v6.1 database seeding complete:', summary);
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
