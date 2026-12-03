import { prisma } from "../db"
import path from "node:path"
import { readdirSync, existsSync } from "node:fs"

async function cleanup() {
  console.log("🧹 Starting Handover-Readiness Cleanup on Supabase PostgreSQL...")

  // 1. Purge dummy orders & order items
  const deletedOrderItems = await prisma.orderItem.deleteMany({})
  console.log(`✓ Deleted ${deletedOrderItems.count} dummy order items`)

  const deletedOrders = await prisma.order.deleteMany({})
  console.log(`✓ Deleted ${deletedOrders.count} dummy orders`)

  // 2. Purge dummy enquiries
  const deletedEnquiries = await prisma.enquiry.deleteMany({})
  console.log(`✓ Deleted ${deletedEnquiries.count} dummy enquiries`)

  // 3. Purge dummy consultations & trade applications
  const deletedConsultations = await prisma.consultation.deleteMany({})
  const deletedTrade = await prisma.tradeApplication.deleteMany({})
  console.log(`✓ Deleted ${deletedConsultations.count} consultations and ${deletedTrade.count} trade applications`)

  // 4. Purge demo team accounts & dummy customers
  const deletedUsers = await prisma.user.deleteMany({
    where: {
      email: {
        in: [
          "owner@houseofmehrang.com",
          "manager@houseofmehrang.com",
          "staff@houseofmehrang.com",
          "priya.sharma@example.com",
          "arjun.kapoor@example.com",
          "meera.nair@example.com",
          "ananya.deshmukh@example.com",
        ],
      },
    },
  })
  console.log(`✓ Deleted ${deletedUsers.count} demo team / dummy accounts`)

  // 5. Purge demo activity logs
  const deletedLogs = await prisma.activityLog.deleteMany({})
  console.log(`✓ Cleared ${deletedLogs.count} demo activity logs`)

  // 6. Verify and preserve the 7 real artworks
  const products = await prisma.product.findMany({ select: { slug: true, name: true } })
  console.log(`🎨 Preserved ${products.length} real artworks:`)
  for (const p of products) {
    console.log(`   - ${p.name} (${p.slug})`)
  }

  // 7. Mark all website system assets as isSystem = true in MediaFile
  const ASSETS_DIR = path.join(process.cwd(), "public/assets")
  if (existsSync(ASSETS_DIR)) {
    const files = readdirSync(ASSETS_DIR)
    let markedCount = 0
    for (const f of files) {
      // Check if MediaFile entry exists for this filename
      const media = await prisma.mediaFile.findFirst({ where: { filename: f } })
      if (media) {
        await prisma.mediaFile.update({
          where: { id: media.id },
          data: { isSystem: true },
        })
        markedCount++
      }
    }
    console.log(`🔒 Marked ${markedCount} website assets as System Asset (isSystem = true)`)
  }

  console.log("✨ Cleanup completed successfully!")
}

cleanup()
  .catch((err) => {
    console.error("Cleanup error:", err)
    process.exit(1)
  })
  .finally(() => {
    process.exit(0)
  })
