import { Router, Response } from "express"
import { prisma } from "../db"
import { AuthenticatedRequest, requireAuth, requireRole } from "../middleware/auth"

export const activityRouter = Router()

// Activity log can be viewed by OWNER and MANAGER
activityRouter.use(requireAuth)
activityRouter.use(requireRole(["OWNER", "MANAGER"]))

activityRouter.get("/", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { action, userEmail, search, page = "1", limit = "50" } = req.query

    const pageNum = Math.max(1, parseInt(String(page), 10) || 1)
    const limitNum = Math.min(100, Math.max(1, parseInt(String(limit), 10) || 50))
    const skip = (pageNum - 1) * limitNum

    const where: any = {}

    if (action) {
      where.action = String(action)
    }

    if (userEmail) {
      where.userEmail = { contains: String(userEmail), mode: "insensitive" }
    }

    if (search) {
      where.OR = [
        { userName: { contains: String(search), mode: "insensitive" } },
        { userEmail: { contains: String(search), mode: "insensitive" } },
        { action: { contains: String(search), mode: "insensitive" } },
        { entityType: { contains: String(search), mode: "insensitive" } },
      ]
    }

    const [logs, total] = await Promise.all([
      prisma.activityLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limitNum,
      }),
      prisma.activityLog.count({ where }),
    ])

    return res.json({
      logs,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum),
      },
    })
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to fetch activity logs." })
  }
})
