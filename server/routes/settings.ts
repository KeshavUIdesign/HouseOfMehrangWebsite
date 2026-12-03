import { Router, Request, Response } from "express"
import { prisma } from "../db"
import { requireAuth, requireRole, logActivity, AuthRequest } from "../middleware/auth"

export const settingsRouter = Router()

// Default settings definitions
const DEFAULT_SETTINGS: Record<string, any> = {
  business: {
    name: "House of Mehrang",
    tagline: "Bespoke Wallcoverings & Architectural Textiles",
    address: "14 Ropewalk Lane, Kala Ghoda, Fort, Mumbai 400001",
    phone: "",
    whatsapp: "",
    email: "",
    hours: "Monday to Saturday, 10:30 AM – 7:00 PM IST",
    mapsLink: "https://maps.google.com/?q=Kala+Ghoda+Mumbai",
    gstNumber: "",
  },
  social: {
    instagram: "",
    pinterest: "",
    facebook: "",
    linkedin: "",
    youtube: "",
  },
  estimator: {
    defaultRatePerSqFt: 420,
    maxWallWidthFt: 50,
    maxWallHeightFt: 25,
    unit: "ft",
  },
  shipping: {
    standardRate: null,
    expressRate: null,
    freeShippingThreshold: null,
    estimatedDays: "",
    enabled: true,
  },
  tax: {
    gstPercentage: 18,
    taxIncludedInPrice: true,
    defaultStateCode: "27",
    stateName: "Maharashtra",
  },
  alerts: {
    orderAlertEmails: [],
    enquiryAlertEmails: [],
    lowStockAlertEmails: [],
  },
  templates: {
    orderConfirmation: {
      subject: "Your House of Mehrang Order #{{orderNumber}} is confirmed",
      body: "Dear {{customerName}},\n\nThank you for choosing House of Mehrang. We are delighted to confirm your order #{{orderNumber}} for {{totalItems}} item(s) totalling {{totalAmount}}.\n\nOur studio craftsmen are preparing your bespoke roll/panel selection with the utmost care.\n\nWarm regards,\nHouse of Mehrang Studio Team",
    },
    shippingUpdate: {
      subject: "Your House of Mehrang Order #{{orderNumber}} has dispatched",
      body: "Dear {{customerName}},\n\nYour order #{{orderNumber}} has been carefully inspected, packed in climate-sealed cylinders, and dispatched via {{courier}} with tracking number: {{trackingNumber}}.\n\nWarm regards,\nHouse of Mehrang Logistics",
    },
    enquiryReceived: {
      subject: "Thank you for reaching out to House of Mehrang",
      body: "Dear {{customerName}},\n\nWe have received your enquiry regarding {{enquiryType}}. A dedicated design consultant from our Kala Ghoda studio will review your specifications and get in touch within 24 business hours.\n\nWarm regards,\nHouse of Mehrang Bespoke Team",
    },
    tradeApproved: {
      subject: "Welcome to House of Mehrang Trade & Architect Programme",
      body: "Dear {{customerName}},\n\nWe are delighted to welcome your studio to our Trade Programme. Your complimentary physical sample box and 20% trade partner discount are now active on your account.\n\nWarm regards,\nHouse of Mehrang Trade Director",
    },
  },
  maintenance: {
    enabled: false,
    message: "Our digital atelier is undergoing scheduled curation. In-studio appointments at Kala Ghoda remain open.",
  },
}

// Auto-seed default settings
export async function ensureDefaultSettings() {
  try {
    for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
      const existing = await prisma.siteSetting.findUnique({ where: { key } })
      if (!existing) {
        await prisma.siteSetting.create({
          data: {
            key,
            value: JSON.stringify(value),
          },
        })
      }
    }
    console.log("✅ Default site settings verified")
  } catch (err) {
    console.warn("Notice: Site settings seed check skipped or table initializing:", err)
  }
}

// -------------------------------------------------------------
// Public Endpoints
// -------------------------------------------------------------

