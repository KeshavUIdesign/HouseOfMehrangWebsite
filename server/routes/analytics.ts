import { Router, Request, Response } from "express"
import { prisma } from "../db"
import { requireAuth, requireRole, logActivity, AuthRequest } from "../middleware/auth"

export const analyticsRouter = Router()

const DEFAULT_ANALYTICS_SETTINGS = {
  ga4Id: "",
  gtmId: "",
  metaPixelId: "",
  clarityId: "",
  cookieConsent: {
    enabled: true,
    headline: "We honour your privacy under India's DPDP Act",
    body: "House of Mehrang uses essential cookies to ensure secure digital atelier browsing and optional analytics cookies to evaluate design interest. Scripts activate only after your explicit choice.",
    privacyPolicyLink: "/privacy",
    cookieDurationDays: 180,
    categories: {
      essential: true, // Always locked on
      analytics: false, // Explicit opt-in
      marketing: false, // Explicit opt-in
    },
  },
  customCode: {
    headCode: "",
    bodyCode: "",
    testModeOnly: true, // When true, only executes for logged-in studio administrators
  },
}

// Auto-seed default analytics settings
export async function ensureDefaultAnalytics() {
  try {
    const existing = await prisma.siteSetting.findUnique({ where: { key: "analytics_tracking" } })
    if (!existing) {
      await prisma.siteSetting.create({
        data: {
          key: "analytics_tracking",
          value: JSON.stringify(DEFAULT_ANALYTICS_SETTINGS),
        },
      })
    }
  } catch (err) {
    console.warn("Notice: Analytics default check:", err)
  }
}

// -------------------------------------------------------------
// Public Endpoints
// -------------------------------------------------------------

// GET /api/analytics/config - Public configuration (IDs & Cookie Consent banner settings)
analyticsRouter.get("/config", async (_req: Request, res: Response) => {
  try {
    const setting = await prisma.siteSetting.findUnique({ where: { key: "analytics_tracking" } })
    let config = DEFAULT_ANALYTICS_SETTINGS

    if (setting) {
      try {
        config = { ...DEFAULT_ANALYTICS_SETTINGS, ...JSON.parse(setting.value) }
      } catch {}
    }

    // Never return raw custom code to unauthenticated requests if in test mode
    res.json({
      success: true,
      ga4Id: config.ga4Id,
      gtmId: config.gtmId,
      metaPixelId: config.metaPixelId,
      clarityId: config.clarityId,
      cookieConsent: config.cookieConsent,
      customCodeActive: !config.customCode?.testModeOnly,
    })
  } catch (err: any) {
    res.status(500).json({ error: "Failed to fetch analytics configuration", details: err.message })
  }
})

// -------------------------------------------------------------
// Admin Endpoints
// -------------------------------------------------------------

// GET /api/admin/analytics - Full Settings & Traffic Overview
analyticsRouter.get("/", requireAuth, async (req: AuthRequest, res: Response) => {
  try {
    const setting = await prisma.siteSetting.findUnique({ where: { key: "analytics_tracking" } })
    let config = DEFAULT_ANALYTICS_SETTINGS

    if (setting) {
      try {
        config = { ...DEFAULT_ANALYTICS_SETTINGS, ...JSON.parse(setting.value) }
      } catch {}
    }

    // Mask or restrict custom code if user is STAFF
    const isOwner = req.user?.role === "OWNER"

    // Only report traffic if Google Analytics 4 is connected.
    // If not connected, indicate "Not connected yet" with zero fake/invented figures.
    const isGaConnected = Boolean(config.ga4Id && config.ga4Id.trim().length > 0)

    const trafficSummary = {
      connected: isGaConnected,
      sessionsLast30Days: isGaConnected ? null : null,
      uniqueVisitorsLast30Days: isGaConnected ? null : null,
      avgSessionDuration: isGaConnected ? null : null,
      bounceRate: isGaConnected ? null : null,
      topReferrers: [],
      topPages: [],
      quickLinks: {
        googleAnalytics: `https://analytics.google.com/analytics/web/#/`,
        googleSearchConsole: `https://search.google.com/search-console`,
      },
    }

    res.json({
      success: true,
      config: {
        ...config,
        // Only Owners can view or edit custom scripts
        customCode: isOwner ? config.customCode : { headCode: "[Restricted to Studio Owner]", bodyCode: "[Restricted]", testModeOnly: true },
      },
      trafficSummary,
      userRole: req.user?.role,
    })
  } catch (err: any) {
    res.status(500).json({ error: "Failed to fetch analytics settings", details: err.message })
  }
})

