import { Router, Request, Response } from "express"
import { prisma } from "../db"
import { requireAuth, requireRole, logActivity, AuthRequest } from "../middleware/auth"

export const contentRouter = Router()

// Auto-seed default homepage, blog posts, FAQs, and testimonials if empty
export async function ensureDefaultContent() {
  try {
    // 1. Homepage & Standard Pages Content
    const pageCount = await prisma.pageContent.count()
    if (pageCount === 0) {
      const defaultPages = [
        {
          slug: "homepage",
          title: "Home",
          content: {
            announcementBar: {
              enabled: true,
              text: "Complimentary design guidance for your first wall",
              link: "/contact",
            },
            hero: {
              eyebrow: "MUMBAI STUDIO / BESPOKE COVERINGS",
              headline: "Walls that breathe calm, character and timeless Indian craft.",
              subtext:
                "Hand-painted botanicals, quiet textured papers and made-to-measure murals created for architects, interior designers and considered homes.",
              video: "home-hero.mp4",
              poster: "88bb3.png",
              primaryButtonText: "Explore Collections",
              primaryButtonLink: "/wallpapers",
              secondaryButtonText: "Visualize on Your Wall",
              secondaryButtonLink: "/imagine",
            },
            marquee: [
              "Handcrafted Botanical Murals",
              "Architectural Textures",
              "Bespoke Made to Measure",
              "Kala Ghoda Mumbai Studio",
              "Non-Woven Sustainable Substrates",
            ],
            aboutStrip: {
              heading: "A studio built on composition, patience and touch.",
              body:
                "From our Mumbai studio, House of Mehrang develops wall coverings and fabrics that treat every surface as an atmospheric canvas. We work closely with homeowners and design studios across India to scale, proof and tailor each repeat to the exact light and proportion of the room.",
            },
            howItWorks: [
              {
                step: "01",
                title: "Share your wall",
                desc: "Tell us about the room, light and feeling you want.",
              },
              {
                step: "02",
                title: "Review samples",
                desc: "Compare colour and texture in the space itself.",
              },
              {
                step: "03",
                title: "Confirm quantities",
                desc: "Plan the final material and application.",
              },
              {
                step: "04",
                title: "Install",
                desc: "Bring the finished wall home.",
              },
            ],
          },
        },
        {
          slug: "about",
          title: "About House of Mehrang",
          content: {
            headline: "Artistry, material integrity, and spatial calm.",
            story:
              "Founded in Mumbai, House of Mehrang is a luxury surface design atelier bridging classical Mughal decorative heritage with contemporary minimal interiors. Every collection begins as hand-drawn botanical studies before being refined into seamless repeats and printed onto archival textured substrates.",
            studioAddress: "Studio 4, Kala Ghoda Arts Quarter, Fort, Mumbai 400001",
          },
        },
        {
          slug: "trade",
          title: "Trade & Architectural Programme",
          content: {
            headline: "Partner with our studio for bespoke commercial & residential commissions.",
            benefits: [
              "20% Trade discount pricing on all roll orders and fabric yardage",
              "Complimentary physical swatch boxes and sample ring binders",
              "Custom scale adaptation and colorway proofing for specific room plans",
              "Priority production slots and dedicated studio concierge support",
            ],
          },
        },
        {
          slug: "privacy",
          title: "Privacy Policy",
          content: {
            headline: "Digital Personal Data Protection (DPDP) Compliance",
            body:
              "House of Mehrang respects your privacy and complies with India's Digital Personal Data Protection Act. We only collect details necessary to process your orders, sample deliveries, and concierge inquiries. We never sell your personal data. You have the full right to data access and erasure at any time.",
          },
        },
        {
          slug: "terms",
          title: "Terms of Service",
          content: {
            headline: "Studio Terms & Commercial Conditions",
            body:
              "All artwork designs, patterns, and visual assets are copyright of Mehrang Luxury Design Studios LLP. Commercial resale without a registered trade agreement is strictly prohibited. Wallpaper rolls are produced on order and inspected before dispatch.",
          },
        },
        {
          slug: "refund-shipping",
          title: "Shipping & Return Policy",
          content: {
            headline: "Secure Nationwide Packaging & Delivery",
            body:
              "All rolls are shipped in reinforced rigid tubes via express couriers (Blue Dart / Delhivery). Sample requests are dispatched within 24 hours. Full rolls are printed to order and dispatched within 3-5 business days. Returns accepted within 14 days in original sealed packaging.",
          },
        },
      ]

      for (const p of defaultPages) {
        await prisma.pageContent.create({
          data: {
            slug: p.slug,
            title: p.title,
            content: p.content,
            status: "PUBLISHED",
          },
        })
      }
    }

    // 2. Blog Posts
    const blogCount = await prisma.blogPost.count()
    if (blogCount === 0) {
      await prisma.blogPost.createMany({
        data: [
          {
            slug: "pattern-scale-small-detail-big-difference",
            title: "Pattern scale: small detail, big difference",
            author: "Mehrang Studio",
            category: "DESIGN NOTES",
            tags: ["motifs", "scale", "interiors"],
            coverImage: "45774.png",
            excerpt:
              "How to think about motif size, wall proportions and the feeling they create in the room.",
            content:
              "When selecting a wallpaper, motif scale dictates the entire visual cadence of a room. A small, delicate repeat recedes into a soft tactile texture, whereas a large-scale botanical mural becomes the defining architectural statement.",
            status: "PUBLISHED",
            publishedAt: new Date(),
          },
          {
            slug: "the-quiet-character-of-textured-walls",
            title: "The quiet character of textured walls",
            author: "Mehrang Studio",
            category: "MATERIALS",
            tags: ["textures", "lighting", "paper"],
            coverImage: "f8d45.png",
            excerpt:
              "A closer look at tactile finishes and why your lighting belongs in the material conversation.",
            content:
              "Surface finish interacts intimately with natural light. Ultra-matte substrates diffuse morning glare, creating a quiet warmth that shifts gracefully as daylight transitions into evening lamplight.",
            status: "PUBLISHED",
            publishedAt: new Date(),
          },
          {
            slug: "palette-built-around-peacock-teal",
            title: "A palette built around peacock teal",
            author: "Mehrang Studio",
            category: "COLOUR STORIES",
            tags: ["teal", "botanicals", "palette"],
            coverImage: "c4c45.png",
            excerpt:
              "Pair rich botanicals with timber, warm neutrals and considered accents.",
            content:
              "Peacock teal serves as an anchoring ground for natural timber tones, brass hardware, and neutral linen drapes, striking a harmony between deep opulence and restful composure.",
            status: "PUBLISHED",
            publishedAt: new Date(),
          },
        ],
      })
    }

    // 3. FAQs
    const faqCount = await prisma.fAQItem.count()
    if (faqCount === 0) {
      await prisma.fAQItem.createMany({
        data: [
          {
            question: "How do I calculate how many rolls I need?",
            answer:
              "Our rolls measure 0.53m wide by 10m long, covering approximately 57 sq.ft. (5.3 sq.m.). You can use our Wall Visualizer tool on the website to calculate your exact square footage, accounting for pattern repeats.",
            category: "Ordering",
            displayOrder: 1,
          },
          {
            question: "Can I order samples before purchasing full rolls?",
            answer:
              "Yes. We offer A4 physical sample swatches for ₹250 each with nationwide delivery so you can test color, texture, and natural lighting in your room.",
            category: "Samples",
            displayOrder: 2,
          },
          {
            question: "What material and finish do you print on?",
            answer:
              "We print on premium FSC-certified non-woven paper substrates with an ultra-matte, tactile finish using odorless, eco-solvent inks.",
            category: "Materials",
            displayOrder: 3,
          },
          {
            question: "Do you offer custom wall sizing and colorways?",
            answer:
              "Yes. Our Mumbai studio specializes in bespoke scaling and custom colourway proofing for residential and hospitality projects.",
            category: "Custom",
            displayOrder: 4,
          },
        ],
      })
    }

    // 4. Testimonials
    const testCount = await prisma.testimonial.count()
    if (testCount === 0) {
      await prisma.testimonial.createMany({
        data: [
          {
            clientName: "Sunita & Rahul Singhania",
            clientRole: "Homeowners",
            project: "Worli Penthouse, Mumbai",
            quote:
              "The Veil of Spring wallpaper completely transformed our master bedroom. The paper has a luxurious tactile texture that looks painted directly onto the wall.",
            rating: 5,
            displayOrder: 1,
          },
          {
            clientName: "Ar. Harshvardhan Patel",
            clientRole: "Principal Architect, Studio Vistas",
            project: "Alibaug Luxury Villa",
            quote:
              "House of Mehrang is our go-to partner for wall coverings. Their bespoke scaling and fast sample dispatches make working with them seamless.",
            rating: 5,
            displayOrder: 2,
          },
        ],
      })
    }
  } catch (err) {
    console.error("Could not ensure default content:", err)
  }
}

