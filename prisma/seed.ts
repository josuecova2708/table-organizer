import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding initial wedding tables & groups...');

  // Create default groups
  const groupNovia = await prisma.group.upsert({
    where: { name: 'Familia Novia' },
    update: {},
    create: { name: 'Familia Novia', color: '#EC4899' },
  });

  const groupNovio = await prisma.group.upsert({
    where: { name: 'Familia Novio' },
    update: {},
    create: { name: 'Familia Novio', color: '#3B82F6' },
  });

  const groupAmigos = await prisma.group.upsert({
    where: { name: 'Amigos' },
    update: {},
    create: { name: 'Amigos', color: '#10B981' },
  });

  // Create 2 initial tables matching the reference design
  const table1 = await prisma.table.create({
    data: {
      name: 'Mesa 1',
      type: 'ROUND',
      seats: 10,
      x: 380,
      y: 260,
    },
  });

  const table2 = await prisma.table.create({
    data: {
      name: 'Mesa 2',
      type: 'ROUND',
      seats: 10,
      x: 780,
      y: 260,
    },
  });

  // Create sample guests
  const sampleGuests = [
    { name: 'ALEX MORGAN', tableId: table1.id, seatIndex: 9, groupId: groupNovio.id },
    { name: 'JAMIE MORGAN', tableId: table1.id, seatIndex: 0, groupId: groupNovio.id },
    { name: 'SAM MORGAN', tableId: table1.id, seatIndex: 1, groupId: groupNovio.id },
    { name: 'RILEY QUINN', groupId: groupNovia.id },
    { name: 'CASEY', groupId: groupAmigos.id },
    { name: 'AUNT TAYLOR', groupId: groupNovia.id },
    { name: 'MARTHA ELLIS', groupId: groupNovia.id },
    { name: 'DREW PARKER', groupId: groupAmigos.id },
    { name: 'DANA PARKER', groupId: groupAmigos.id },
    { name: 'PAT PARKER', groupId: groupNovia.id },
    { name: 'WILL PARKER', groupId: groupNovio.id },
    { name: 'DORIS LANE', groupId: groupNovia.id },
  ];

  for (const g of sampleGuests) {
    await prisma.guest.create({
      data: {
        name: g.name,
        tableId: g.tableId || null,
        seatIndex: g.seatIndex ?? null,
        groupId: g.groupId || null,
      },
    });
  }

  console.log('Seeding complete!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
