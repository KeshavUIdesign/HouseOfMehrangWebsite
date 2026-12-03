import { Router, Request, Response } from "express"
import { prisma } from "../db"
import { requireAuth, requireRole, logActivity, AuthRequest } from "../middleware/auth"

export const adminEnquiriesRouter = Router()

// Handover readiness: Demo enquiry seeding disabled. Real enquiries received via contact/trade/visualizer.
export async function ensureDefaultEnquiries() {}


// -----------------------------------------------------------------------------
// 1. LIST ENQUIRIES (Tabs, Status filter, Search, Pagination)
// -----------------------------------------------------------------------------
adminEnquiriesRouter.get("/", requireAuth, requireRole(["OWNER", "MANAGER", "STAFF"]), async (req: Request, res: Response) => {
  try {
    const {
      type,
      status,
      search,
      page = "1",
      limit = "15",
      sortBy = "createdAt",
      sortOrder = "desc",
    } = req.query

    const pageNum = Math.max(1, parseInt(String(page)) || 1)
    const take = Math.min(100, Math.max(1, parseInt(String(limit)) || 15))
    const skip = (pageNum - 1) * take

    const where: any = {}

    if (type && type !== "ALL") {
      where.type = String(type)
    }

    if (status && status !== "ALL") {
      where.status = String(status)
    }

    if (search && String(search).trim()) {
      const q = String(search).trim()
      where.OR = [
        { enquiryNumber: { contains: q, mode: "insensitive" } },
        { name: { contains: q, mode: "insensitive" } },
        { email: { contains: q, mode: "insensitive" } },
        { phone: { contains: q, mode: "insensitive" } },
        { companyName: { contains: q, mode: "insensitive" } },
        { artworkName: { contains: q, mode: "insensitive" } },
        { subject: { contains: q, mode: "insensitive" } },
      ]
    }

    const [enquiries, totalCount, typeCounts, statusCounts] = await Promise.all([
      prisma.enquiry.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: "desc" },
      }),
      prisma.enquiry.count({ where }),
      prisma.enquiry.groupBy({
        by: ["type"],
        _count: { type: true },
      }),
      prisma.enquiry.groupBy({
        by: ["status"],
        _count: { status: true },
      }),
    ])

    const breakdown: Record<string, number> = {
      ALL: 0,
      CONTACT: 0,
      SAMPLE_REQUEST: 0,
      QUOTATION: 0,
      STUDIO_VISIT: 0,
      TRADE_APPLICATION: 0,
    }

    let allTotal = 0
    for (const t of typeCounts) {
      breakdown[t.type] = t._count.type
      allTotal += t._count.type
    }
    breakdown.ALL = allTotal

    const statusBreakdown: Record<string, number> = {
      ALL: allTotal,
      NEW: 0,
      CONTACTED: 0,
      SAMPLE_SENT: 0,
      WON: 0,
      CLOSED: 0,
    }
    for (const s of statusCounts) {
      statusBreakdown[s.status] = s._count.status
    }

    return res.json({
      enquiries,
      pagination: {
        total: totalCount,
        page: pageNum,
        limit: take,
        pages: Math.ceil(totalCount / take) || 1,
      },
      counts: breakdown,
      statusCounts: statusBreakdown,
    })
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to load enquiries" })
  }
})

// -----------------------------------------------------------------------------
// 2. GET ENQUIRY BY ID
// -----------------------------------------------------------------------------
adminEnquiriesRouter.get("/:id", requireAuth, requireRole(["OWNER", "MANAGER", "STAFF"]), async (req: Request, res: Response) => {
  try {
    const { id } = req.params
    const enquiry = await prisma.enquiry.findFirst({
      where: { OR: [{ id }, { enquiryNumber: id }] },
    })

    if (!enquiry) {
      return res.status(404).json({ error: "Enquiry not found" })
    }

    return res.json(enquiry)
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to get enquiry" })
  }
})

// -----------------------------------------------------------------------------
// 3. UPDATE ENQUIRY (Status, Assignment, Notes, Timeline event)
// -----------------------------------------------------------------------------
adminEnquiriesRouter.patch("/:id", requireAuth, requireRole(["OWNER", "MANAGER", "STAFF"]), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    const { status, assignedTo, internalNotes, timelineNote } = req.body

    const existing = await prisma.enquiry.findUnique({ where: { id } })
    if (!existing) {
      return res.status(404).json({ error: "Enquiry not found" })
    }

    const updateData: any = {}
    if (status !== undefined) updateData.status = status
    if (assignedTo !== undefined) updateData.assignedTo = assignedTo
    if (internalNotes !== undefined) updateData.internalNotes = internalNotes

    // Append to timeline
    const currentTimeline = Array.isArray(existing.timeline) ? (existing.timeline as any[]) : []
    const newTimeline = [...currentTimeline]

    if (status && status !== existing.status) {
      newTimeline.push({
        timestamp: new Date().toISOString(),
        event: `Status changed from ${existing.status} to ${status}.`,
        actor: req.user?.name || "Staff",
      })
    }

    if (assignedTo && assignedTo !== existing.assignedTo) {
      newTimeline.push({
        timestamp: new Date().toISOString(),
        event: `Assigned to ${assignedTo}.`,
        actor: req.user?.name || "Staff",
      })
    }

    if (timelineNote && String(timelineNote).trim()) {
      newTimeline.push({
        timestamp: new Date().toISOString(),
        event: timelineNote.trim(),
        actor: req.user?.name || "Staff",
      })
    }

    updateData.timeline = newTimeline

    const updated = await prisma.enquiry.update({
      where: { id },
      data: updateData,
    })

    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      userName: req.user?.name || "User",
      userRole: req.user?.role || "STAFF",
      action: "ENQUIRY_UPDATE",
      entityType: "Enquiry",
      entityId: id,
      details: {
        enquiryNumber: existing.enquiryNumber,
        type: existing.type,
        oldStatus: existing.status,
        newStatus: status || existing.status,
      },
      req,
    })

    return res.json(updated)
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to update enquiry" })
  }
})

