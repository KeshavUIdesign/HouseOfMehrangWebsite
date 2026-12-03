import { Router, Request, Response } from "express"
import { prisma } from "../db"
import { requireAuth, requireRole, logActivity, AuthRequest } from "../middleware/auth"

export const adminCustomersRouter = Router()

// In-memory or fallback notes map for customers
const customerNotesCache: Record<string, string> = {}

// -----------------------------------------------------------------------------
// 1. LIST CUSTOMERS (Aggregated from User, Order, and Enquiry)
// -----------------------------------------------------------------------------
adminCustomersRouter.get("/", requireAuth, requireRole(["OWNER", "MANAGER", "STAFF"]), async (req: Request, res: Response) => {
  try {
    const { search, sortBy = "recent", page = "1", limit = "20" } = req.query
    const pageNum = Math.max(1, parseInt(String(page)) || 1)
    const take = Math.min(100, Math.max(1, parseInt(String(limit)) || 20))
    const skip = (pageNum - 1) * take

    const [orders, enquiries, users] = await Promise.all([
      prisma.order.findMany({
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          orderNumber: true,
          customerName: true,
          customerEmail: true,
          customerPhone: true,
          shippingAddress: true,
          total: true,
          status: true,
          createdAt: true,
        },
      }),
      prisma.enquiry.findMany({
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          city: true,
          createdAt: true,
        },
      }),
      prisma.user.findMany({
        where: { role: "CUSTOMER" },
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          createdAt: true,
        },
      }),
    ])

    // Aggregate by normalized email
    const customerMap = new Map<string, any>()

    // 1. Process Orders
    for (const o of orders) {
      const email = o.customerEmail.toLowerCase().trim()
      const addr = (o.shippingAddress as any) || {}

      if (!customerMap.has(email)) {
        customerMap.set(email, {
          email,
          name: o.customerName,
          phone: o.customerPhone,
          city: addr.city || "Mumbai",
          state: addr.state || "Maharashtra",
          ordersCount: 0,
          totalSpend: 0,
          enquiriesCount: 0,
          firstSeen: o.createdAt,
          lastActive: o.createdAt,
          isRegisteredUser: false,
          notes: customerNotesCache[email] || "",
        })
      }

      const c = customerMap.get(email)
      c.ordersCount += 1
      if (o.status !== "CANCELLED" && o.status !== "REFUNDED") {
        c.totalSpend += o.total
      }
      if (new Date(o.createdAt) > new Date(c.lastActive)) {
        c.lastActive = o.createdAt
      }
      if (new Date(o.createdAt) < new Date(c.firstSeen)) {
        c.firstSeen = o.createdAt
      }
    }

    // 2. Process Enquiries
    for (const e of enquiries) {
      const email = e.email.toLowerCase().trim()
      if (!customerMap.has(email)) {
        customerMap.set(email, {
          email,
          name: e.name,
          phone: e.phone,
          city: e.city || "Mumbai",
          state: "Maharashtra",
          ordersCount: 0,
          totalSpend: 0,
          enquiriesCount: 0,
          firstSeen: e.createdAt,
          lastActive: e.createdAt,
          isRegisteredUser: false,
          notes: customerNotesCache[email] || "",
        })
      }

      const c = customerMap.get(email)
      c.enquiriesCount += 1
      if (new Date(e.createdAt) > new Date(c.lastActive)) {
        c.lastActive = e.createdAt
      }
    }

    // 3. Process Registered Users
    for (const u of users) {
      const email = u.email.toLowerCase().trim()
      if (!customerMap.has(email)) {
        customerMap.set(email, {
          email,
          name: u.name,
          phone: u.phone || "",
          city: "Mumbai",
          state: "Maharashtra",
          ordersCount: 0,
          totalSpend: 0,
          enquiriesCount: 0,
          firstSeen: u.createdAt,
          lastActive: u.createdAt,
          isRegisteredUser: true,
          notes: customerNotesCache[email] || "",
        })
      } else {
        customerMap.get(email).isRegisteredUser = true
      }
    }

    let customerList = Array.from(customerMap.values())

    // Search filter
    if (search && String(search).trim()) {
      const q = String(search).trim().toLowerCase()
      customerList = customerList.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q)
      )
    }

    // Sort
    if (sortBy === "spend") {
      customerList.sort((a, b) => b.totalSpend - a.totalSpend)
    } else if (sortBy === "orders") {
      customerList.sort((a, b) => b.ordersCount - a.ordersCount)
    } else {
      customerList.sort((a, b) => new Date(b.lastActive).getTime() - new Date(a.lastActive).getTime())
    }

    const totalCount = customerList.length
    const paginated = customerList.slice(skip, skip + take)

    // Summary metrics
    const totalRevenueFromCustomers = customerList.reduce((sum, c) => sum + c.totalSpend, 0)
    const repeatBuyersCount = customerList.filter((c) => c.ordersCount > 1).length

    return res.json({
      customers: paginated,
      pagination: {
        total: totalCount,
        page: pageNum,
        limit: take,
        pages: Math.ceil(totalCount / take) || 1,
      },
      metrics: {
        totalCustomers: totalCount,
        repeatBuyersCount,
        totalRevenueFromCustomers,
      },
    })
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to load customers" })
  }
})

