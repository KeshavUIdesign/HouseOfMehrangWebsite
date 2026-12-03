import { Router, Request, Response } from "express"
import { prisma } from "../db"
import { requireAuth, requireRole, logActivity, AuthRequest } from "../middleware/auth"

export const catalogueRouter = Router()

// Auto-seed default collections if none exist
export async function ensureDefaultCollections() {
  try {
    const count = await prisma.collection.count()
    if (count === 0) {
      await prisma.collection.createMany({
        data: [
          {
            name: "Calm",
            slug: "calm",
            description: "Soft botanicals, delicate stems, and powdery hues for restful sanctuaries.",
            displayOrder: 1,
            image: "88bb3.png",
          },
          {
            name: "Playful",
            slug: "playful",
            description: "Lively illustrations, whimsical fauna, and energetic prints for nurseries and creative spaces.",
            displayOrder: 2,
            image: "d9f80.png",
          },
          {
            name: "Heritage",
            slug: "heritage",
            description: "Classical Mughal motifs, intricate court patterns, and timeless architectural arches.",
            displayOrder: 3,
            image: "4b133.png",
          },
          {
            name: "Modern Paneling",
            slug: "modern-paneling",
            description: "Architectural wall paneling textures with clean structural depth.",
            displayOrder: 4,
            image: "f0b0a.png",
          },
        ],
      })
    }
  } catch (err) {
    console.error("Could not ensure default collections:", err)
  }
}

// Helper: Slugify string
function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^\w\-]+/g, "")
    .replace(/\-\-+/g, "-")
    .replace(/^-+/, "")
    .replace(/-+$/, "")
}

// -----------------------------------------------------------------------------
// 1. PRODUCTS: LIST (Admin with search, filters, pagination)
// -----------------------------------------------------------------------------
catalogueRouter.get("/products", requireAuth, requireRole(["OWNER", "MANAGER", "STAFF"]), async (req: Request, res: Response) => {
  try {
    const {
      search,
      collection,
      status,
      type,
      trash = "false",
      page = "1",
      limit = "15",
      sortBy = "createdAt",
      sortOrder = "desc",
    } = req.query

    const isTrash = trash === "true"
    const pageNum = Math.max(1, parseInt(String(page)) || 1)
    const take = Math.min(100, Math.max(1, parseInt(String(limit)) || 15))
    const skip = (pageNum - 1) * take

    const where: any = {}

    // Soft delete filter
    if (isTrash) {
      where.deletedAt = { not: null }
    } else {
      where.deletedAt = null
    }

    if (collection && collection !== "ALL") {
      where.collection = String(collection)
    }

    if (status && status !== "ALL") {
      where.status = String(status)
    }

    if (type && type !== "ALL") {
      where.type = String(type)
    }

    if (search && String(search).trim()) {
      const q = String(search).trim()
      where.OR = [
        { name: { contains: q, mode: "insensitive" } },
        { slug: { contains: q, mode: "insensitive" } },
        { sku: { contains: q, mode: "insensitive" } },
        { shortDescription: { contains: q, mode: "insensitive" } },
      ]
    }

    const orderBy: any = {}
    if (sortBy === "stockQuantity" || sortBy === "price" || sortBy === "name" || sortBy === "createdAt") {
      orderBy[String(sortBy)] = sortOrder === "asc" ? "asc" : "desc"
    } else {
      orderBy.createdAt = "desc"
    }

    const [products, totalCount, totalActive, totalDraft, totalArchived, totalTrash] = await Promise.all([
      prisma.product.findMany({
        where,
        skip,
        take,
        orderBy,
      }),
      prisma.product.count({ where }),
      prisma.product.count({ where: { deletedAt: null, status: "PUBLISHED" } }),
      prisma.product.count({ where: { deletedAt: null, status: "DRAFT" } }),
      prisma.product.count({ where: { deletedAt: null, status: "ARCHIVED" } }),
      prisma.product.count({ where: { deletedAt: { not: null } } }),
    ])

    return res.json({
      products,
      pagination: {
        total: totalCount,
        page: pageNum,
        limit: take,
        pages: Math.ceil(totalCount / take) || 1,
      },
      counts: {
        all: totalActive + totalDraft + totalArchived,
        published: totalActive,
        draft: totalDraft,
        archived: totalArchived,
        trash: totalTrash,
      },
    })
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to load products" })
  }
})

