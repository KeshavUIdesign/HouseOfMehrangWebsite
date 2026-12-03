import { PrismaClient } from "../src/generated/prisma"

declare global {
  // Prevent multiple Prisma instances during HMR in dev
  var prismaGlobal: PrismaClient | undefined
}

export const prisma =
  globalThis.prismaGlobal ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  })

if (process.env.NODE_ENV !== "production") {
  globalThis.prismaGlobal = prisma
}
