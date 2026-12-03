import { Router, Request, Response } from "express"
import { prisma } from "../db"
import { requireAuth, requireRole, logActivity, AuthRequest } from "../middleware/auth"

export const seoRouter = Router()

const DEFAULT_SEO_GLOBAL = {
  siteTitle: "House of Mehrang — Bespoke Wallcoverings & Architectural Textiles",
  defaultMetaDescription:
    "Handcrafted botanicals, quiet textured papers and made-to-measure archival murals designed in Kala Ghoda, Mumbai. Tailored for architects, interior designers and considered homes.",
  socialShareImage: "88bb3.png",
  favicon: "favicon.ico",
  logo: "88bb3.png",
  brandName: "House of Mehrang",
  language: "en-IN",
  region: "IN-MH",
  canonicalBase: "https://houseofmehrang.com",
  gscVerification: "",
  hideFromSearchEngines: false,
}

const DEFAULT_ROBOTS_TXT = `# House of Mehrang robots.txt
User-agent: *
Allow: /
Disallow: /admin
Disallow: /api/admin
Disallow: /api/auth
Disallow: /checkout

Sitemap: https://houseofmehrang.com/sitemap.xml
`

// Seed default SEO settings if empty
export async function ensureDefaultSeo() {
  try {
    const existingGlobal = await prisma.siteSetting.findUnique({ where: { key: "seo_global" } })
    if (!existingGlobal) {
      await prisma.siteSetting.create({
        data: {
          key: "seo_global",
          value: JSON.stringify(DEFAULT_SEO_GLOBAL),
        },
      })
    }

    const existingRobots = await prisma.siteSetting.findUnique({ where: { key: "seo_robots" } })
    if (!existingRobots) {
      await prisma.siteSetting.create({
        data: {
          key: "seo_robots",
          value: DEFAULT_ROBOTS_TXT,
        },
      })
    }

    // Default sample redirect
    const redirectCount = await prisma.urlRedirect.count()
    if (redirectCount === 0) {
      await prisma.urlRedirect.create({
        data: {
          sourceUrl: "/collection/wallpapers-old",
          destinationUrl: "/wallpapers",
          statusCode: 301,
          isActive: true,
          notes: "Legacy catalogue migration redirect",
        },
      })
    }
  } catch (err) {
    console.warn("Notice: SEO defaults check:", err)
  }
}

// -------------------------------------------------------------
// Public Endpoints
// -------------------------------------------------------------

