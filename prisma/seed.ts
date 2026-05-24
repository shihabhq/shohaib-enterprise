import "dotenv/config";
import { PrismaClient } from "../generated/prisma";
import { PrismaPg } from "@prisma/adapter-pg";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("DATABASE_URL is not set");

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

async function main() {
  console.log("Seeding database...");

  // 1. Shop settings (singleton — always id = 1)
  await prisma.shopSettings.upsert({
    where: { id: 1 },
    update: {
      shopName: "Shohaib Enterprise",
      address: "128 Shop, Concept Tower, Greenroad, Dhaka 1250",
      phone: "+880 1358-57535",
      email: "gadgetcitybangladesh@gmail.com",
      invoicePrefix: "INV",
    },
    create: {
      id: 1,
      shopName: "Shohaib Enterprise",
      address: "128 Shop, Concept Tower, Greenroad, Dhaka 1250",
      phone: "+880 1358-57535",
      email: "gadgetcitybangladesh@gmail.com",
      invoicePrefix: "INV",
    },
  });
  console.log("✓ Shop settings created");

  // 2. Sample products
  const products = [
    {
      name: "Samsung Galaxy A54",
      sku: "SAM-A54-001",
      purchaseCost: "28000.00",
      sellingPrice: "32000.00",
      stock: 15,
      lowStockAlert: 3,
      category: "Smartphones",
      brand: "Samsung",
      description: "Samsung Galaxy A54 5G, 8GB RAM, 256GB Storage",
    },
    {
      name: "iPhone 15",
      sku: "APL-IP15-001",
      purchaseCost: "95000.00",
      sellingPrice: "105000.00",
      stock: 5,
      lowStockAlert: 2,
      category: "Smartphones",
      brand: "Apple",
      description: "Apple iPhone 15, 128GB, Black",
    },
    {
      name: "Xiaomi Redmi Note 13",
      sku: "XMI-RN13-001",
      purchaseCost: "18000.00",
      sellingPrice: "21000.00",
      stock: 20,
      lowStockAlert: 5,
      category: "Smartphones",
      brand: "Xiaomi",
      description: "Xiaomi Redmi Note 13 4G, 6GB RAM, 128GB Storage",
    },
    {
      name: "USB-C Charging Cable 1m",
      sku: "ACC-USBC-1M",
      purchaseCost: "180.00",
      sellingPrice: "350.00",
      stock: 50,
      lowStockAlert: 10,
      category: "Accessories",
      brand: "Generic",
      description: "High quality USB-C to USB-A charging cable, 1 meter",
    },
    {
      name: "Wireless Earbuds",
      sku: "ACC-WEB-001",
      purchaseCost: "800.00",
      sellingPrice: "1200.00",
      stock: 2,
      lowStockAlert: 3,
      category: "Audio",
      brand: "Haylou",
      description: "Haylou GT1 True Wireless Earbuds",
    },
  ];

  for (const product of products) {
    await prisma.product.upsert({
      where: { sku: product.sku },
      update: {},
      create: product,
    });
  }
  console.log(`✓ ${products.length} sample products created`);

  console.log("\nSeed completed successfully!");
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