// -----------------------------------------------------------------------------
// 2. GET CUSTOMER 360 PROFILE (Profile, Orders History, Enquiries History)
// -----------------------------------------------------------------------------
adminCustomersRouter.get("/:email", requireAuth, requireRole(["OWNER", "MANAGER", "STAFF"]), async (req: Request, res: Response) => {
  try {
    const email = decodeURIComponent(req.params.email).toLowerCase().trim()

    const [orders, enquiries, user] = await Promise.all([
      prisma.order.findMany({
        where: { customerEmail: { equals: email, mode: "insensitive" } },
        orderBy: { createdAt: "desc" },
        include: { items: true },
      }),
      prisma.enquiry.findMany({
        where: { email: { equals: email, mode: "insensitive" } },
        orderBy: { createdAt: "desc" },
      }),
      prisma.user.findFirst({
        where: { email: { equals: email, mode: "insensitive" } },
        include: { addresses: true },
      }),
    ])

    if (orders.length === 0 && enquiries.length === 0 && !user) {
      return res.status(404).json({ error: "Customer not found" })
    }

    const firstOrder = orders[0]
    const firstEnquiry = enquiries[0]
    const shippingAddress = firstOrder?.shippingAddress || user?.addresses[0] || null

    const profile = {
      name: user?.name || firstOrder?.customerName || firstEnquiry?.name || "Customer",
      email,
      phone: user?.phone || firstOrder?.customerPhone || firstEnquiry?.phone || "",
      address: shippingAddress,
      isRegisteredUser: Boolean(user),
      notes: customerNotesCache[email] || "",
      totalSpend: orders
        .filter((o) => o.status !== "CANCELLED" && o.status !== "REFUNDED")
        .reduce((sum, o) => sum + o.total, 0),
      orders,
      enquiries,
    }

    return res.json(profile)
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to get customer profile" })
  }
})

// -----------------------------------------------------------------------------
// 3. UPDATE CUSTOMER NOTES
// -----------------------------------------------------------------------------
adminCustomersRouter.patch("/:email/notes", requireAuth, requireRole(["OWNER", "MANAGER", "STAFF"]), async (req: AuthRequest, res: Response) => {
  try {
    const email = decodeURIComponent(req.params.email).toLowerCase().trim()
    const { notes } = req.body

    customerNotesCache[email] = String(notes || "").trim()

    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      userName: req.user?.name || "User",
      userRole: req.user?.role || "STAFF",
      action: "CUSTOMER_NOTES_UPDATE",
      entityType: "Customer",
      details: { email, notes },
      req,
    })

    return res.json({ message: "Customer notes updated", notes: customerNotesCache[email] })
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to update notes" })
  }
})

