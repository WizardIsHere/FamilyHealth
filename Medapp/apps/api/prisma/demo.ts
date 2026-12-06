// Demo data for local development and screenshots. SYNTHETIC: every person, medicine
// and value here is made up. Run: npm run demo -w apps/api (after migrate + seed).
import { prisma } from "../src/db.js";
import { seedDemo, DEMO_EMAIL, DEMO_PASSWORD } from "../src/demoData.js";

seedDemo()
  .then(() => console.log(`Demo ready. Log in as ${DEMO_EMAIL} / ${DEMO_PASSWORD}`))
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