// -----------------------------------------------------------------------------
// 1. PUBLIC CONTENT ENDPOINTS
// -----------------------------------------------------------------------------
contentRouter.get("/pages/:slug", async (req: Request, res: Response) => {
  try {
    const page = await prisma.pageContent.findUnique({
      where: { slug: req.params.slug },
    })
    if (!page) return res.status(404).json({ error: "Page not found" })
    return res.json(page)
  } catch (error: any) {
    return res.status(500).json({ error: error.message })
  }
})

contentRouter.get("/blog", async (_req: Request, res: Response) => {
  try {
    const posts = await prisma.blogPost.findMany({
      where: { status: "PUBLISHED" },
      orderBy: { publishedAt: "desc" },
    })
    return res.json(posts)
  } catch (error: any) {
    return res.status(500).json({ error: error.message })
  }
})

contentRouter.get("/faqs", async (_req: Request, res: Response) => {
  try {
    const faqs = await prisma.fAQItem.findMany({
      orderBy: { displayOrder: "asc" },
    })
    return res.json(faqs)
  } catch (error: any) {
    return res.status(500).json({ error: error.message })
  }
})

contentRouter.get("/testimonials", async (_req: Request, res: Response) => {
  try {
    const testimonials = await prisma.testimonial.findMany({
      orderBy: { displayOrder: "asc" },
    })
    return res.json(testimonials)
  } catch (error: any) {
    return res.status(500).json({ error: error.message })
  }
})

