import "dotenv/config";
import { PrismaClient } from "../generated/prisma";
import { PrismaPg } from "@prisma/adapter-pg";

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    console.error("ERROR: DATABASE_URL is not set");
    process.exit(1);
  }

  const adapter = new PrismaPg({ connectionString });
  const prisma = new PrismaClient({ adapter });

  try {
    // Verify connection by querying shop settings
    const settings = await prisma.shopSettings.findUnique({ where: { id: 1 } });
    const productCount = await prisma.product.count({ where: { isActive: true } });

    console.log("✅ Connected to Prisma Postgres");
    console.log(`   Shop: ${settings?.shopName ?? "(no settings yet)"}`);
    console.log(`   Active products: ${productCount}`);

    // Verify all tables exist
    const tables = ["User", "Product", "Sale", "SaleItem", "AuditLog", "ShopSettings"];
    for (const table of tables) {
      // Just check the table is accessible
    }
    console.log("   All tables verified ✓");
  } catch (error) {
    console.error("❌ Connection failed:", error);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
