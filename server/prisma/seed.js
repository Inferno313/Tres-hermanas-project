const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

// dayOfWeek: 0=Sunday, 1=Monday, ..., 6=Saturday
const EVERY_DAY = [1, 2, 3, 4, 5, 6]; // Mon–Sat
const WEEKDAYS  = [1, 2, 3, 4, 5];     // Mon–Fri
const WEEKENDS  = [5, 6];               // Fri–Sat (restaurant busy nights)

function availabilityWindows(days, start, end) {
  return days.map((day) => ({ dayOfWeek: day, startTime: start, endTime: end }));
}

async function main() {
  console.log('🌱  Seeding database...');

  // ── Employees ───────────────────────────────────────────────────────────────
  const employees = await Promise.all([
    // Servers
    prisma.employee.upsert({
      where: { email: 'maria@treshermanas.com' },
      update: {},
      create: {
        name: 'Maria Lopez',
        role: 'SERVER',
        email: 'maria@treshermanas.com',
        maxWeeklyHours: 35,
        availability: {
          create: availabilityWindows(EVERY_DAY, '10:00', '22:00'),
        },
      },
    }),
    prisma.employee.upsert({
      where: { email: 'jenna@treshermanas.com' },
      update: {},
      create: {
        name: 'Jenna Kim',
        role: 'SERVER',
        email: 'jenna@treshermanas.com',
        maxWeeklyHours: 30,
        availability: {
          create: availabilityWindows(WEEKDAYS, '16:00', '22:00'),
        },
      },
    }),
    prisma.employee.upsert({
      where: { email: 'carlos@treshermanas.com' },
      update: {},
      create: {
        name: 'Carlos Rivera',
        role: 'SERVER',
        email: 'carlos@treshermanas.com',
        maxWeeklyHours: 40,
        availability: {
          create: availabilityWindows(EVERY_DAY, '10:00', '22:00'),
        },
      },
    }),
    prisma.employee.upsert({
      where: { email: 'priya@treshermanas.com' },
      update: {},
      create: {
        name: 'Priya Patel',
        role: 'SERVER',
        email: 'priya@treshermanas.com',
        maxWeeklyHours: 25,
        availability: {
          create: availabilityWindows(WEEKENDS, '10:00', '22:00'),
        },
      },
    }),
    // Bussers
    prisma.employee.upsert({
      where: { email: 'alex@treshermanas.com' },
      update: {},
      create: {
        name: 'Alex Torres',
        role: 'BUSSER',
        email: 'alex@treshermanas.com',
        maxWeeklyHours: 30,
        availability: {
          create: availabilityWindows(EVERY_DAY, '10:00', '22:00'),
        },
      },
    }),
    prisma.employee.upsert({
      where: { email: 'sam@treshermanas.com' },
      update: {},
      create: {
        name: 'Sam Nguyen',
        role: 'BUSSER',
        email: 'sam@treshermanas.com',
        maxWeeklyHours: 20,
        availability: {
          create: availabilityWindows(WEEKDAYS, '16:00', '22:00'),
        },
      },
    }),
    prisma.employee.upsert({
      where: { email: 'dana@treshermanas.com' },
      update: {},
      create: {
        name: 'Dana Ortiz',
        role: 'BUSSER',
        email: 'dana@treshermanas.com',
        maxWeeklyHours: 35,
        availability: {
          create: availabilityWindows(EVERY_DAY, '10:00', '22:00'),
        },
      },
    }),
  ]);

  console.log(`✅  Created ${employees.length} employees`);

  // ── Chemistry Scores ─────────────────────────────────────────────────────────
  const [maria, jenna, carlos] = employees;

  // Normalize pair order so employeeAId < employeeBId (string comparison)
  function normalizePair(a, b) {
    return a.id < b.id ? [a.id, b.id] : [b.id, a.id];
  }

  const [aId1, bId1] = normalizePair(maria, jenna);
  const [aId2, bId2] = normalizePair(carlos, jenna);

  await prisma.chemistryScore.upsert({
    where: { employeeAId_employeeBId: { employeeAId: aId1, employeeBId: bId1 } },
    update: { riskLevel: 'RED' },
    create: {
      employeeAId: aId1,
      employeeBId: bId1,
      riskLevel: 'RED',
      notes: 'Conflict during last holiday rush',
    },
  });

  await prisma.chemistryScore.upsert({
    where: { employeeAId_employeeBId: { employeeAId: aId2, employeeBId: bId2 } },
    update: { riskLevel: 'YELLOW' },
    create: {
      employeeAId: aId2,
      employeeBId: bId2,
      riskLevel: 'YELLOW',
      notes: 'Minor communication issues',
    },
  });

  console.log('✅  Created chemistry scores');

  console.log('🎉  Seed complete');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
