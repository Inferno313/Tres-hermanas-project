/**
 * Employee Directory bootstrap.
 *
 * Keeps the roster from the physical "Employee Directory" schedule board
 * present in the database on every server start — including after a fresh
 * or wiped local dev database — so the app never comes up with an empty
 * employee list.
 *
 * Idempotent by design: an employee that already exists (matched by their
 * placeholder email) is left untouched on subsequent runs, so anything a
 * manager later edits in the Employees page (hours, phone, availability,
 * active status, even role) survives the next restart instead of being
 * reset back to these defaults.
 */
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

// Mirrors the two tables on the physical schedule board: the first table is
// Servers, the second is Bussers. The board only lists first names and one
// week's actual worked hours (not a recurring weekly template), so no
// availability is inferred here — add real availability per person from the
// Employees page.
const SERVERS = ['Alaina', 'Alexia', 'Arlette', 'Brandon', 'Derek', 'Erica', 'Haylee', 'Miranda'];

const BUSSERS = [
  'Antonio',
  'Cate',
  'Chloe',
  'Dante',
  'Fernando',
  'Harlow',
  'Jackie',
  'Jase',
  'Jatziry',
  'Livvy',
  'Marina',
  'Mia',
  'Mia H',
  'Renata',
  'Tati',
];

// The board has no email column — this placeholder is only a stable upsert
// key. Replace it with a real address from the Employees page once someone
// is wired up to real login.
function placeholderEmail(name) {
  const local = name.toLowerCase().replace(/[^a-z0-9]/g, '');
  return `${local}@treshermanas.local`;
}

async function ensureEmployeeDirectory() {
  const roster = [
    ...SERVERS.map((name) => ({ name, role: 'SERVER' })),
    ...BUSSERS.map((name) => ({ name, role: 'BUSSER' })),
  ];

  return Promise.all(
    roster.map(({ name, role }) =>
      prisma.employee.upsert({
        where: { email: placeholderEmail(name) },
        update: {},
        create: {
          name,
          role,
          email: placeholderEmail(name),
          maxWeeklyHours: 40,
        },
      })
    )
  );
}

module.exports = { ensureEmployeeDirectory, placeholderEmail, prisma, SERVERS, BUSSERS };