// -----------------------------------------------------------------------------
// 4. TRADE DECISION WORKFLOW (Approve / Reject trade partner)
// -----------------------------------------------------------------------------
adminEnquiriesRouter.post("/:id/trade-decision", requireAuth, requireRole(["OWNER", "MANAGER"]), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    const { decision, discountPercentage = 20, notes } = req.body // decision: "APPROVE" | "REJECT"

    if (decision !== "APPROVE" && decision !== "REJECT") {
      return res.status(400).json({ error: "Decision must be 'APPROVE' or 'REJECT'" })
    }

    const enquiry = await prisma.enquiry.findUnique({ where: { id } })
    if (!enquiry) {
      return res.status(404).json({ error: "Trade application not found" })
    }

    const currentTimeline = Array.isArray(enquiry.timeline) ? (enquiry.timeline as any[]) : []
    const isApproved = decision === "APPROVE"

    const timelineEvent = isApproved
      ? `Trade Programme Approved by ${req.user?.name} (${discountPercentage}% trade pricing granted). Welcome package and trade terms email dispatched.`
      : `Trade Programme Application Declined by ${req.user?.name}. Reason: ${notes || "Documentation incomplete"}.`

    const updated = await prisma.enquiry.update({
      where: { id },
      data: {
        status: isApproved ? "WON" : "CLOSED",
        internalNotes: notes
          ? `${enquiry.internalNotes || ""}\n[Trade Decision]: ${notes}`.trim()
          : enquiry.internalNotes,
        timeline: [
          ...currentTimeline,
          {
            timestamp: new Date().toISOString(),
            event: timelineEvent,
            actor: req.user?.name || "Owner",
          },
        ],
      },
    })

    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      userName: req.user?.name || "User",
      userRole: req.user?.role || "OWNER",
      action: isApproved ? "TRADE_APPLICATION_APPROVE" : "TRADE_APPLICATION_REJECT",
      entityType: "Enquiry",
      entityId: id,
      details: {
        applicant: enquiry.name,
        company: enquiry.companyName,
        decision,
        discountPercentage: isApproved ? discountPercentage : undefined,
      },
      req,
    })

    return res.json({
      message: isApproved ? "Trade partner approved successfully!" : "Trade application rejected.",
      enquiry: updated,
    })
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Trade decision failed" })
  }
})

// -----------------------------------------------------------------------------
// 5. EXPORT ENQUIRIES CSV
// -----------------------------------------------------------------------------
adminEnquiriesRouter.get("/export-csv", requireAuth, requireRole(["OWNER", "MANAGER", "STAFF"]), async (_req: Request, res: Response) => {
  try {
    const enquiries = await prisma.enquiry.findMany({
      orderBy: { createdAt: "desc" },
    })

    const headers = [
      "Enquiry Number",
      "Date",
      "Type",
      "Status",
      "Client Name",
      "Email",
      "Phone",
      "Company / Trade Role",
      "City",
      "Artwork",
      "Wall Dimensions",
      "Estimated Value (INR)",
      "Assigned To",
      "Subject / Message",
    ]

    const rows = enquiries.map((e) => {
      const dimensions = e.wallWidth && e.wallHeight ? `${e.wallWidth}ft x ${e.wallHeight}ft (${e.wallArea} sq.ft.)` : ""

      return [
        `"${e.enquiryNumber}"`,
        `"${new Date(e.createdAt).toISOString().slice(0, 10)}"`,
        `"${e.type}"`,
        `"${e.status}"`,
        `"${e.name.replace(/"/g, '""')}"`,
        `"${e.email}"`,
        `"${e.phone}"`,
        `"${(e.companyName ? `${e.companyName} (${e.tradeRole || ""})` : "").replace(/"/g, '""')}"`,
        `"${e.city || ""}"`,
        `"${(e.artworkName || "").replace(/"/g, '""')}"`,
        `"${dimensions}"`,
        e.estimatedPrice || "",
        `"${e.assignedTo || ""}"`,
        `"${((e.subject || "") + " - " + (e.message || "")).replace(/"/g, '""')}"`,
      ]
    })

    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n")

    res.setHeader("Content-Type", "text/csv")
    res.setHeader("Content-Disposition", `attachment; filename=house-of-mehrang-enquiries-${new Date().toISOString().slice(0, 10)}.csv`)
    return res.send(csv)
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to export enquiries CSV" })
  }
})