// -----------------------------------------------------------------------------
// 2. PRODUCTS: CREATE
// -----------------------------------------------------------------------------
catalogueRouter.post("/products", requireAuth, requireRole(["OWNER", "MANAGER"]), async (req: AuthRequest, res: Response) => {
  try {
    const {
      name,
      slug: customSlug,
      sku,
      collection = "Calm",
      type = "wallpaper",
      shortDescription = "",
      description = "",
      samplePrice = 250,
      rollPrice = null,
      price = 250,
      pricePerSqFt = null,
      rollSize = "0.53m x 10m / 57 sq.ft.",
      patternRepeat = "Straight repeat 64cm",
      material = "Non-woven luxury paper",
      finish = "Ultra-matte tactile",
      careNotes = "Gently wipeable with damp cloth",
      tags = [],
      status = "PUBLISHED",
      featured = false,
      displayOrder = 0,
      image = "88bb3.png",
      images = [],
      stockQuantity = 50,
      lowStockThreshold = 10,
      allowBackorder = false,
    } = req.body

    if (!name || !name.trim()) {
      return res.status(400).json({ error: "Product name is required" })
    }

    let finalSlug = customSlug && String(customSlug).trim() ? slugify(customSlug) : slugify(name)
    // Check if slug exists
    const existing = await prisma.product.findUnique({ where: { slug: finalSlug } })
    if (existing) {
      finalSlug = `${finalSlug}-${Date.now().toString().slice(-4)}`
    }

    const numStock = Number(stockQuantity) || 0
    const inStock = numStock > 0 || Boolean(allowBackorder)

    const product = await prisma.product.create({
      data: {
        name: name.trim(),
        slug: finalSlug,
        sku: sku ? String(sku).trim() : `HOM-${Date.now().toString().slice(-6)}`,
        collection: String(collection),
        type: String(type).toLowerCase(),
        category: "WALLPAPER",
        shortDescription: shortDescription || null,
        description: description || "",
        samplePrice: Number(samplePrice) || 250,
        rollPrice: rollPrice ? Number(rollPrice) : null,
        price: Number(price) || Number(samplePrice) || 250,
        pricePerSqFt: pricePerSqFt ? Number(pricePerSqFt) : null,
        rollSize: rollSize || null,
        patternRepeat: patternRepeat || null,
        material: material || null,
        finish: finish || null,
        careNotes: careNotes || null,
        tags: Array.isArray(tags) ? tags : [],
        status: status === "DRAFT" || status === "ARCHIVED" ? status : "PUBLISHED",
        featured: Boolean(featured),
        displayOrder: Number(displayOrder) || 0,
        image: image || "88bb3.png",
        images: images,
        stockQuantity: numStock,
        lowStockThreshold: Number(lowStockThreshold) || 10,
        allowBackorder: Boolean(allowBackorder),
        inStock,
      },
    })

    // Record initial stock log
    if (numStock > 0) {
      await prisma.stockLog.create({
        data: {
          productId: product.id,
          userId: req.user?.id,
          oldQuantity: 0,
          newQuantity: numStock,
          changeAmount: numStock,
          reason: "received_stock",
          notes: "Initial inventory setup on product creation",
        },
      })
    }

    // Log Activity
    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      userName: req.user?.name || "User",
      userRole: req.user?.role || "OWNER",
      action: "PRODUCT_CREATE",
      entityType: "Product",
      entityId: product.id,
      details: { name: product.name, slug: product.slug, sku: product.sku },
      req,
    })

    return res.status(201).json(product)
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to create product" })
  }
})