// -----------------------------------------------------------------------------
// 4. DPDP ACT PRIVACY COMPLIANT "DELETE-MY-DATA"
// -----------------------------------------------------------------------------
adminCustomersRouter.delete("/:email/privacy-delete", requireAuth, requireRole(["OWNER"]), async (req: AuthRequest, res: Response) => {
  try {
    const email = decodeURIComponent(req.params.email).toLowerCase().trim()

    // 1. Anonymize PII in past orders (preserving sums and items for GST legal accounting)
    const anonymizedEmail = `redacted-${Date.now().toString().slice(-6)}@privacy.local`
    await prisma.order.updateMany({
      where: { customerEmail: { equals: email, mode: "insensitive" } },
      data: {
        customerName: "[DPDP Redacted Customer]",
        customerEmail: anonymizedEmail,
        customerPhone: "+91 00000 00000",
        shippingAddress: { city: "Redacted", country: "India" },
        billingAddress: { city: "Redacted", country: "India" },
        internalNotes: "[Customer requested data erasure under Digital Personal Data Protection Act]",
      },
    })

    // 2. Delete non-financial enquiries
    await prisma.enquiry.deleteMany({
      where: { email: { equals: email, mode: "insensitive" } },
    })

    // 3. Deactivate or delete registered User account
    await prisma.user.deleteMany({
      where: { email: { equals: email, mode: "insensitive" }, role: "CUSTOMER" },
    })

    delete customerNotesCache[email]

    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      userName: req.user?.name || "Owner",
      userRole: "OWNER",
      action: "CUSTOMER_DATA_ERASURE_DPDP",
      entityType: "Customer",
      details: { targetEmail: email, reason: "Customer privacy erasure request under DPDP Act" },
      req,
    })

    return res.json({
      message: `Customer personal data for ${email} has been erased in full compliance with the DPDP Act. Accounting records preserved with anonymized credentials.`,
    })
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to erase customer data" })
  }
})

// -----------------------------------------------------------------------------
// 5. EXPORT CUSTOMERS TO CSV
// -----------------------------------------------------------------------------
adminCustomersRouter.get("/export-csv", requireAuth, requireRole(["OWNER", "MANAGER", "STAFF"]), async (_req: Request, res: Response) => {
  try {
    const orders = await prisma.order.findMany({
      select: {
        customerName: true,
        customerEmail: true,
        customerPhone: true,
        shippingAddress: true,
        total: true,
        status: true,
        createdAt: true,
      },
    })

    const customerMap = new Map<string, any>()
    for (const o of orders) {
      const email = o.customerEmail.toLowerCase().trim()
      const addr = (o.shippingAddress as any) || {}

      if (!customerMap.has(email)) {
        customerMap.set(email, {
          email,
          name: o.customerName,
          phone: o.customerPhone,
          city: addr.city || "",
          state: addr.state || "",
          ordersCount: 0,
          totalSpend: 0,
          lastActive: o.createdAt,
        })
      }

      const c = customerMap.get(email)
      c.ordersCount += 1
      if (o.status !== "CANCELLED" && o.status !== "REFUNDED") {
        c.totalSpend += o.total
      }
      if (new Date(o.createdAt) > new Date(c.lastActive)) {
        c.lastActive = o.createdAt
      }
    }

    const headers = [
      "Customer Name",
      "Email Address",
      "Phone Number",
      "City",
      "State",
      "Total Orders",
      "Total Spend (INR)",
      "Last Order Date",
    ]

    const rows = Array.from(customerMap.values()).map((c) => [
      `"${c.name.replace(/"/g, '""')}"`,
      `"${c.email}"`,
      `"${c.phone}"`,
      `"${c.city}"`,
      `"${c.state}"`,
      c.ordersCount,
      c.totalSpend,
      `"${new Date(c.lastActive).toISOString().slice(0, 10)}"`,
    ])

    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n")

    res.setHeader("Content-Type", "text/csv")
    res.setHeader("Content-Disposition", `attachment; filename=house-of-mehrang-customers-${new Date().toISOString().slice(0, 10)}.csv`)
    return res.send(csv)
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to export customers CSV" })
  }
})