// GET /api/settings/public - Safe public settings (business, social, estimator, maintenance)
settingsRouter.get("/public", async (_req: Request, res: Response) => {
  try {
    const settingsRows = await prisma.siteSetting.findMany({
      where: {
        key: { in: ["business", "social", "estimator", "shipping", "tax", "maintenance"] },
      },
    })

    const result: Record<string, any> = {}
    for (const row of settingsRows) {
      try {
        result[row.key] = JSON.parse(row.value)
      } catch {
        result[row.key] = row.value
      }
    }

    // Merge with defaults for any missing keys
    for (const [key, val] of Object.entries(DEFAULT_SETTINGS)) {
      if (["business", "social", "estimator", "shipping", "tax", "maintenance"].includes(key) && !result[key]) {
        result[key] = val
      }
    }

    res.json({ success: true, settings: result })
  } catch (err: any) {
    res.status(500).json({ error: "Failed to fetch public settings", details: err.message })
  }
})

// -------------------------------------------------------------
// Admin Endpoints
// -------------------------------------------------------------

// GET /api/admin/settings - Read all studio settings & connection statuses (NO SECRETS EVER)
settingsRouter.get("/", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const settingsRows = await prisma.siteSetting.findMany()
    const settings: Record<string, any> = {}

    for (const row of settingsRows) {
      try {
        settings[row.key] = JSON.parse(row.value)
      } catch {
        settings[row.key] = row.value
      }
    }

    // Merge missing defaults
    for (const [key, val] of Object.entries(DEFAULT_SETTINGS)) {
      if (!settings[key]) {
        settings[key] = val
      }
    }

    // Payment Gateway Read-Only Status Check (Zero secrets exposed)
    const razorpayKeyId = process.env.RAZORPAY_KEY_ID || ""
    const razorpaySecret = process.env.RAZORPAY_KEY_SECRET || ""
    const hasRazorpay = Boolean(razorpayKeyId && razorpaySecret)
    const maskedKeyId = razorpayKeyId ? `${razorpayKeyId.slice(0, 8)}••••••••${razorpayKeyId.slice(-4)}` : null

    const systemStatus = {
      razorpay: {
        connected: hasRazorpay,
        keyIdMasked: maskedKeyId,
        mode: razorpayKeyId.startsWith("rzp_live") ? "Live Production" : "Test Sandbox",
        statusNote: hasRazorpay
          ? "Razorpay API keys configured securely in server environment (.env)."
          : "Razorpay credentials not yet detected in server .env.",
      },
      database: {
        provider: "Supabase PostgreSQL",
        connected: true,
        host: "aws-0-ap-south-1.pooler.supabase.com",
      },
      storage: {
        mode: "Local & Supabase Storage Ready",
        directory: "public/assets/uploads",
      },
    }

    res.json({
      success: true,
      settings,
      systemStatus,
      userRole: req.user?.role,
    })
  } catch (err: any) {
    res.status(500).json({ error: "Failed to retrieve settings", details: err.message })
  }
})

// PUT /api/admin/settings - Update settings (Manager or Owner only)
settingsRouter.put("/", requireAuth, requireRole("Manager"), async (req: AuthRequest, res: Response) => {
  try {
    const updates: Record<string, any> = req.body

    const allowedKeys = [
      "business",
      "social",
      "estimator",
      "shipping",
      "tax",
      "alerts",
      "templates",
      "maintenance",
    ]

    const updatedKeys: string[] = []

    for (const [key, value] of Object.entries(updates)) {
      if (!allowedKeys.includes(key)) continue

      const serialized = typeof value === "string" ? value : JSON.stringify(value)

      await prisma.siteSetting.upsert({
        where: { key },
        create: {
          key,
          value: serialized,
        },
        update: {
          value: serialized,
        },
      })
      updatedKeys.push(key)
    }

    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      action: "SETTINGS_UPDATED",
      entityType: "SiteSetting",
      details: {
        updatedKeys,
        updatedBy: req.user?.name || req.user?.email,
      },
      ipAddress: req.ip,
    })

    res.json({
      success: true,
      message: `Updated settings categories: ${updatedKeys.join(", ")}`,
      updatedKeys,
    })
  } catch (err: any) {
    res.status(500).json({ error: "Failed to update settings", details: err.message })
  }
})