// -----------------------------------------------------------------------------
// 3. PRODUCTS: GET ONE
// -----------------------------------------------------------------------------
catalogueRouter.get("/products/:id", requireAuth, requireRole(["OWNER", "MANAGER", "STAFF"]), async (req: Request, res: Response) => {
  try {
    const { id } = req.params
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        stockLogs: {
          orderBy: { createdAt: "desc" },
          take: 10,
          include: { user: { select: { name: true, email: true } } },
        },
      },
    })

    if (!product) {
      return res.status(404).json({ error: "Product not found" })
    }

    return res.json(product)
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to get product" })
  }
})

// -----------------------------------------------------------------------------
// 4. PRODUCTS: UPDATE
// -----------------------------------------------------------------------------
catalogueRouter.patch("/products/:id", requireAuth, requireRole(["OWNER", "MANAGER"]), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    const existing = await prisma.product.findUnique({ where: { id } })
    if (!existing) {
      return res.status(404).json({ error: "Product not found" })
    }

    const {
      name,
      slug: customSlug,
      sku,
      collection,
      type,
      shortDescription,
      description,
      samplePrice,
      rollPrice,
      price,
      pricePerSqFt,
      rollSize,
      patternRepeat,
      material,
      finish,
      careNotes,
      tags,
      status,
      featured,
      displayOrder,
      image,
      images,
      lowStockThreshold,
      allowBackorder,
    } = req.body

    const updateData: any = {}
    if (name !== undefined) updateData.name = String(name).trim()
    if (customSlug !== undefined) {
      let nextSlug = slugify(customSlug)
      if (nextSlug !== existing.slug) {
        const slugExists = await prisma.product.findUnique({ where: { slug: nextSlug } })
        if (slugExists && slugExists.id !== id) {
          nextSlug = `${nextSlug}-${Date.now().toString().slice(-4)}`
        }
      }
      updateData.slug = nextSlug
    }
    if (sku !== undefined) updateData.sku = sku ? String(sku).trim() : null
    if (collection !== undefined) updateData.collection = String(collection)
    if (type !== undefined) updateData.type = String(type).toLowerCase()
    if (shortDescription !== undefined) updateData.shortDescription = shortDescription
    if (description !== undefined) updateData.description = description
    if (samplePrice !== undefined) updateData.samplePrice = Number(samplePrice)
    if (rollPrice !== undefined) updateData.rollPrice = rollPrice ? Number(rollPrice) : null
    if (price !== undefined) updateData.price = Number(price)
    if (pricePerSqFt !== undefined) updateData.pricePerSqFt = pricePerSqFt ? Number(pricePerSqFt) : null
    if (rollSize !== undefined) updateData.rollSize = rollSize
    if (patternRepeat !== undefined) updateData.patternRepeat = patternRepeat
    if (material !== undefined) updateData.material = material
    if (finish !== undefined) updateData.finish = finish
    if (careNotes !== undefined) updateData.careNotes = careNotes
    if (tags !== undefined) updateData.tags = Array.isArray(tags) ? tags : []
    if (status !== undefined) updateData.status = status
    if (featured !== undefined) updateData.featured = Boolean(featured)
    if (displayOrder !== undefined) updateData.displayOrder = Number(displayOrder)
    if (image !== undefined) updateData.image = image
    if (images !== undefined) updateData.images = images
    if (lowStockThreshold !== undefined) updateData.lowStockThreshold = Number(lowStockThreshold)
    if (allowBackorder !== undefined) {
      updateData.allowBackorder = Boolean(allowBackorder)
      updateData.inStock = existing.stockQuantity > 0 || Boolean(allowBackorder)
    }

    const updated = await prisma.product.update({
      where: { id },
      data: updateData,
    })

    // Log activity
    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      userName: req.user?.name || "User",
      userRole: req.user?.role || "OWNER",
      action: "PRODUCT_UPDATE",
      entityType: "Product",
      entityId: id,
      details: { changes: Object.keys(updateData) },
      req,
    })

    return res.json(updated)
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to update product" })
  }
})

