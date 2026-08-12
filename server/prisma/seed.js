const { ensureEmployeeDirectory, prisma } = require('../src/services/directorySeed');

// Thin CLI wrapper around the same directory-sync logic that also runs
// automatically on every server start (see server/src/index.js). Running
// this manually is only useful for seeding a database before the server
// has ever started.
async function main() {
  console.log('🌱  Seeding database...');
  const employees = await ensureEmployeeDirectory();
  console.log(`✅  Synced ${employees.length} employees from the Employee Directory`);
  console.log('🎉  Seed complete');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
