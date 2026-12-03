import { Router, Request, Response } from "express"
import { prisma } from "../db"
import { requireAuth, requireRole, logActivity, AuthRequest } from "../middleware/auth"

export const stockRouter = Router()

// Valid reasons for stock adjustment
export const STOCK_REASONS: Record<string, string> = {
  received_stock: "Received New Stock",
  damaged: "Damaged / Defective Stock Written Off",
  correction: "Inventory Count Correction",
  return: "Customer Return Restocked",
  order_placed: "Customer Order Deduction",
  order_cancelled: "Cancelled Order Restocked",
  manual: "Manual Adjustment",
}

// -----------------------------------------------------------------------------
// 1. STOCK LIST & INVENTORY STATUS
// -----------------------------------------------------------------------------
stockRouter.get("/", requireAuth, requireRole(["OWNER", "MANAGER", "STAFF"]), async (req: Request, res: Response) => {
  try {
    const { search, status, collection, page = "1", limit = "20" } = req.query
    const pageNum = Math.max(1, parseInt(String(page)) || 1)
    const take = Math.min(100, Math.max(1, parseInt(String(limit)) || 20))
    const skip = (pageNum - 1) * take

    const where: any = { deletedAt: null }

    if (collection && collection !== "ALL") {
      where.collection = String(collection)
    }

    if (search && String(search).trim()) {
      const q = String(search).trim()
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { sku: { contains: q, mode: "insensitive" } },
      ]
    }

    // Load all active products to calculate stock statuses and summaries
    const allProducts = await prisma.product.findMany({
      where,
      orderBy: { stockQuantity: "asc" },
      include: {
        stockLogs: {
          take: 1,
          orderBy: { createdAt: "desc" },
          include: { user: { select: { name: true, email: true } } },
        },
      },
    })

    // Compute stock state for each product
    const items = allProducts.map((p) => {
      let stockStatus: "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK" = "IN_STOCK"
      if (p.stockQuantity <= 0) {
        stockStatus = "OUT_OF_STOCK"
      } else if (p.stockQuantity <= p.lowStockThreshold) {
        stockStatus = "LOW_STOCK"
      }

      return {
        ...p,
        stockStatus,
        lastAdjustment: p.stockLogs[0] || null,
      }
    })

    // Summary counts
    const outOfStockCount = items.filter((i) => i.stockStatus === "OUT_OF_STOCK").length
    const lowStockCount = items.filter((i) => i.stockStatus === "LOW_STOCK").length
    const inStockCount = items.filter((i) => i.stockStatus === "IN_STOCK").length
    const totalInventoryUnits = items.reduce((sum, i) => sum + i.stockQuantity, 0)

    // Filter by requested status if provided
    let filteredItems = items
    if (status === "LOW_STOCK") {
      filteredItems = items.filter((i) => i.stockStatus === "LOW_STOCK")
    } else if (status === "OUT_OF_STOCK") {
      filteredItems = items.filter((i) => i.stockStatus === "OUT_OF_STOCK")
    } else if (status === "IN_STOCK") {
      filteredItems = items.filter((i) => i.stockStatus === "IN_STOCK")
    }

    const paginated = filteredItems.slice(skip, skip + take)

    return res.json({
      items: paginated,
      pagination: {
        total: filteredItems.length,
        page: pageNum,
        limit: take,
        pages: Math.ceil(filteredItems.length / take) || 1,
      },
      metrics: {
        totalProducts: items.length,
        totalInventoryUnits,
        inStockCount,
        lowStockCount,
        outOfStockCount,
      },
    })
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to load stock inventory" })
  }
})