// -----------------------------------------------------------------------------
// 5. PRODUCTS: DUPLICATE
// -----------------------------------------------------------------------------
catalogueRouter.post("/products/:id/duplicate", requireAuth, requireRole(["OWNER", "MANAGER"]), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    const original = await prisma.product.findUnique({ where: { id } })
    if (!original) {
      return res.status(404).json({ error: "Product not found" })
    }

    const uniqueSuffix = Date.now().toString().slice(-4)
    const newSlug = `${original.slug}-copy-${uniqueSuffix}`
    const newSku = original.sku ? `${original.sku}-CPY-${uniqueSuffix}` : null

    const duplicate = await prisma.product.create({
      data: {
        name: `${original.name} (Copy)`,
        slug: newSlug,
        sku: newSku,
        collection: original.collection,
        type: original.type,
        category: original.category,
        shortDescription: original.shortDescription,
        description: original.description,
        samplePrice: original.samplePrice,
        rollPrice: original.rollPrice,
        price: original.price,
        pricePerSqFt: original.pricePerSqFt,
        rollSize: original.rollSize,
        patternRepeat: original.patternRepeat,
        material: original.material,
        finish: original.finish,
        careNotes: original.careNotes,
        tags: original.tags,
        status: "DRAFT",
        featured: false,
        displayOrder: original.displayOrder + 1,
        image: original.image,
        images: original.images || undefined,
        stockQuantity: 0,
        lowStockThreshold: original.lowStockThreshold,
        allowBackorder: original.allowBackorder,
        inStock: original.allowBackorder,
      },
    })

    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      userName: req.user?.name || "User",
      userRole: req.user?.role || "OWNER",
      action: "PRODUCT_DUPLICATE",
      entityType: "Product",
      entityId: duplicate.id,
      details: { originalId: id, originalName: original.name, newName: duplicate.name },
      req,
    })

    return res.status(201).json(duplicate)
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to duplicate product" })
  }
})

// -----------------------------------------------------------------------------
// 6. PRODUCTS: SOFT DELETE
// -----------------------------------------------------------------------------
catalogueRouter.delete("/products/:id", requireAuth, requireRole(["OWNER", "MANAGER"]), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    const product = await prisma.product.findUnique({ where: { id } })
    if (!product) {
      return res.status(404).json({ error: "Product not found" })
    }

    const updated = await prisma.product.update({
      where: { id },
      data: { deletedAt: new Date() },
    })

    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      userName: req.user?.name || "User",
      userRole: req.user?.role || "OWNER",
      action: "PRODUCT_SOFT_DELETE",
      entityType: "Product",
      entityId: id,
      details: { name: product.name, slug: product.slug },
      req,
    })

    return res.json({ message: "Product moved to trash (30-day restore available)", product: updated })
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to delete product" })
  }
})

// -----------------------------------------------------------------------------
// 7. PRODUCTS: RESTORE FROM TRASH
// -----------------------------------------------------------------------------
catalogueRouter.post("/products/:id/restore", requireAuth, requireRole(["OWNER", "MANAGER"]), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    const product = await prisma.product.findUnique({ where: { id } })
    if (!product) {
      return res.status(404).json({ error: "Product not found" })
    }

    const restored = await prisma.product.update({
      where: { id },
      data: { deletedAt: null },
    })

    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      userName: req.user?.name || "User",
      userRole: req.user?.role || "OWNER",
      action: "PRODUCT_RESTORE",
      entityType: "Product",
      entityId: id,
      details: { name: product.name },
      req,
    })

    return res.json({ message: "Product restored successfully", product: restored })
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to restore product" })
  }
})

