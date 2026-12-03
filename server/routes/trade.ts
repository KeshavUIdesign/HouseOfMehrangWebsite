import { Router, Request, Response } from "express"
import { prisma } from "../db"

export const tradeRouter = Router()

// Submit Trade Programme Application
tradeRouter.post("/apply", async (req: Request, res: Response) => {
  try {
    const {
      fullName,
      companyName,
      email,
      phone,
      tradeRole,
      city,
      gstNumber,
      website,
      message,
    } = req.body

    if (!fullName || !companyName || !email || !phone || !tradeRole || !city) {
      return res.status(400).json({ error: "Missing required application fields" })
    }

    const application = await prisma.tradeApplication.create({
      data: {
        fullName,
        companyName,
        email,
        phone,
        tradeRole,
        city,
        gstNumber: gstNumber || null,
        website: website || null,
        message: message || null,
        status: "PENDING",
      },
    })

    return res.status(201).json({
      success: true,
      message: "Trade application received. The Mumbai studio will contact you shortly.",
      applicationId: application.id,
    })
  } catch (error: any) {
    console.error("Trade application error:", error)
    return res.status(500).json({ error: error.message || "Failed to submit trade application" })
  }
})

// List applications (for admin view)
tradeRouter.get("/applications", async (_req: Request, res: Response) => {
  try {
    const apps = await prisma.tradeApplication.findMany({
      orderBy: { createdAt: "desc" },
    })
    return res.json(apps)
  } catch (error: any) {
    return res.status(500).json({ error: "Failed to fetch applications" })
  }
})
