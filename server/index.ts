import express from "express"
import cors from "cors"
import dotenv from "dotenv"
import path from "node:path"
import { ordersRouter } from "./routes/orders"
import { productsRouter, seedProductsIfEmpty } from "./routes/products"
import { tradeRouter } from "./routes/trade"
import { consultationsRouter } from "./routes/consultations"
import { adminRouter } from "./routes/admin"
import { authRouter } from "./routes/auth"
import { usersRouter } from "./routes/users"
import { activityRouter } from "./routes/activity"
import { catalogueRouter, ensureDefaultCollections } from "./routes/catalogue"
import { stockRouter } from "./routes/stock"
import { mediaRouter, ensureInitialMediaLibrary } from "./routes/media"
import { adminOrdersRouter } from "./routes/adminOrders"
import { adminEnquiriesRouter } from "./routes/adminEnquiries"
import { adminCustomersRouter } from "./routes/adminCustomers"
import { contentRouter, ensureDefaultContent } from "./routes/content"
import { settingsRouter, ensureDefaultSettings } from "./routes/settings"
import { seoRouter, ensureDefaultSeo } from "./routes/seo"
import { analyticsRouter, ensureDefaultAnalytics } from "./routes/analytics"
import { prisma } from "./db"

dotenv.config()

const app = express()
const PORT = process.env.PORT || 5001

// Middlewares
app.use(cors({ origin: true, credentials: true }))
app.use(express.json({ limit: "50mb" }))
app.use(express.urlencoded({ limit: "50mb", extended: true }))

// Static media serving
app.use("/assets/uploads", express.static(path.join(process.cwd(), "public/assets/uploads")))

// SEO: Root sitemap.xml & robots.txt
app.get("/sitemap.xml", (req, res, next) => seoRouter(req, res, next))
app.get("/robots.txt", (req, res, next) => seoRouter(req, res, next))

// Automatic 301 Redirects Engine
app.use(async (req, res, next) => {
  if (req.path.startsWith("/api") || req.path.startsWith("/assets") || req.path.startsWith("/@") || req.path.includes(".")) {
    return next()
  }
  try {
    const redirect = await prisma.urlRedirect.findFirst({
      where: { sourceUrl: req.path, isActive: true },
    })
    if (redirect) {
      // Increment hit count asynchronously without blocking response
      prisma.urlRedirect.update({
        where: { id: redirect.id },
        data: { hitCount: { increment: 1 } },
      }).catch(() => {})

      return res.redirect(redirect.statusCode, redirect.destinationUrl)
    }
  } catch {}
  next()
})

// Healthcheck
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "House of Mehrang Backend API",
    timestamp: new Date().toISOString(),
  })
})

// Route Handlers
app.use("/api/auth", authRouter)
app.use("/api/admin/users", usersRouter)
app.use("/api/admin/activity", activityRouter)
app.use("/api/admin/catalogue", catalogueRouter)
app.use("/api/admin/stock", stockRouter)
app.use("/api/admin/media", mediaRouter)
app.use("/api/admin/orders", adminOrdersRouter)
app.use("/api/admin/enquiries", adminEnquiriesRouter)
app.use("/api/admin/customers", adminCustomersRouter)
app.use("/api/admin/content", contentRouter)
app.use("/api/content", contentRouter)
app.use("/api/admin/settings", settingsRouter)
app.use("/api/settings", settingsRouter)
app.use("/api/admin/seo", seoRouter)
app.use("/api/seo", seoRouter)
app.use("/api/admin/analytics", analyticsRouter)
app.use("/api/analytics", analyticsRouter)
app.use("/api/orders", ordersRouter)
app.use("/api/products", productsRouter)
app.use("/api/trade", tradeRouter)
app.use("/api/consultations", consultationsRouter)
app.use("/api/admin", adminRouter)

// In production, serve the compiled Vite frontend from dist/
if (process.env.NODE_ENV === "production") {
  const distPath = path.join(process.cwd(), "dist")
  app.use(express.static(distPath))
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api") || req.path.startsWith("/assets/uploads")) {
      return next()
    }
    res.sendFile(path.join(distPath, "index.html"))
  })
}

// Error handling middleware
app.use(
  (
    err: any,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    console.error("Unhandled error:", err)
    res.status(500).json({ error: err.message || "Internal server error" })
  },
)

const HOST = process.env.HOST || "0.0.0.0"
app.listen(Number(PORT), HOST, async () => {
  console.log(`✨ House of Mehrang API server listening at http://${HOST === "0.0.0.0" ? "localhost" : HOST}:${PORT}`)
  await seedProductsIfEmpty()
  await ensureDefaultCollections()
  await ensureInitialMediaLibrary()
  await ensureDefaultContent()
  await ensureDefaultSettings()
  await ensureDefaultSeo()
  await ensureDefaultAnalytics()
})
