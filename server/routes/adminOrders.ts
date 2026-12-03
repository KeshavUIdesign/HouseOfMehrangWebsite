import { Router, Request, Response } from "express"
import { prisma } from "../db"
import { requireAuth, requireRole, logActivity, AuthRequest } from "../middleware/auth"

export const adminOrdersRouter = Router()

// Handover readiness: Demo order seeding disabled. Real orders created through checkout.
export async function ensureDefaultOrders() {}


// -----------------------------------------------------------------------------
// 1. LIST ORDERS (Search, Status filters, Date filters, Pagination)
// -----------------------------------------------------------------------------
adminOrdersRouter.get("/", requireAuth, requireRole(["OWNER", "MANAGER", "STAFF"]), async (req: Request, res: Response) => {
  try {
    const {
      search,
      status,
      dateFrom,
      dateTo,
      page = "1",
      limit = "15",
      sortBy = "createdAt",
      sortOrder = "desc",
    } = req.query

    const pageNum = Math.max(1, parseInt(String(page)) || 1)
    const take = Math.min(100, Math.max(1, parseInt(String(limit)) || 15))
    const skip = (pageNum - 1) * take

    const where: any = {}

    if (status && status !== "ALL") {
      where.status = String(status)
    }

    if (search && String(search).trim()) {
      const q = String(search).trim()
      where.OR = [
        { orderNumber: { contains: q, mode: "insensitive" } },
        { customerName: { contains: q, mode: "insensitive" } },
        { customerEmail: { contains: q, mode: "insensitive" } },
        { customerPhone: { contains: q, mode: "insensitive" } },
        { razorpayPaymentId: { contains: q, mode: "insensitive" } },
        { trackingNumber: { contains: q, mode: "insensitive" } },
      ]
    }

    if (dateFrom || dateTo) {
      where.createdAt = {}
      if (dateFrom) where.createdAt.gte = new Date(String(dateFrom))
      if (dateTo) where.createdAt.lte = new Date(String(dateTo))
    }

    const orderBy: any = {}
    if (sortBy === "total" || sortBy === "createdAt") {
      orderBy[String(sortBy)] = sortOrder === "asc" ? "asc" : "desc"
    } else {
      orderBy.createdAt = "desc"
    }

    const [orders, totalCount, counts] = await Promise.all([
      prisma.order.findMany({
        where,
        skip,
        take,
        orderBy,
        include: {
          items: {
            include: {
              product: {
                select: { id: true, name: true, image: true, stockQuantity: true },
              },
            },
          },
        },
      }),
      prisma.order.count({ where }),
      prisma.order.groupBy({
        by: ["status"],
        _count: { status: true },
      }),
    ])

    // Format status breakdown
    const statusCounts: Record<string, number> = {
      ALL: 0,
      PENDING: 0,
      PAID: 0,
      PACKED: 0,
      SHIPPED: 0,
      DELIVERED: 0,
      CANCELLED: 0,
      REFUNDED: 0,
    }

    let allTotal = 0
    for (const c of counts) {
      statusCounts[c.status] = c._count.status
      allTotal += c._count.status
    }
    statusCounts.ALL = allTotal

    return res.json({
      orders,
      pagination: {
        total: totalCount,
        page: pageNum,
        limit: take,
        pages: Math.ceil(totalCount / take) || 1,
      },
      counts: statusCounts,
    })
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to load orders" })
  }
})

// -----------------------------------------------------------------------------
// 2. GET ORDER DETAILS BY ID
// -----------------------------------------------------------------------------
adminOrdersRouter.get("/:id", requireAuth, requireRole(["OWNER", "MANAGER", "STAFF"]), async (req: Request, res: Response) => {
  try {
    const { id } = req.params
    const order = await prisma.order.findFirst({
      where: { OR: [{ id }, { orderNumber: id }] },
      include: {
        items: {
          include: {
            product: {
              select: { id: true, name: true, sku: true, image: true, stockQuantity: true },
            },
          },
        },
      },
    })

    if (!order) {
      return res.status(404).json({ error: "Order not found" })
    }

    return res.json(order)
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to get order details" })
  }
})

