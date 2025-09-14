import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcrypt";

const prisma = new PrismaClient();

async function main() {
  const [alpha, beta] = await Promise.all([
    prisma.tenant.upsert({
      where: { slug: "alpha-garage" },
      update: {},
      create: { name: "Alpha Garage", slug: "alpha-garage" },
    }),
    prisma.tenant.upsert({
      where: { slug: "beta-motors" },
      update: {},
      create: { name: "Beta Motors", slug: "beta-motors" },
    }),
  ]);

  const pass = await bcrypt.hash("password123", 10);

  await prisma.user.upsert({
    where: { tenantId_email: { tenantId: alpha.id, email: "owner@alpha.com" } },
    update: {},
    create: {
      tenantId: alpha.id,
      email: "owner@alpha.com",
      passwordHash: pass,
      role: Role.OWNER,
    },
  });

  await prisma.user.upsert({
    where: { tenantId_email: { tenantId: beta.id, email: "owner@beta.com" } },
    update: {},
    create: {
      tenantId: beta.id,
      email: "owner@beta.com",
      passwordHash: pass,
      role: Role.OWNER,
    },
  });

  // Advisor (User)
  await prisma.user.upsert({
    where: { tenantId_email: { tenantId: alpha.id, email: "advisor@alpha.com" } },
    update: {},
    create: {
      tenantId: alpha.id,
      email: "advisor@alpha.com",
      role: Role.ADVISOR,
      passwordHash: await bcrypt.hash("password123", 10),
    },
  });

  // Technician (User with TECH role; note: separate Technician model exists if you want to use it)
  await prisma.user.upsert({
    where: { tenantId_email: { tenantId: alpha.id, email: "tech@alpha.com" } },
    update: {},
    create: {
      tenantId: alpha.id,
      email: "tech@alpha.com",
      role: Role.TECH,
      passwordHash: await bcrypt.hash("password123", 10),
    },
  });

  // Sample customer for Alpha
  const c1 = await prisma.customer.create({
    data: {
      tenantId: alpha.id,
      firstName: "Rohit",
      lastName: "S.",
      phone: "+91 90000 11111",
    },
  });

  await prisma.vehicle.create({
    data: {
      tenantId: alpha.id,
      customerId: c1.id,
      make: "Maruti",
      model: "Swift",
      year: 2019,
      plate: "MH12AB1234",
      odometer: 42000,
    },
  });

  // Seed one appointment for Alpha
  const vehicle = await prisma.vehicle.findFirst({
    where: { tenantId: alpha.id },
  });

  if (vehicle) {
    await prisma.appointment.create({
      data: {
        tenantId: alpha.id,
        customerId: vehicle.customerId,
        vehicleId: vehicle.id,
        startsAt: new Date(Date.now() + 60 * 60 * 1000),
        type: "Service",
        status: "SCHEDULED",
      },
    });
  }
}

main().finally(() => prisma.$disconnect());