// PUT /api/admin/analytics - Update Tracking IDs & Cookie Consent (Manager or Owner)
analyticsRouter.put("/", requireAuth, requireRole("Manager"), async (req: AuthRequest, res: Response) => {
  try {
    const { ga4Id, gtmId, metaPixelId, clarityId, cookieConsent } = req.body

    const existing = await prisma.siteSetting.findUnique({ where: { key: "analytics_tracking" } })
    let currentConfig = DEFAULT_ANALYTICS_SETTINGS
    if (existing) {
      try {
        currentConfig = { ...DEFAULT_ANALYTICS_SETTINGS, ...JSON.parse(existing.value) }
      } catch {}
    }

    const updatedConfig = {
      ...currentConfig,
      ga4Id: ga4Id !== undefined ? ga4Id : currentConfig.ga4Id,
      gtmId: gtmId !== undefined ? gtmId : currentConfig.gtmId,
      metaPixelId: metaPixelId !== undefined ? metaPixelId : currentConfig.metaPixelId,
      clarityId: clarityId !== undefined ? clarityId : currentConfig.clarityId,
      cookieConsent: cookieConsent !== undefined ? cookieConsent : currentConfig.cookieConsent,
    }

    await prisma.siteSetting.upsert({
      where: { key: "analytics_tracking" },
      create: { key: "analytics_tracking", value: JSON.stringify(updatedConfig) },
      update: { value: JSON.stringify(updatedConfig) },
    })

    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      action: "ANALYTICS_CONFIG_UPDATED",
      entityType: "Analytics",
      details: {
        updatedBy: req.user?.name || req.user?.email,
      },
      ipAddress: req.ip,
    })

    res.json({ success: true, message: "Tracking and cookie consent configuration saved" })
  } catch (err: any) {
    res.status(500).json({ error: "Failed to save tracking configuration", details: err.message })
  }
})

// PUT /api/admin/analytics/custom-code - Update Custom Head/Body Code (Owner ONLY)
analyticsRouter.put("/custom-code", requireAuth, requireRole("Owner"), async (req: AuthRequest, res: Response) => {
  try {
    const { headCode, bodyCode, testModeOnly } = req.body

    const existing = await prisma.siteSetting.findUnique({ where: { key: "analytics_tracking" } })
    let currentConfig = DEFAULT_ANALYTICS_SETTINGS
    if (existing) {
      try {
        currentConfig = { ...DEFAULT_ANALYTICS_SETTINGS, ...JSON.parse(existing.value) }
      } catch {}
    }

    const updatedConfig = {
      ...currentConfig,
      customCode: {
        headCode: headCode !== undefined ? headCode : currentConfig.customCode.headCode,
        bodyCode: bodyCode !== undefined ? bodyCode : currentConfig.customCode.bodyCode,
        testModeOnly: testModeOnly !== undefined ? Boolean(testModeOnly) : currentConfig.customCode.testModeOnly,
      },
    }

    await prisma.siteSetting.upsert({
      where: { key: "analytics_tracking" },
      create: { key: "analytics_tracking", value: JSON.stringify(updatedConfig) },
      update: { value: JSON.stringify(updatedConfig) },
    })

    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      action: "CUSTOM_SCRIPTS_MODIFIED",
      entityType: "Analytics_CustomCode",
      details: {
        testModeOnly,
        warning: "Custom header/body scripts edited by Studio Owner",
      },
      ipAddress: req.ip,
    })

    res.json({ success: true, message: "Custom injection scripts updated" })
  } catch (err: any) {
    res.status(500).json({ error: "Failed to save custom scripts", details: err.message })
  }
})