// -----------------------------------------------------------------------------
// 3. UPDATE ORDER STATUS & WORKFLOW (Pending -> Paid -> Packed -> Shipped -> Delivered / Cancelled)
// -----------------------------------------------------------------------------
adminOrdersRouter.patch("/:id/status", requireAuth, requireRole(["OWNER", "MANAGER", "STAFF"]), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    const { status, courierName, trackingNumber, note } = req.body

    const validStatuses = ["PENDING", "PAID", "PACKED", "SHIPPED", "DELIVERED", "CANCELLED", "REFUNDED"]
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({ error: "Invalid order status value" })
    }

    const order = await prisma.order.findUnique({
      where: { id },
      include: { items: true },
    })

    if (!order) {
      return res.status(404).json({ error: "Order not found" })
    }

    const oldStatus = order.status
    const updateData: any = { status }

    if (courierName !== undefined) updateData.courierName = courierName || null
    if (trackingNumber !== undefined) updateData.trackingNumber = trackingNumber || null

    if (note && String(note).trim()) {
      const existingNotes = order.internalNotes || ""
      const timestamp = new Date().toLocaleString()
      updateData.internalNotes = existingNotes
        ? `${existingNotes}\n[${timestamp} - ${req.user?.name}]: ${note.trim()}`
        : `[${timestamp} - ${req.user?.name}]: ${note.trim()}`
    }

    // AUTOMATIC STOCK ADJUSTMENT ON STATUS CHANGES
    // 1. If transitioning into PAID from PENDING: Deduct stock
    if (status === "PAID" && oldStatus === "PENDING") {
      for (const item of order.items) {
        if (item.productId && !item.isSample) {
          const prod = await prisma.product.findUnique({ where: { id: item.productId } })
          if (prod) {
            const newQty = Math.max(0, prod.stockQuantity - item.quantity)
            await prisma.product.update({
              where: { id: prod.id },
              data: {
                stockQuantity: newQty,
                inStock: newQty > 0 || prod.allowBackorder,
              },
            })
            await prisma.stockLog.create({
              data: {
                productId: prod.id,
                userId: req.user?.id,
                oldQuantity: prod.stockQuantity,
                newQuantity: newQty,
                changeAmount: -item.quantity,
                reason: "order_placed",
                notes: `Deduction for paid order #${order.orderNumber}`,
              },
            })
          }
        }
      }
    }

    // 2. If transitioning into CANCELLED or REFUNDED from PAID/PACKED/SHIPPED: Restore stock
    if ((status === "CANCELLED" || status === "REFUNDED") && (oldStatus === "PAID" || oldStatus === "PACKED")) {
      for (const item of order.items) {
        if (item.productId && !item.isSample) {
          const prod = await prisma.product.findUnique({ where: { id: item.productId } })
          if (prod) {
            const newQty = prod.stockQuantity + item.quantity
            await prisma.product.update({
              where: { id: prod.id },
              data: {
                stockQuantity: newQty,
                inStock: true,
              },
            })
            await prisma.stockLog.create({
              data: {
                productId: prod.id,
                userId: req.user?.id,
                oldQuantity: prod.stockQuantity,
                newQuantity: newQty,
                changeAmount: item.quantity,
                reason: "order_cancelled",
                notes: `Restored inventory from cancelled/refunded order #${order.orderNumber}`,
              },
            })
          }
        }
      }
    }

    const updated = await prisma.order.update({
      where: { id },
      data: updateData,
      include: { items: true },
    })

    // Log Activity
    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      userName: req.user?.name || "User",
      userRole: req.user?.role || "STAFF",
      action: "ORDER_STATUS_UPDATE",
      entityType: "Order",
      entityId: id,
      details: {
        orderNumber: order.orderNumber,
        oldStatus,
        newStatus: status,
        courierName: updateData.courierName,
        trackingNumber: updateData.trackingNumber,
      },
      req,
    })

    return res.json({
      message: `Order #${order.orderNumber} updated to ${status}`,
      order: updated,
    })
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to update order status" })
  }
})

// -----------------------------------------------------------------------------
// 4. UPDATE INTERNAL NOTES
// -----------------------------------------------------------------------------
adminOrdersRouter.patch("/:id/notes", requireAuth, requireRole(["OWNER", "MANAGER", "STAFF"]), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    const { internalNotes } = req.body

    const updated = await prisma.order.update({
      where: { id },
      data: { internalNotes: internalNotes || null },
    })

    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      userName: req.user?.name || "User",
      userRole: req.user?.role || "STAFF",
      action: "ORDER_NOTES_UPDATE",
      entityType: "Order",
      entityId: id,
      details: { internalNotes },
      req,
    })

    return res.json(updated)
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to update notes" })
  }
})