// GET /sitemap.xml - Dynamic XML Sitemap
seoRouter.get("/sitemap.xml", async (req: Request, res: Response) => {
  try {
    const seoSetting = await prisma.siteSetting.findUnique({ where: { key: "seo_global" } })
    let baseUrl = "https://houseofmehrang.com"
    if (seoSetting) {
      try {
        const parsed = JSON.parse(seoSetting.value)
        if (parsed.canonicalBase) baseUrl = parsed.canonicalBase.replace(/\/$/, "")
      } catch {}
    }

    const staticRoutes = [
      { url: "/", priority: "1.0", changefreq: "daily" },
      { url: "/wallpapers", priority: "0.9", changefreq: "daily" },
      { url: "/imagine", priority: "0.8", changefreq: "weekly" },
      { url: "/about", priority: "0.7", changefreq: "monthly" },
      { url: "/trade", priority: "0.8", changefreq: "monthly" },
      { url: "/contact", priority: "0.7", changefreq: "monthly" },
      { url: "/privacy", priority: "0.3", changefreq: "yearly" },
      { url: "/terms", priority: "0.3", changefreq: "yearly" },
      { url: "/shipping-returns", priority: "0.3", changefreq: "yearly" },
    ]

    const [products, collections, blogPosts] = await Promise.all([
      prisma.product.findMany({
        where: { status: "PUBLISHED", deletedAt: null },
        select: { slug: true, updatedAt: true },
      }),
      prisma.collection.findMany({
        where: { isHidden: false },
        select: { slug: true, updatedAt: true },
      }),
      prisma.blogPost.findMany({
        where: { status: "PUBLISHED" },
        select: { slug: true, updatedAt: true },
      }),
    ])

    const now = new Date().toISOString().split("T")[0]

    let xml = `<?xml version="1.0" encoding="UTF-8"?>\n`
    xml += `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n`

    // Static pages
    for (const r of staticRoutes) {
      xml += `  <url>\n`
      xml += `    <loc>${baseUrl}${r.url}</loc>\n`
      xml += `    <lastmod>${now}</lastmod>\n`
      xml += `    <changefreq>${r.changefreq}</changefreq>\n`
      xml += `    <priority>${r.priority}</priority>\n`
      xml += `  </url>\n`
    }

    // Dynamic products
    for (const p of products) {
      xml += `  <url>\n`
      xml += `    <loc>${baseUrl}/wallpapers/${p.slug}</loc>\n`
      xml += `    <lastmod>${p.updatedAt.toISOString().split("T")[0]}</lastmod>\n`
      xml += `    <changefreq>weekly</changefreq>\n`
      xml += `    <priority>0.8</priority>\n`
      xml += `  </url>\n`
    }

    // Collections
    for (const c of collections) {
      xml += `  <url>\n`
      xml += `    <loc>${baseUrl}/collection/${c.slug}</loc>\n`
      xml += `    <lastmod>${c.updatedAt.toISOString().split("T")[0]}</lastmod>\n`
      xml += `    <changefreq>weekly</changefreq>\n`
      xml += `    <priority>0.7</priority>\n`
      xml += `  </url>\n`
    }

    // Blog posts
    for (const b of blogPosts) {
      xml += `  <url>\n`
      xml += `    <loc>${baseUrl}/journal/${b.slug}</loc>\n`
      xml += `    <lastmod>${b.updatedAt.toISOString().split("T")[0]}</lastmod>\n`
      xml += `    <changefreq>monthly</changefreq>\n`
      xml += `    <priority>0.6</priority>\n`
      xml += `  </url>\n`
    }

    xml += `</urlset>`

    res.header("Content-Type", "application/xml")
    res.send(xml)
  } catch (err: any) {
    res.status(500).send("Error generating sitemap: " + err.message)
  }
})

// GET /robots.txt - Dynamic robots.txt
seoRouter.get("/robots.txt", async (_req: Request, res: Response) => {
  try {
    const robotsSetting = await prisma.siteSetting.findUnique({ where: { key: "seo_robots" } })
    const content = robotsSetting ? robotsSetting.value : DEFAULT_ROBOTS_TXT
    res.header("Content-Type", "text/plain")
    res.send(content)
  } catch (err: any) {
    res.status(500).send("Error serving robots.txt")
  }
})

// GET /api/seo/structured-data - JSON-LD Schema Generator
seoRouter.get("/structured-data", async (req: Request, res: Response) => {
  try {
    const seoSetting = await prisma.siteSetting.findUnique({ where: { key: "seo_global" } })
    let globalSeo = DEFAULT_SEO_GLOBAL
    if (seoSetting) {
      try {
        globalSeo = JSON.parse(seoSetting.value)
      } catch {}
    }

    const businessSetting = await prisma.siteSetting.findUnique({ where: { key: "business" } })
    let business: any = {}
    if (businessSetting) {
      try {
        business = JSON.parse(businessSetting.value)
      } catch {}
    }

    const baseUrl = globalSeo.canonicalBase || "https://houseofmehrang.com"

    // 1. Organization & LocalBusiness (Mumbai Atelier)
    const organizationSchema = {
      "@context": "https://schema.org",
      "@type": "LocalBusiness",
      "@id": `${baseUrl}/#organization`,
      name: business.name || "House of Mehrang",
      legalName: "House of Mehrang LLP",
      url: baseUrl,
      logo: `${baseUrl}/assets/${globalSeo.logo || "88bb3.png"}`,
      image: `${baseUrl}/assets/${globalSeo.socialShareImage || "88bb3.png"}`,
      description: globalSeo.defaultMetaDescription,
      telephone: business.phone || "+91 22 2284 3910",
      email: business.email || "studio@houseofmehrang.com",
      address: {
        "@type": "PostalAddress",
        streetAddress: "14 Ropewalk Lane, Kala Ghoda",
        addressLocality: "Fort, Mumbai",
        addressRegion: "Maharashtra",
        postalCode: "400001",
        addressCountry: "IN",
      },
      geo: {
        "@type": "GeoCoordinates",
        latitude: "18.9288",
        longitude: "72.8331",
      },
      openingHoursSpecification: [
        {
          "@type": "OpeningHoursSpecification",
          dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
          opens: "10:30",
          closes: "19:00",
        },
      ],
      priceRange: "₹₹₹",
    }

    // 2. FAQs Schema
    const faqs = await prisma.fAQItem.findMany({ take: 5 })
    const faqSchema = {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: faqs.map((f) => ({
        "@type": "Question",
        name: f.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: f.answer,
        },
      })),
    }

    res.json({
      organization: organizationSchema,
      faqs: faqSchema,
    })
  } catch (err: any) {
    res.status(500).json({ error: "Failed to generate structured data", details: err.message })
  }
})

