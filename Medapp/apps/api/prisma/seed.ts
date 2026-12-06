// Reference data every install needs. Run: npm run seed -w apps/api (after migrate).
import { seedVaccineSchedule } from "../src/demoData.js";

const n = await seedVaccineSchedule();
console.log(`Seeded ${n} VaccineSchedule rows`);
process.exit(0);