// -----------------------------------------------------------------------------
// 5. GET GST TAX INVOICE & PACKING SLIP DATA
// -----------------------------------------------------------------------------
adminOrdersRouter.get("/:id/invoice", requireAuth, requireRole(["OWNER", "MANAGER", "STAFF"]), async (req: Request, res: Response) => {
  try {
    const { id } = req.params
    const order = await prisma.order.findFirst({
      where: { OR: [{ id }, { orderNumber: id }] },
      include: { items: true },
    })

    if (!order) {
      return res.status(404).json({ error: "Order not found" })
    }

    // Studio details
    const studioDetails = {
      brandName: "House of Mehrang",
      legalEntity: "Mehrang Luxury Design Studios LLP",
      gstin: "27AABCM9182C1ZP",
      pan: "AABCM9182C",
      state: "Maharashtra (27)",
      address: "Studio 4, Kala Ghoda Arts Quarter, Fort, Mumbai 400001, Maharashtra, India",
      email: "concierge@houseofmehrang.com",
      phone: "+91 22 2849 1100",
      whatsapp: "+91 98200 11990",
    }

    // Tax calculation: 18% GST (9% CGST + 9% SGST for MH, or 18% IGST for interstate)
    const shippingAddress = order.shippingAddress as any
    const isMaharashtra = (shippingAddress?.state || "").toLowerCase().includes("maharashtra")
    const subtotalExcludingTax = Number((order.subtotal / 1.18).toFixed(2))
    const totalGst = Number((order.subtotal - subtotalExcludingTax).toFixed(2))

    let taxBreakdown = {}
    if (isMaharashtra) {
      taxBreakdown = {
        type: "INTRASTATE",
        cgstRate: "9%",
        cgstAmount: Number((totalGst / 2).toFixed(2)),
        sgstRate: "9%",
        sgstAmount: Number((totalGst / 2).toFixed(2)),
        igstRate: "0%",
        igstAmount: 0,
      }
    } else {
      taxBreakdown = {
        type: "INTERSTATE",
        cgstRate: "0%",
        cgstAmount: 0,
        sgstRate: "0%",
        sgstAmount: 0,
        igstRate: "18%",
        igstAmount: totalGst,
      }
    }

    return res.json({
      invoiceNumber: `INV-${order.orderNumber}`,
      invoiceDate: order.createdAt,
      order,
      studio: studioDetails,
      taxBreakdown,
      hsnCode: "48142000", // Standard HSN code for Wallpaper and similar wall coverings
    })
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to generate invoice data" })
  }
})

// -----------------------------------------------------------------------------
// 6. EXPORT ORDERS TO CSV
// -----------------------------------------------------------------------------
adminOrdersRouter.get("/export-csv", requireAuth, requireRole(["OWNER", "MANAGER", "STAFF"]), async (_req: Request, res: Response) => {
  try {
    const orders = await prisma.order.findMany({
      orderBy: { createdAt: "desc" },
      include: { items: true },
    })

    const headers = [
      "Order Number",
      "Order Date",
      "Customer Name",
      "Customer Email",
      "Customer Phone",
      "City",
      "State",
      "Status",
      "Subtotal (INR)",
      "Shipping Fee (INR)",
      "Total Amount (INR)",
      "Payment ID",
      "Courier",
      "Tracking Number",
      "Items Count",
      "Items Summary",
    ]

    const rows = orders.map((o) => {
      const addr = (o.shippingAddress as any) || {}
      const itemsSummary = o.items.map((i) => `${i.productName} x${i.quantity}`).join("; ")

      return [
        `"${o.orderNumber}"`,
        `"${new Date(o.createdAt).toISOString().slice(0, 10)}"`,
        `"${o.customerName.replace(/"/g, '""')}"`,
        `"${o.customerEmail}"`,
        `"${o.customerPhone}"`,
        `"${addr.city || ""}"`,
        `"${addr.state || ""}"`,
        `"${o.status}"`,
        o.subtotal,
        o.shippingFee,
        o.total,
        `"${o.razorpayPaymentId || ""}"`,
        `"${o.courierName || ""}"`,
        `"${o.trackingNumber || ""}"`,
        o.items.length,
        `"${itemsSummary.replace(/"/g, '""')}"`,
      ]
    })

    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n")

    res.setHeader("Content-Type", "text/csv")
    res.setHeader("Content-Disposition", `attachment; filename=house-of-mehrang-orders-${new Date().toISOString().slice(0, 10)}.csv`)
    return res.send(csv)
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to export orders CSV" })
  }
})