// -------------------------------------------------------------
// Admin Endpoints
// -------------------------------------------------------------

// GET /api/admin/seo - Get Global SEO settings & Robots.txt
seoRouter.get("/", requireAuth, async (_req: AuthRequest, res: Response) => {
  try {
    const [globalSetting, robotsSetting] = await Promise.all([
      prisma.siteSetting.findUnique({ where: { key: "seo_global" } }),
      prisma.siteSetting.findUnique({ where: { key: "seo_robots" } }),
    ])

    let seoGlobal = DEFAULT_SEO_GLOBAL
    if (globalSetting) {
      try {
        seoGlobal = { ...DEFAULT_SEO_GLOBAL, ...JSON.parse(globalSetting.value) }
      } catch {}
    }

    const robotsTxt = robotsSetting ? robotsSetting.value : DEFAULT_ROBOTS_TXT

    res.json({
      success: true,
      seoGlobal,
      robotsTxt,
    })
  } catch (err: any) {
    res.status(500).json({ error: "Failed to fetch SEO settings", details: err.message })
  }
})

// PUT /api/admin/seo - Save Global SEO settings & Robots.txt
seoRouter.put("/", requireAuth, requireRole("Manager"), async (req: AuthRequest, res: Response) => {
  try {
    const { seoGlobal, robotsTxt } = req.body

    if (seoGlobal) {
      await prisma.siteSetting.upsert({
        where: { key: "seo_global" },
        create: { key: "seo_global", value: JSON.stringify(seoGlobal) },
        update: { value: JSON.stringify(seoGlobal) },
      })
    }

    if (robotsTxt !== undefined) {
      await prisma.siteSetting.upsert({
        where: { key: "seo_robots" },
        create: { key: "seo_robots", value: robotsTxt },
        update: { value: robotsTxt },
      })
    }

    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      action: "SEO_UPDATED",
      entityType: "SEO",
      details: {
        updatedBy: req.user?.name || req.user?.email,
      },
      ipAddress: req.ip,
    })

    res.json({ success: true, message: "SEO configurations updated successfully" })
  } catch (err: any) {
    res.status(500).json({ error: "Failed to update SEO", details: err.message })
  }
})

