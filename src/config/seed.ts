import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";

import { db, pool } from "./db";
import { usersTable, wasteCategoriesTable } from "./schema";

dotenv.config();

const DEFAULT_CATEGORIES = [
  {
    name: "Plastik",
    description: "Botol plastik, gelas plastik, dan kemasan plastik bersih",
    pointsPerKg: 100,
  },
  {
    name: "Kertas & Kardus",
    description: "Kardus bekas, koran, buku, dan kertas HVS kering",
    pointsPerKg: 80,
  },
  {
    name: "Logam & Kaleng",
    description: "Kaleng minuman aluminium, besi, dan tembaga",
    pointsPerKg: 150,
  },
  {
    name: "Kaca",
    description: "Botol kaca utuh atau pecahan kaca yang sudah dipilah",
    pointsPerKg: 60,
  },
];

async function seed() {
  const adminUsername = process.env.ADMIN_USERNAME || "admin";
  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (!adminEmail || !adminPassword) {
    throw new Error(
      "ADMIN_EMAIL dan ADMIN_PASSWORD harus diisi di file .env sebelum menjalankan seeder."
    );
  }

  const existingAdmin = await db.query.usersTable.findFirst({
    where: eq(usersTable.email, adminEmail),
  });

  if (!existingAdmin) {
    const hashedPassword = await bcrypt.hash(adminPassword, 10);
    await db.insert(usersTable).values({
      username: adminUsername,
      email: adminEmail,
      password: hashedPassword,
      role: "admin",
    });
    console.log(`Admin user created: ${adminEmail}`);
  } else {
    console.log(`Admin user already exists: ${adminEmail}`);
  }

  await db
    .insert(wasteCategoriesTable)
    .values(DEFAULT_CATEGORIES)
    .onConflictDoNothing({ target: wasteCategoriesTable.name });

  console.log("Default waste categories seeded (skipped existing).");
}

seed()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
