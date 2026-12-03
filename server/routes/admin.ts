import { Router, Response } from "express"
import { prisma } from "../db"
import {
  AuthenticatedRequest,
  requireAuth,
  requireRole,
  logActivity,
} from "../middleware/auth"

export const adminRouter = Router()

// All admin endpoints require verified authentication
adminRouter.use(requireAuth)

// 1. Dashboard Overview Metrics
adminRouter.get("/metrics", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const now = new Date()
    const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1)
    const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)

    const [
      totalOrders,
      ordersByStatusRaw,
      paidAllTimeSum,
      paidThisMonthSum,
      newEnquiriesCount,
      lowStockProducts,
      recentOrders,
      recentEnquiriesList,
      orders30Days,
      enquiries30Days,
    ] = await Promise.all([
      prisma.order.count(),
      prisma.order.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
      prisma.order.aggregate({
        where: { status: { in: ["PAID", "PACKED", "SHIPPED", "DELIVERED"] } },
        _sum: { total: true },
      }),
      prisma.order.aggregate({
        where: {
          status: { in: ["PAID", "PACKED", "SHIPPED", "DELIVERED"] },
          createdAt: { gte: firstDayOfMonth },
        },
        _sum: { total: true },
      }),
      prisma.enquiry.count({ where: { status: "NEW" } }),
      prisma.product.findMany({
        where: {
          stockQuantity: { lte: 10 },
          status: "PUBLISHED",
        },
        select: {
          id: true,
          name: true,
          slug: true,
          stockQuantity: true,
          lowStockThreshold: true,
          image: true,
        },
        take: 6,
      }),
      prisma.order.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
        include: { items: true },
      }),
      prisma.enquiry.findMany({
        orderBy: { createdAt: "desc" },
        take: 5,
      }),
      prisma.order.findMany({
        where: { createdAt: { gte: thirtyDaysAgo } },
        select: { createdAt: true, total: true, status: true },
      }),
      prisma.enquiry.findMany({
        where: { createdAt: { gte: thirtyDaysAgo } },
        select: { createdAt: true },
      }),
    ])

    // Compute orders by status object
    const ordersByStatus: Record<string, number> = {
      PENDING: 0,
      PAID: 0,
      PACKED: 0,
      SHIPPED: 0,
      DELIVERED: 0,
      CANCELLED: 0,
    }
    for (const group of ordersByStatusRaw) {
      ordersByStatus[group.status] = group._count._all
    }

    // Build 30-day timeline chart data
    const chartMap = new Map<string, { date: string; orders: number; enquiries: number }>()
    for (let i = 29; i >= 0; i--) {
      const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000)
      const key = d.toISOString().split("T")[0]
      const label = d.toLocaleDateString("en-IN", { month: "short", day: "numeric" })
      chartMap.set(key, { date: label, orders: 0, enquiries: 0 })
    }

    for (const ord of orders30Days) {
      const key = ord.createdAt.toISOString().split("T")[0]
      if (chartMap.has(key)) {
        chartMap.get(key)!.orders += 1
      }
    }

    for (const enq of enquiries30Days) {
      const key = enq.createdAt.toISOString().split("T")[0]
      if (chartMap.has(key)) {
        chartMap.get(key)!.enquiries += 1
      }
    }

    const chartData = Array.from(chartMap.values())

    return res.json({
      revenueAllTime: paidAllTimeSum._sum.total || 0,
      revenueThisMonth: paidThisMonthSum._sum.total || 0,
      totalOrders,
      ordersByStatus,
      newEnquiriesCount,
      lowStockCount: lowStockProducts.length,
      chartData,
      recentOrders,
      recentEnquiries: recentEnquiriesList.map((e) => ({
        id: e.id,
        type: e.type.replace("_", " "),
        name: e.name,
        detail: e.companyName ? `${e.companyName} (${e.tradeRole || ""})` : (e.subject || e.artworkName || "Enquiry"),
        status: e.status,
        createdAt: e.createdAt,
      })),
      lowStockItems: lowStockProducts,
    })
  } catch (error: any) {
    console.error("Metrics error:", error)
    return res.status(500).json({ error: error.message || "Failed to fetch metrics." })
  }
})

// 2. Orders Management (OWNER, MANAGER, STAFF)
adminRouter.get(
  "/orders",
  requireRole(["OWNER", "MANAGER", "STAFF"]),
  async (_req: AuthenticatedRequest, res: Response) => {
    try {
      const orders = await prisma.order.findMany({
        orderBy: { createdAt: "desc" },
        include: { items: true },
      })
      return res.json(orders)
    } catch (error: any) {
      return res.status(500).json({ error: "Failed to fetch orders." })
    }
  }
)

adminRouter.patch(
  "/orders/:id/status",
  requireRole(["OWNER", "MANAGER", "STAFF"]),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params
      const { status, courierName, trackingNumber, internalNotes } = req.body

      const validStatuses = ["PENDING", "PAID", "PACKED", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"]
      if (status && !validStatuses.includes(status)) {
        return res.status(400).json({ error: `Invalid status. Valid: ${validStatuses.join(", ")}` })
      }

      const existing = await prisma.order.findUnique({ where: { id } })
      if (!existing) {
        return res.status(404).json({ error: "Order not found." })
      }

      const data: any = {}
      if (status) data.status = status
      if (courierName !== undefined) data.courierName = courierName
      if (trackingNumber !== undefined) data.trackingNumber = trackingNumber
      if (internalNotes !== undefined) data.internalNotes = internalNotes

      const updated = await prisma.order.update({
        where: { id },
        data,
        include: { items: true },
      })

      await logActivity(req, {
        action: "ORDER_STATUS_UPDATE",
        entityType: "Order",
        entityId: id,
        details: {
          orderNumber: existing.orderNumber,
          oldStatus: existing.status,
          newStatus: status || existing.status,
          trackingNumber,
        },
      })

      return res.json({ success: true, order: updated })
    } catch (error: any) {
      return res.status(500).json({ error: "Failed to update order status." })
    }
  }
)