// -----------------------------------------------------------------------------
// 2. ADMIN: PAGES CMS & VERSION HISTORY
// -----------------------------------------------------------------------------
contentRouter.get("/admin/pages", requireAuth, requireRole(["OWNER", "MANAGER"]), async (_req: Request, res: Response) => {
  try {
    const pages = await prisma.pageContent.findMany({
      orderBy: { slug: "asc" },
      include: {
        _count: { select: { versions: true } },
      },
    })
    return res.json(pages)
  } catch (error: any) {
    return res.status(500).json({ error: error.message })
  }
})

contentRouter.get("/admin/pages/:slug", requireAuth, requireRole(["OWNER", "MANAGER"]), async (req: Request, res: Response) => {
  try {
    const page = await prisma.pageContent.findUnique({
      where: { slug: req.params.slug },
      include: {
        versions: {
          orderBy: { createdAt: "desc" },
          take: 10,
        },
      },
    })
    if (!page) return res.status(404).json({ error: "Page not found" })
    return res.json(page)
  } catch (error: any) {
    return res.status(500).json({ error: error.message })
  }
})

contentRouter.put("/admin/pages/:slug", requireAuth, requireRole(["OWNER", "MANAGER"]), async (req: AuthRequest, res: Response) => {
  try {
    const { slug } = req.params
    const { title, content, status = "PUBLISHED", notes = "Updated via Content Editor" } = req.body

    const existing = await prisma.pageContent.findUnique({ where: { slug } })
    if (!existing) return res.status(404).json({ error: "Page not found" })

    // Save previous version in PageVersion (keep up to 10 versions)
    await prisma.pageVersion.create({
      data: {
        pageId: existing.id,
        content: existing.content as any,
        savedBy: req.user?.name || "Editor",
        notes: notes || "Automatic snapshot before save",
      },
    })

    // Prune versions beyond 10
    const versions = await prisma.pageVersion.findMany({
      where: { pageId: existing.id },
      orderBy: { createdAt: "desc" },
    })
    if (versions.length > 10) {
      const excess = versions.slice(10)
      await prisma.pageVersion.deleteMany({
        where: { id: { in: excess.map((v) => v.id) } },
      })
    }

    const updated = await prisma.pageContent.update({
      where: { slug },
      data: {
        title: title || existing.title,
        content: content as any,
        status,
        updatedBy: req.user?.name || "Editor",
      },
      include: {
        versions: {
          orderBy: { createdAt: "desc" },
          take: 10,
        },
      },
    })

    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      userName: req.user?.name || "User",
      userRole: req.user?.role || "MANAGER",
      action: "PAGE_CONTENT_UPDATE",
      entityType: "Content",
      entityId: existing.id,
      details: { slug, title: updated.title },
      req,
    })

    return res.json({ message: "Page saved successfully!", page: updated })
  } catch (error: any) {
    return res.status(500).json({ error: error.message })
  }
})