// GET /api/admin/seo/health - Full Automated SEO Health Audit
seoRouter.get("/health", requireAuth, async (_req: AuthRequest, res: Response) => {
  try {
    const [products, collections, pages, blogPosts, mediaFiles] = await Promise.all([
      prisma.product.findMany({
        where: { deletedAt: null },
        select: { id: true, name: true, slug: true, description: true, image: true, status: true },
      }),
      prisma.collection.findMany({
        select: { id: true, name: true, slug: true, description: true },
      }),
      prisma.pageContent.findMany({
        select: { id: true, slug: true, title: true, metaTitle: true, metaDesc: true },
      }),
      prisma.blogPost.findMany({
        select: { id: true, slug: true, title: true, excerpt: true, metaTitle: true, metaDesc: true, status: true },
      }),
      prisma.mediaFile.findMany({
        select: { id: true, filename: true, altText: true },
      }),
    ])

    const issues: {
      type: "critical" | "warning" | "notice"
      entity: string
      title: string
      message: string
      actionUrl?: string
    }[] = []

    const titleMap: Record<string, string[]> = {}

    // Audit Products
    for (const p of products) {
      if (!p.description || p.description.trim().length < 40) {
        issues.push({
          type: "warning",
          entity: `Product: ${p.name}`,
          title: "Short Product Description",
          message: "Product description is under 40 characters. Consider adding substrate & repeat specifications.",
        })
      }
      const titleLower = p.name.trim().toLowerCase()
      if (!titleMap[titleLower]) titleMap[titleLower] = []
      titleMap[titleLower].push(`Product: ${p.name}`)
    }

    // Audit Pages
    for (const pg of pages) {
      if (!pg.metaTitle) {
        issues.push({
          type: "critical",
          entity: `Page: ${pg.title}`,
          title: "Missing Meta Title",
          message: `The /${pg.slug} page has no explicit meta title tag.`,
        })
      } else if (pg.metaTitle.length < 25) {
        issues.push({
          type: "warning",
          entity: `Page: ${pg.title}`,
          title: "Meta Title Too Short",
          message: `Meta title is only ${pg.metaTitle.length} characters (recommended: 45-60 characters).`,
        })
      } else if (pg.metaTitle.length > 70) {
        issues.push({
          type: "warning",
          entity: `Page: ${pg.title}`,
          title: "Meta Title Exceeds Limit",
          message: `Meta title is ${pg.metaTitle.length} characters and may be truncated on Google Search results.`,
        })
      }

      if (!pg.metaDesc) {
        issues.push({
          type: "critical",
          entity: `Page: ${pg.title}`,
          title: "Missing Meta Description",
          message: `The /${pg.slug} page has no search snippet description.`,
        })
      }

      const titleLower = (pg.metaTitle || pg.title).trim().toLowerCase()
      if (!titleMap[titleLower]) titleMap[titleLower] = []
      titleMap[titleLower].push(`Page: ${pg.title}`)
    }

    // Audit Blog Posts
    for (const b of blogPosts) {
      if (!b.metaTitle && !b.title) {
        issues.push({
          type: "critical",
          entity: `Journal: ${b.title}`,
          title: "Missing Article Title",
          message: "Article has no title set.",
        })
      }
      if (!b.metaDesc && (!b.excerpt || b.excerpt.length < 30)) {
        issues.push({
          type: "warning",
          entity: `Journal: ${b.title}`,
          title: "Missing Search Snippet",
          message: "Article lacks an excerpt or meta description.",
        })
      }
    }

    // Audit Media Alt-Texts
    let missingAltCount = 0
    for (const m of mediaFiles) {
      if (!m.altText || m.altText.trim() === "") {
        missingAltCount++
      }
    }
    if (missingAltCount > 0) {
      issues.push({
        type: "notice",
        entity: "Media Library",
        title: `${missingAltCount} Image(s) Missing Alt Text`,
        message: "Adding descriptive alternative text helps visually impaired visitors and boosts Google Image rankings.",
      })
    }

    // Check Duplicate Titles
    for (const [title, occurences] of Object.entries(titleMap)) {
      if (occurences.length > 1) {
        issues.push({
          type: "warning",
          entity: "Title Duplication",
          title: `Duplicate Title Found`,
          message: `The title "${title}" is shared by: ${occurences.join(", ")}.`,
        })
      }
    }

    // Calculate Health Score
    const totalChecks = products.length + pages.length + blogPosts.length + 5
    const criticalDeductions = issues.filter((i) => i.type === "critical").length * 15
    const warningDeductions = issues.filter((i) => i.type === "warning").length * 5
    const noticeDeductions = issues.filter((i) => i.type === "notice").length * 2

    const score = Math.max(25, Math.min(100, 100 - criticalDeductions - warningDeductions - noticeDeductions))

    res.json({
      success: true,
      score,
      totalAudited: totalChecks,
      issuesCount: issues.length,
      issues,
      summary: {
        productsAudited: products.length,
        pagesAudited: pages.length,
        articlesAudited: blogPosts.length,
        mediaAudited: mediaFiles.length,
        missingAltCount,
      },
    })
  } catch (err: any) {
    res.status(500).json({ error: "Failed to run SEO health audit", details: err.message })
  }
})