// 3. Products Management (OWNER, MANAGER)
adminRouter.get(
  "/products",
  requireRole(["OWNER", "MANAGER"]),
  async (_req: AuthenticatedRequest, res: Response) => {
    try {
      const products = await prisma.product.findMany({
        where: { deletedAt: null },
        orderBy: { createdAt: "asc" },
      })
      return res.json(products)
    } catch (error: any) {
      return res.status(500).json({ error: "Failed to fetch products." })
    }
  }
)

adminRouter.patch(
  "/products/:id",
  requireRole(["OWNER", "MANAGER"]),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params
      const { price, inStock, description, name, stockQuantity } = req.body

      const existing = await prisma.product.findUnique({ where: { id } })
      if (!existing) return res.status(404).json({ error: "Product not found." })

      const data: any = {}
      if (price !== undefined) data.price = Number(price)
      if (inStock !== undefined) data.inStock = Boolean(inStock)
      if (stockQuantity !== undefined) data.stockQuantity = Number(stockQuantity)
      if (description !== undefined) data.description = description
      if (name !== undefined) data.name = name

      const updated = await prisma.product.update({
        where: { id },
        data,
      })

      await logActivity(req, {
        action: "PRODUCT_UPDATE",
        entityType: "Product",
        entityId: id,
        details: { productName: existing.name, changes: data },
      })

      return res.json(updated)
    } catch (error: any) {
      return res.status(500).json({ error: "Failed to update product." })
    }
  }
)

// 4. Trade Programme Applications (OWNER, MANAGER, STAFF)
adminRouter.get(
  "/trade",
  requireRole(["OWNER", "MANAGER", "STAFF"]),
  async (_req: AuthenticatedRequest, res: Response) => {
    try {
      const applications = await prisma.tradeApplication.findMany({
        orderBy: { createdAt: "desc" },
      })
      return res.json(applications)
    } catch (error: any) {
      return res.status(500).json({ error: "Failed to fetch trade applications." })
    }
  }
)

adminRouter.patch(
  "/trade/:id",
  requireRole(["OWNER", "MANAGER", "STAFF"]),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params
      const { status } = req.body
      const updated = await prisma.tradeApplication.update({
        where: { id },
        data: { status },
      })

      await logActivity(req, {
        action: "TRADE_STATUS_UPDATE",
        entityType: "TradeApplication",
        entityId: id,
        details: { applicantName: updated.fullName, status },
      })

      return res.json(updated)
    } catch (error: any) {
      return res.status(500).json({ error: "Failed to update trade application." })
    }
  }
)

// 5. Consultations (OWNER, MANAGER, STAFF)
adminRouter.get(
  "/consultations",
  requireRole(["OWNER", "MANAGER", "STAFF"]),
  async (_req: AuthenticatedRequest, res: Response) => {
    try {
      const consultations = await prisma.consultation.findMany({
        orderBy: { createdAt: "desc" },
      })
      return res.json(consultations)
    } catch (error: any) {
      return res.status(500).json({ error: "Failed to fetch consultations." })
    }
  }
)

adminRouter.patch(
  "/consultations/:id",
  requireRole(["OWNER", "MANAGER", "STAFF"]),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const { id } = req.params
      const { status } = req.body
      const updated = await prisma.consultation.update({
        where: { id },
        data: { status },
      })

      await logActivity(req, {
        action: "CONSULTATION_STATUS_UPDATE",
        entityType: "Consultation",
        entityId: id,
        details: { clientName: updated.name, status },
      })

      return res.json(updated)
    } catch (error: any) {
      return res.status(500).json({ error: "Failed to update consultation." })
    }
  }
)

// 6. Site & Media Settings (OWNER, MANAGER)
adminRouter.get(
  "/settings",
  requireRole(["OWNER", "MANAGER"]),
  async (_req: AuthenticatedRequest, res: Response) => {
    try {
      const settings = await prisma.siteSetting.findMany()
      const map = settings.reduce((acc, curr) => {
        acc[curr.key] = curr.value
        return acc
      }, {} as Record<string, string>)
      return res.json(map)
    } catch (error: any) {
      return res.status(500).json({ error: "Failed to fetch settings." })
    }
  }
)

adminRouter.post(
  "/settings",
  requireRole(["OWNER", "MANAGER"]),
  async (req: AuthenticatedRequest, res: Response) => {
    try {
      const settings: Record<string, string> = req.body
      for (const [key, value] of Object.entries(settings)) {
        await prisma.siteSetting.upsert({
          where: { key },
          update: { value: String(value) },
          create: { key, value: String(value) },
        })
      }

      await logActivity(req, {
        action: "SETTINGS_UPDATE",
        entityType: "Setting",
        details: { keys: Object.keys(settings) },
      })

      return res.json({ success: true, message: "Settings updated successfully." })
    } catch (error: any) {
      return res.status(500).json({ error: "Failed to save settings." })
    }
  }
)
