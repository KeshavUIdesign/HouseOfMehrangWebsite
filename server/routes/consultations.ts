import { Router, Request, Response } from "express"
import { prisma } from "../db"

export const consultationsRouter = Router()

// Book a Consultation / Sample discussion
consultationsRouter.post("/book", async (req: Request, res: Response) => {
  try {
    const { name, email, phone, preferredDate, roomType, notes } = req.body

    if (!name || !email || !phone) {
      return res.status(400).json({ error: "Name, email, and phone are required" })
    }

    const consultation = await prisma.consultation.create({
      data: {
        name,
        email,
        phone,
        preferredDate: preferredDate || null,
        roomType: roomType || null,
        notes: notes || null,
        status: "NEW",
      },
    })

    return res.status(201).json({
      success: true,
      message: "Consultation booked. We look forward to connecting with you.",
      consultationId: consultation.id,
    })
  } catch (error: any) {
    console.error("Consultation booking error:", error)
    return res.status(500).json({ error: error.message || "Failed to book consultation" })
  }
})
