import { prisma } from "../db"

const TABLES = [
  "User",
  "Address",
  "Collection",
  "Product",
  "StockLog",
  "Order",
  "OrderItem",
  "Enquiry",
  "TradeApplication",
  "Consultation",
  "ActivityLog",
  "SiteSetting",
  "MediaFile",
  "BlogPost",
  "PageContent",
  "PageVersion",
  "FAQItem",
  "Testimonial",
  "TeamMember",
  "UrlRedirect",
]

async function enableRLS() {
  console.log("Checking and enabling Row Level Security on all Supabase tables...")
  for (const table of TABLES) {
    try {
      await prisma.$executeRawUnsafe(`ALTER TABLE "public"."${table}" ENABLE ROW LEVEL SECURITY;`)
      console.log(`  ✓ RLS enabled on table: ${table}`)
    } catch (err: any) {
      console.error(`  ✗ Error enabling RLS on ${table}:`, err.message)
    }
  }

  // Also query pg_tables to verify RLS status
  const rlsStatus: any = await prisma.$queryRawUnsafe(`
    SELECT tablename, rowsecurity
    FROM pg_tables
    WHERE schemaname = 'public'
    ORDER BY tablename;
  `)
  console.log("\nSupabase Table Row Security Status:")
  console.table(rlsStatus)
  process.exit(0)
}

enableRLS().catch((err) => {
  console.error("Fatal error:", err)
  process.exit(1)
})