contentRouter.post("/admin/pages/:slug/restore/:versionId", requireAuth, requireRole(["OWNER", "MANAGER"]), async (req: AuthRequest, res: Response) => {
  try {
    const { slug, versionId } = req.params

    const page = await prisma.pageContent.findUnique({ where: { slug } })
    const version = await prisma.pageVersion.findUnique({ where: { id: versionId } })

    if (!page || !version || version.pageId !== page.id) {
      return res.status(404).json({ error: "Version not found" })
    }

    const restored = await prisma.pageContent.update({
      where: { slug },
      data: {
        content: version.content as any,
        updatedBy: `Restored by ${req.user?.name}`,
      },
      include: {
        versions: {
          orderBy: { createdAt: "desc" },
          take: 10,
        },
      },
    })

    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      userName: req.user?.name || "User",
      userRole: req.user?.role || "MANAGER",
      action: "PAGE_VERSION_RESTORE",
      entityType: "Content",
      entityId: page.id,
      details: { slug, versionId },
      req,
    })

    return res.json({ message: "Previous version restored successfully!", page: restored })
  } catch (error: any) {
    return res.status(500).json({ error: error.message })
  }
})

// -----------------------------------------------------------------------------
// 3. ADMIN: BLOG CMS
// -----------------------------------------------------------------------------
contentRouter.get("/admin/blog", requireAuth, requireRole(["OWNER", "MANAGER"]), async (req: Request, res: Response) => {
  try {
    const { search, category, status, page = "1", limit = "15" } = req.query
    const pageNum = Math.max(1, parseInt(String(page)) || 1)
    const take = Math.min(100, Math.max(1, parseInt(String(limit)) || 15))
    const skip = (pageNum - 1) * take

    const where: any = {}
    if (category && category !== "ALL") where.category = String(category)
    if (status && status !== "ALL") where.status = String(status)
    if (search && String(search).trim()) {
      const q = String(search).trim()
      where.OR = [
        { title: { contains: q, mode: "insensitive" } },
        { excerpt: { contains: q, mode: "insensitive" } },
        { slug: { contains: q, mode: "insensitive" } },
      ]
    }

    const [posts, total] = await Promise.all([
      prisma.blogPost.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: "desc" },
      }),
      prisma.blogPost.count({ where }),
    ])

    return res.json({
      posts,
      pagination: {
        total,
        page: pageNum,
        limit: take,
        pages: Math.ceil(total / take) || 1,
      },
    })
  } catch (error: any) {
    return res.status(500).json({ error: error.message })
  }
})

contentRouter.post("/admin/blog", requireAuth, requireRole(["OWNER", "MANAGER"]), async (req: AuthRequest, res: Response) => {
  try {
    const { title, slug, excerpt, content, coverImage, author, category, tags, status, metaTitle, metaDesc } = req.body

    if (!title || !title.trim()) {
      return res.status(400).json({ error: "Post title is required" })
    }

    const finalSlug = slug && slug.trim()
      ? slug.trim().toLowerCase().replace(/\s+/g, "-")
      : title.trim().toLowerCase().replace(/\s+/g, "-").replace(/[^\w\-]+/g, "")

    const post = await prisma.blogPost.create({
      data: {
        title: title.trim(),
        slug: finalSlug,
        excerpt: excerpt || null,
        content: content || "",
        coverImage: coverImage || "45774.png",
        author: author || "Mehrang Studio",
        category: category || "DESIGN NOTES",
        tags: Array.isArray(tags) ? tags : [],
        status: status || "DRAFT",
        publishedAt: status === "PUBLISHED" ? new Date() : null,
        metaTitle: metaTitle || null,
        metaDesc: metaDesc || null,
      },
    })

    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      userName: req.user?.name || "User",
      userRole: req.user?.role || "MANAGER",
      action: "BLOG_POST_CREATE",
      entityType: "Blog",
      entityId: post.id,
      details: { title: post.title, slug: post.slug },
      req,
    })

    return res.status(201).json(post)
  } catch (error: any) {
    return res.status(500).json({ error: error.message })
  }
})