// -----------------------------------------------------------------------------
// 8. PRODUCTS: PERMANENT DELETE (Owner Only)
// -----------------------------------------------------------------------------
catalogueRouter.delete("/products/:id/permanent", requireAuth, requireRole(["OWNER"]), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    const product = await prisma.product.findUnique({ where: { id } })
    if (!product) {
      return res.status(404).json({ error: "Product not found" })
    }

    await prisma.product.delete({ where: { id } })

    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      userName: req.user?.name || "User",
      userRole: req.user?.role || "OWNER",
      action: "PRODUCT_PERMANENT_DELETE",
      entityType: "Product",
      entityId: id,
      details: { name: product.name, slug: product.slug },
      req,
    })

    return res.json({ message: "Product permanently deleted from database" })
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to permanently delete product" })
  }
})

// -----------------------------------------------------------------------------
// 9. PRODUCTS: BULK ACTIONS
// -----------------------------------------------------------------------------
catalogueRouter.post("/products/bulk", requireAuth, requireRole(["OWNER", "MANAGER"]), async (req: AuthRequest, res: Response) => {
  try {
    const { action, ids, collection } = req.body

    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: "No product IDs provided" })
    }

    let result: any = {}

    if (action === "publish") {
      result = await prisma.product.updateMany({
        where: { id: { in: ids } },
        data: { status: "PUBLISHED" },
      })
    } else if (action === "unpublish") {
      result = await prisma.product.updateMany({
        where: { id: { in: ids } },
        data: { status: "DRAFT" },
      })
    } else if (action === "archive") {
      result = await prisma.product.updateMany({
        where: { id: { in: ids } },
        data: { status: "ARCHIVED" },
      })
    } else if (action === "delete") {
      result = await prisma.product.updateMany({
        where: { id: { in: ids } },
        data: { deletedAt: new Date() },
      })
    } else if (action === "change_collection") {
      if (!collection) {
        return res.status(400).json({ error: "Target collection name is required" })
      }
      result = await prisma.product.updateMany({
        where: { id: { in: ids } },
        data: { collection: String(collection) },
      })
    } else {
      return res.status(400).json({ error: "Invalid bulk action" })
    }

    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      userName: req.user?.name || "User",
      userRole: req.user?.role || "OWNER",
      action: "PRODUCT_BULK_ACTION",
      entityType: "Product",
      details: { action, count: result.count, ids },
      req,
    })

    return res.json({ message: `Successfully updated ${result.count} products`, count: result.count })
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Bulk action failed" })
  }
})

// -----------------------------------------------------------------------------
// 10. PRODUCTS: EXPORT CSV
// -----------------------------------------------------------------------------
catalogueRouter.get("/products/export-csv", requireAuth, requireRole(["OWNER", "MANAGER", "STAFF"]), async (_req: Request, res: Response) => {
  try {
    const products = await prisma.product.findMany({
      where: { deletedAt: null },
      orderBy: { name: "asc" },
    })

    const headers = [
      "ID",
      "Name",
      "Slug",
      "SKU",
      "Collection",
      "Type",
      "Status",
      "Sample Price (INR)",
      "Roll Price (INR)",
      "Price Per SqFt (INR)",
      "Stock Quantity",
      "Low Stock Threshold",
      "Allow Backorder",
      "In Stock",
      "Featured",
      "Material",
      "Finish",
      "Tags",
      "Image",
      "Short Description",
    ]

    const rows = products.map((p) => [
      `"${p.id}"`,
      `"${p.name.replace(/"/g, '""')}"`,
      `"${p.slug}"`,
      `"${p.sku || ""}"`,
      `"${p.collection}"`,
      `"${p.type}"`,
      `"${p.status}"`,
      p.samplePrice,
      p.rollPrice || "",
      p.pricePerSqFt || "",
      p.stockQuantity,
      p.lowStockThreshold,
      p.allowBackorder ? "YES" : "NO",
      p.inStock ? "YES" : "NO",
      p.featured ? "YES" : "NO",
      `"${(p.material || "").replace(/"/g, '""')}"`,
      `"${(p.finish || "").replace(/"/g, '""')}"`,
      `"${p.tags.join("; ")}"`,
      `"${p.image}"`,
      `"${(p.shortDescription || "").replace(/"/g, '""')}"`,
    ])

    const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n")

    res.setHeader("Content-Type", "text/csv")
    res.setHeader("Content-Disposition", `attachment; filename=house-of-mehrang-catalogue-${new Date().toISOString().slice(0, 10)}.csv`)
    return res.send(csvContent)
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to export CSV" })
  }
})