// -------------------------------------------------------------
// 301 Redirects Manager Endpoints
// -------------------------------------------------------------

// GET /api/admin/seo/redirects - List all URL Redirects
seoRouter.get("/redirects", requireAuth, async (_req: AuthRequest, res: Response) => {
  try {
    const redirects = await prisma.urlRedirect.findMany({
      orderBy: { createdAt: "desc" },
    })
    res.json({ success: true, redirects })
  } catch (err: any) {
    res.status(500).json({ error: "Failed to fetch redirects", details: err.message })
  }
})

// POST /api/admin/seo/redirects - Create a new redirect
seoRouter.post("/redirects", requireAuth, requireRole("Manager"), async (req: AuthRequest, res: Response) => {
  try {
    const { sourceUrl, destinationUrl, statusCode, notes } = req.body

    if (!sourceUrl || !destinationUrl) {
      return res.status(400).json({ error: "Source and Destination URLs are required" })
    }

    // Normalize sourceUrl to start with /
    const cleanSource = sourceUrl.trim().startsWith("/") ? sourceUrl.trim() : `/${sourceUrl.trim()}`
    const cleanDest = destinationUrl.trim()

    const redirect = await prisma.urlRedirect.create({
      data: {
        sourceUrl: cleanSource,
        destinationUrl: cleanDest,
        statusCode: Number(statusCode) || 301,
        notes: notes || "",
        isActive: true,
      },
    })

    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      action: "REDIRECT_CREATED",
      entityType: "SEO_Redirect",
      entityId: redirect.id,
      details: {
        sourceUrl: cleanSource,
        destinationUrl: cleanDest,
        statusCode: redirect.statusCode,
      },
      ipAddress: req.ip,
    })

    res.status(201).json({ success: true, redirect })
  } catch (err: any) {
    if (err.code === "P2002") {
      return res.status(400).json({ error: "A redirect for this Source URL already exists." })
    }
    res.status(500).json({ error: "Failed to create redirect", details: err.message })
  }
})

// PATCH /api/admin/seo/redirects/:id - Update or toggle redirect
seoRouter.patch("/redirects/:id", requireAuth, requireRole("Manager"), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    const { sourceUrl, destinationUrl, statusCode, isActive, notes } = req.body

    const updateData: any = {}
    if (sourceUrl !== undefined) updateData.sourceUrl = sourceUrl
    if (destinationUrl !== undefined) updateData.destinationUrl = destinationUrl
    if (statusCode !== undefined) updateData.statusCode = Number(statusCode)
    if (isActive !== undefined) updateData.isActive = Boolean(isActive)
    if (notes !== undefined) updateData.notes = notes

    const redirect = await prisma.urlRedirect.update({
      where: { id },
      data: updateData,
    })

    res.json({ success: true, redirect })
  } catch (err: any) {
    res.status(500).json({ error: "Failed to update redirect", details: err.message })
  }
})

// DELETE /api/admin/seo/redirects/:id - Delete redirect
seoRouter.delete("/redirects/:id", requireAuth, requireRole("Manager"), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    await prisma.urlRedirect.delete({ where: { id } })

    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      action: "REDIRECT_DELETED",
      entityType: "SEO_Redirect",
      entityId: id,
      ipAddress: req.ip,
    })

    res.json({ success: true, message: "Redirect deleted successfully" })
  } catch (err: any) {
    res.status(500).json({ error: "Failed to delete redirect", details: err.message })
  }
})