contentRouter.patch("/admin/blog/:id", requireAuth, requireRole(["OWNER", "MANAGER"]), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    const { title, slug, excerpt, content, coverImage, author, category, tags, status, metaTitle, metaDesc } = req.body

    const updateData: any = {}
    if (title !== undefined) updateData.title = title.trim()
    if (slug !== undefined) updateData.slug = slug.trim().toLowerCase().replace(/\s+/g, "-")
    if (excerpt !== undefined) updateData.excerpt = excerpt
    if (content !== undefined) updateData.content = content
    if (coverImage !== undefined) updateData.coverImage = coverImage
    if (author !== undefined) updateData.author = author
    if (category !== undefined) updateData.category = category
    if (tags !== undefined) updateData.tags = Array.isArray(tags) ? tags : []
    if (status !== undefined) {
      updateData.status = status
      if (status === "PUBLISHED") updateData.publishedAt = new Date()
    }
    if (metaTitle !== undefined) updateData.metaTitle = metaTitle
    if (metaDesc !== undefined) updateData.metaDesc = metaDesc

    const updated = await prisma.blogPost.update({
      where: { id },
      data: updateData,
    })

    return res.json(updated)
  } catch (error: any) {
    return res.status(500).json({ error: error.message })
  }
})

contentRouter.delete("/admin/blog/:id", requireAuth, requireRole(["OWNER", "MANAGER"]), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    await prisma.blogPost.delete({ where: { id } })
    return res.json({ message: "Post deleted successfully" })
  } catch (error: any) {
    return res.status(500).json({ error: error.message })
  }
})

// -----------------------------------------------------------------------------
// 4. ADMIN: FAQS CRUD
// -----------------------------------------------------------------------------
contentRouter.post("/admin/faqs", requireAuth, requireRole(["OWNER", "MANAGER"]), async (req: AuthRequest, res: Response) => {
  try {
    const { question, answer, category = "General", displayOrder = 0 } = req.body
    const faq = await prisma.fAQItem.create({
      data: { question, answer, category, displayOrder: Number(displayOrder) },
    })
    return res.status(201).json(faq)
  } catch (error: any) {
    return res.status(500).json({ error: error.message })
  }
})

contentRouter.patch("/admin/faqs/:id", requireAuth, requireRole(["OWNER", "MANAGER"]), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    const { question, answer, category, displayOrder } = req.body
    const updated = await prisma.fAQItem.update({
      where: { id },
      data: { question, answer, category, displayOrder: displayOrder !== undefined ? Number(displayOrder) : undefined },
    })
    return res.json(updated)
  } catch (error: any) {
    return res.status(500).json({ error: error.message })
  }
})

contentRouter.delete("/admin/faqs/:id", requireAuth, requireRole(["OWNER", "MANAGER"]), async (_req: AuthRequest, res: Response) => {
  try {
    await prisma.fAQItem.delete({ where: { id: _req.params.id } })
    return res.json({ message: "FAQ deleted" })
  } catch (error: any) {
    return res.status(500).json({ error: error.message })
  }
})

// -----------------------------------------------------------------------------
// 5. ADMIN: TESTIMONIALS CRUD
// -----------------------------------------------------------------------------
contentRouter.post("/admin/testimonials", requireAuth, requireRole(["OWNER", "MANAGER"]), async (req: AuthRequest, res: Response) => {
  try {
    const { clientName, clientRole, quote, project, rating = 5, displayOrder = 0 } = req.body
    const item = await prisma.testimonial.create({
      data: { clientName, clientRole, quote, project, rating: Number(rating), displayOrder: Number(displayOrder) },
    })
    return res.status(201).json(item)
  } catch (error: any) {
    return res.status(500).json({ error: error.message })
  }
})

contentRouter.patch("/admin/testimonials/:id", requireAuth, requireRole(["OWNER", "MANAGER"]), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    const { clientName, clientRole, quote, project, rating, displayOrder } = req.body
    const updated = await prisma.testimonial.update({
      where: { id },
      data: {
        clientName,
        clientRole,
        quote,
        project,
        rating: rating !== undefined ? Number(rating) : undefined,
        displayOrder: displayOrder !== undefined ? Number(displayOrder) : undefined,
      },
    })
    return res.json(updated)
  } catch (error: any) {
    return res.status(500).json({ error: error.message })
  }
})

contentRouter.delete("/admin/testimonials/:id", requireAuth, requireRole(["OWNER", "MANAGER"]), async (_req: AuthRequest, res: Response) => {
  try {
    await prisma.testimonial.delete({ where: { id: _req.params.id } })
    return res.json({ message: "Testimonial deleted" })
  } catch (error: any) {
    return res.status(500).json({ error: error.message })
  }
})