// -----------------------------------------------------------------------------
// 11. PRODUCTS: IMPORT CSV
// -----------------------------------------------------------------------------
catalogueRouter.post("/products/import-csv", requireAuth, requireRole(["OWNER", "MANAGER"]), async (req: AuthRequest, res: Response) => {
  try {
    const { csvData } = req.body
    if (!csvData || typeof csvData !== "string") {
      return res.status(400).json({ error: "CSV data is required" })
    }

    const lines = csvData.trim().split(/\r?\n/)
    if (lines.length < 2) {
      return res.status(400).json({ error: "CSV file must contain a header and at least one data row" })
    }

    const header = lines[0].split(",").map((h) => h.trim().replace(/^"|"$/g, "").toLowerCase())
    let createdCount = 0
    let updatedCount = 0

    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim()
      if (!line) continue

      // Simple regex split for CSV handling quoted values
      const cols: string[] = []
      let match: RegExpExecArray | null
      const re = /(?:,|\n|^)("(?:(?:"")*[^"]*)*"|[^",\n]*|(?:\n|$))/g
      while ((match = re.exec(line)) !== null && match.index < line.length) {
        let val = match[1] || ""
        if (val.startsWith('"') && val.endsWith('"')) {
          val = val.slice(1, -1).replace(/""/g, '"')
        }
        cols.push(val.trim())
      }

      const getCol = (name: string): string => {
        const idx = header.findIndex((h) => h.includes(name.toLowerCase()))
        return idx !== -1 && cols[idx] !== undefined ? cols[idx] : ""
      }

      const name = getCol("name")
      if (!name) continue

      const slug = getCol("slug") || slugify(name)
      const sku = getCol("sku") || `HOM-${Date.now().toString().slice(-6)}-${i}`
      const collection = getCol("collection") || "Calm"
      const type = getCol("type") || "wallpaper"
      const samplePrice = parseFloat(getCol("sample price") || "250") || 250
      const rollPrice = parseFloat(getCol("roll price") || "0") || null
      const stockQuantity = parseInt(getCol("stock") || "50") || 50
      const lowStockThreshold = parseInt(getCol("threshold") || "10") || 10
      const image = getCol("image") || "88bb3.png"
      const shortDescription = getCol("short description") || ""

      const existing = await prisma.product.findFirst({
        where: {
          OR: [{ slug }, { sku }],
        },
      })

      if (existing) {
        await prisma.product.update({
          where: { id: existing.id },
          data: {
            name,
            collection,
            type,
            samplePrice,
            rollPrice,
            stockQuantity,
            lowStockThreshold,
            image,
            shortDescription,
            inStock: stockQuantity > 0,
          },
        })
        updatedCount++
      } else {
        await prisma.product.create({
          data: {
            name,
            slug,
            sku,
            collection,
            type,
            samplePrice,
            rollPrice,
            price: samplePrice,
            stockQuantity,
            lowStockThreshold,
            image,
            shortDescription,
            inStock: stockQuantity > 0,
            status: "PUBLISHED",
          },
        })
        createdCount++
      }
    }

    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      userName: req.user?.name || "User",
      userRole: req.user?.role || "OWNER",
      action: "PRODUCT_CSV_IMPORT",
      entityType: "Product",
      details: { createdCount, updatedCount, totalRows: lines.length - 1 },
      req,
    })

    return res.json({
      message: `CSV imported successfully: ${createdCount} created, ${updatedCount} updated`,
      createdCount,
      updatedCount,
    })
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to import CSV" })
  }
})