// -----------------------------------------------------------------------------
// 2. QUICK ADJUST STOCK (+/-, or exact quantity with required reason)
// -----------------------------------------------------------------------------
stockRouter.post("/:productId/adjust", requireAuth, requireRole(["OWNER", "MANAGER"]), async (req: AuthRequest, res: Response) => {
  try {
    const { productId } = req.params
    const { type, amount, reason, notes } = req.body

    if (!type || (type !== "ADJUST" && type !== "SET")) {
      return res.status(400).json({ error: "Type must be either 'ADJUST' (+/-) or 'SET' (exact quantity)" })
    }

    if (amount === undefined || isNaN(Number(amount))) {
      return res.status(400).json({ error: "A valid numeric amount is required" })
    }

    if (!reason || !String(reason).trim()) {
      return res.status(400).json({ error: "A reason is mandatory for all stock adjustments" })
    }

    const product = await prisma.product.findUnique({ where: { id: productId } })
    if (!product) {
      return res.status(404).json({ error: "Product not found" })
    }

    const oldQuantity = product.stockQuantity
    let newQuantity = 0

    if (type === "ADJUST") {
      newQuantity = Math.max(0, oldQuantity + Number(amount))
    } else {
      newQuantity = Math.max(0, Number(amount))
    }

    const changeAmount = newQuantity - oldQuantity

    // Update product stock and status
    const updated = await prisma.product.update({
      where: { id: productId },
      data: {
        stockQuantity: newQuantity,
        inStock: newQuantity > 0 || product.allowBackorder,
      },
    })

    // Create StockLog audit entry
    const stockLog = await prisma.stockLog.create({
      data: {
        productId,
        userId: req.user?.id,
        oldQuantity,
        newQuantity,
        changeAmount,
        reason: String(reason).trim(),
        notes: notes ? String(notes).trim() : null,
      },
    })

    // Log Activity
    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      userName: req.user?.name || "User",
      userRole: req.user?.role || "OWNER",
      action: "STOCK_ADJUSTMENT",
      entityType: "Product",
      entityId: productId,
      details: {
        productName: product.name,
        sku: product.sku,
        oldQuantity,
        newQuantity,
        changeAmount,
        reason,
        notes,
      },
      req,
    })

    return res.json({
      message: "Stock adjusted successfully",
      product: updated,
      log: stockLog,
    })
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to adjust stock" })
  }
})

// -----------------------------------------------------------------------------
// 3. STOCK HISTORY LOGS
// -----------------------------------------------------------------------------
stockRouter.get("/logs", requireAuth, requireRole(["OWNER", "MANAGER", "STAFF"]), async (req: Request, res: Response) => {
  try {
    const { productId, reason, search, page = "1", limit = "20" } = req.query
    const pageNum = Math.max(1, parseInt(String(page)) || 1)
    const take = Math.min(100, Math.max(1, parseInt(String(limit)) || 20))
    const skip = (pageNum - 1) * take

    const where: any = {}

    if (productId) {
      where.productId = String(productId)
    }

    if (reason && reason !== "ALL") {
      where.reason = String(reason)
    }

    if (search && String(search).trim()) {
      const q = String(search).trim()
      where.OR = [
        { product: { name: { contains: q, mode: "insensitive" } } },
        { product: { sku: { contains: q, mode: "insensitive" } } },
        { notes: { contains: q, mode: "insensitive" } },
      ]
    }

    const [logs, total] = await Promise.all([
      prisma.stockLog.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: "desc" },
        include: {
          product: { select: { id: true, name: true, sku: true, image: true, stockQuantity: true } },
          user: { select: { id: true, name: true, email: true, role: true } },
        },
      }),
      prisma.stockLog.count({ where }),
    ])

    return res.json({
      logs,
      pagination: {
        total,
        page: pageNum,
        limit: take,
        pages: Math.ceil(total / take) || 1,
      },
    })
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to load stock history logs" })
  }
})

// -----------------------------------------------------------------------------
// 4. EXPORT STOCK CSV
// -----------------------------------------------------------------------------
stockRouter.get("/export-csv", requireAuth, requireRole(["OWNER", "MANAGER", "STAFF"]), async (_req: Request, res: Response) => {
  try {
    const products = await prisma.product.findMany({
      where: { deletedAt: null },
      orderBy: { stockQuantity: "asc" },
    })

    const headers = [
      "SKU",
      "Product Name",
      "Collection",
      "Type",
      "Current Stock",
      "Low Stock Threshold",
      "Status",
      "Backorders Allowed",
      "Sample Price (INR)",
      "Roll Price (INR)",
    ]

    const rows = products.map((p) => {
      let status = "In Stock"
      if (p.stockQuantity <= 0) status = "Out of Stock"
      else if (p.stockQuantity <= p.lowStockThreshold) status = "Low Stock"

      return [
        `"${p.sku || ""}"`,
        `"${p.name.replace(/"/g, '""')}"`,
        `"${p.collection}"`,
        `"${p.type}"`,
        p.stockQuantity,
        p.lowStockThreshold,
        `"${status}"`,
        p.allowBackorder ? "YES" : "NO",
        p.samplePrice,
        p.rollPrice || "",
      ]
    })

    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n")

    res.setHeader("Content-Type", "text/csv")
    res.setHeader("Content-Disposition", `attachment; filename=house-of-mehrang-stock-${new Date().toISOString().slice(0, 10)}.csv`)
    return res.send(csv)
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to export stock CSV" })
  }
})