// -----------------------------------------------------------------------------
// 12. COLLECTIONS: CRUD
// -----------------------------------------------------------------------------
catalogueRouter.get("/collections", async (_req: Request, res: Response) => {
  try {
    const collections = await prisma.collection.findMany({
      orderBy: { displayOrder: "asc" },
      include: {
        _count: {
          select: { products: { where: { deletedAt: null } } },
        },
      },
    })
    return res.json(collections)
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to load collections" })
  }
})

catalogueRouter.post("/collections", requireAuth, requireRole(["OWNER", "MANAGER"]), async (req: AuthRequest, res: Response) => {
  try {
    const { name, slug: customSlug, description, image, displayOrder = 0, isHidden = false } = req.body
    if (!name || !name.trim()) {
      return res.status(400).json({ error: "Collection name is required" })
    }

    let finalSlug = customSlug && String(customSlug).trim() ? slugify(customSlug) : slugify(name)
    const exists = await prisma.collection.findUnique({ where: { slug: finalSlug } })
    if (exists) {
      finalSlug = `${finalSlug}-${Date.now().toString().slice(-4)}`
    }

    const collection = await prisma.collection.create({
      data: {
        name: name.trim(),
        slug: finalSlug,
        description: description || null,
        image: image || null,
        displayOrder: Number(displayOrder) || 0,
        isHidden: Boolean(isHidden),
      },
    })

    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      userName: req.user?.name || "User",
      userRole: req.user?.role || "OWNER",
      action: "COLLECTION_CREATE",
      entityType: "Collection",
      entityId: collection.id,
      details: { name: collection.name, slug: collection.slug },
      req,
    })

    return res.status(201).json(collection)
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to create collection" })
  }
})

catalogueRouter.patch("/collections/:id", requireAuth, requireRole(["OWNER", "MANAGER"]), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    const { name, slug: customSlug, description, image, displayOrder, isHidden } = req.body

    const updateData: any = {}
    if (name !== undefined) updateData.name = String(name).trim()
    if (customSlug !== undefined) updateData.slug = slugify(customSlug)
    if (description !== undefined) updateData.description = description
    if (image !== undefined) updateData.image = image
    if (displayOrder !== undefined) updateData.displayOrder = Number(displayOrder)
    if (isHidden !== undefined) updateData.isHidden = Boolean(isHidden)

    const updated = await prisma.collection.update({
      where: { id },
      data: updateData,
    })

    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      userName: req.user?.name || "User",
      userRole: req.user?.role || "OWNER",
      action: "COLLECTION_UPDATE",
      entityType: "Collection",
      entityId: id,
      details: updateData,
      req,
    })

    return res.json(updated)
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to update collection" })
  }
})

catalogueRouter.delete("/collections/:id", requireAuth, requireRole(["OWNER", "MANAGER"]), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    const collection = await prisma.collection.findUnique({
      where: { id },
      include: { _count: { select: { products: true } } },
    })

    if (!collection) {
      return res.status(404).json({ error: "Collection not found" })
    }

    if (collection._count.products > 0) {
      return res.status(400).json({
        error: `Cannot delete collection with ${collection._count.products} associated products. Reassign or delete the products first, or mark the collection as hidden.`,
      })
    }

    await prisma.collection.delete({ where: { id } })

    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      userName: req.user?.name || "User",
      userRole: req.user?.role || "OWNER",
      action: "COLLECTION_DELETE",
      entityType: "Collection",
      entityId: id,
      details: { name: collection.name },
      req,
    })

    return res.json({ message: "Collection deleted successfully" })
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to delete collection" })
  }
})
