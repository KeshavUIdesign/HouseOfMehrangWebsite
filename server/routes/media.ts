import { Router, Request, Response } from "express"
import path from "node:path"
import fs from "node:fs/promises"
import { existsSync, readdirSync, statSync } from "node:fs"
import { prisma } from "../db"
import { requireAuth, requireRole, logActivity, AuthRequest } from "../middleware/auth"

export const mediaRouter = Router()

const UPLOADS_DIR = path.join(process.cwd(), "public/assets/uploads")
const ASSETS_DIR = path.join(process.cwd(), "public/assets")

// Allowed MIME types and extensions
const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/svg+xml": "svg",
  "video/mp4": "mp4",
  "video/webm": "webm",
}

// Ensure uploads directory exists
async function ensureUploadsDir() {
  if (!existsSync(UPLOADS_DIR)) {
    await fs.mkdir(UPLOADS_DIR, { recursive: true })
  }
}

// Auto-seed existing media from public/assets into MediaFile if empty
export async function ensureInitialMediaLibrary() {
  try {
    const count = await prisma.mediaFile.count()
    if (count > 0) return

    if (!existsSync(ASSETS_DIR)) return

    const files = readdirSync(ASSETS_DIR)
    const mediaToInsert: any[] = []

    for (const f of files) {
      const ext = path.extname(f).toLowerCase().replace(".", "")
      let mimeType = ""
      let folder = "General"

      if (ext === "png") mimeType = "image/png"
      else if (ext === "jpg" || ext === "jpeg") mimeType = "image/jpeg"
      else if (ext === "webp") mimeType = "image/webp"
      else if (ext === "svg") mimeType = "image/svg+xml"
      else if (ext === "mp4") {
        mimeType = "video/mp4"
        folder = "Videos"
      } else if (ext === "webm") {
        mimeType = "video/webm"
        folder = "Videos"
      } else {
        continue
      }

      if (mimeType.startsWith("image/")) {
        folder = "Wallpapers"
      }

      const filePath = path.join(ASSETS_DIR, f)
      try {
        const stats = statSync(filePath)
        if (stats.isFile()) {
          mediaToInsert.push({
            filename: f,
            url: `/assets/${f}`,
            folder,
            mimeType,
            size: stats.size,
            isSystem: true,
            altText: f.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " "),
          })
        }
      } catch {
        // Skip unreadable files
      }
    }

    if (mediaToInsert.length > 0) {
      await prisma.mediaFile.createMany({
        data: mediaToInsert,
        skipDuplicates: true,
      })
    }
  } catch (err) {
    console.error("Could not index initial media library:", err)
  }
}

// Helper: Check if media URL or filename is used in products
async function checkMediaUsage(filename: string, url: string) {
  const products = await prisma.product.findMany({
    where: {
      OR: [
        { image: filename },
        { image: url },
        { image: { contains: filename } },
      ],
      deletedAt: null,
    },
    select: { id: true, name: true, slug: true },
  })

  return products
}

// -----------------------------------------------------------------------------
// 1. LIST MEDIA
// -----------------------------------------------------------------------------
mediaRouter.get("/", requireAuth, requireRole(["OWNER", "MANAGER", "STAFF"]), async (req: Request, res: Response) => {
  try {
    const { folder, search, type, showSystem = "false", page = "1", limit = "30" } = req.query
    const pageNum = Math.max(1, parseInt(String(page)) || 1)
    const take = Math.min(100, Math.max(1, parseInt(String(limit)) || 30))
    const skip = (pageNum - 1) * take

    const where: any = {}

    // System assets are hidden by default unless explicitly toggled on
    if (showSystem !== "true") {
      where.isSystem = false
    }

    if (folder && folder !== "ALL") {
      where.folder = String(folder)
    }

    if (type === "images") {
      where.mimeType = { startsWith: "image/" }
    } else if (type === "videos") {
      where.mimeType = { startsWith: "video/" }
    }

    if (search && String(search).trim()) {
      const q = String(search).trim()
      where.OR = [
        { filename: { contains: q, mode: "insensitive" } },
        { altText: { contains: q, mode: "insensitive" } },
      ]
    }

    const [media, total] = await Promise.all([
      prisma.mediaFile.findMany({
        where,
        skip,
        take,
        orderBy: { createdAt: "desc" },
      }),
      prisma.mediaFile.count({ where }),
    ])

    return res.json({
      media,
      pagination: {
        total,
        page: pageNum,
        limit: take,
        pages: Math.ceil(total / take) || 1,
      },
    })
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to load media" })
  }
})

// -----------------------------------------------------------------------------
// 2. LIST FOLDERS
// -----------------------------------------------------------------------------
mediaRouter.get("/folders", requireAuth, requireRole(["OWNER", "MANAGER", "STAFF"]), async (_req: Request, res: Response) => {
  try {
    const all = await prisma.mediaFile.findMany({
      select: { folder: true },
    })

    const folderMap: Record<string, number> = {
      All: all.length,
      Wallpapers: 0,
      Videos: 0,
      General: 0,
    }

    for (const item of all) {
      folderMap[item.folder] = (folderMap[item.folder] || 0) + 1
    }

    const folders = Object.entries(folderMap).map(([name, count]) => ({
      name,
      count,
    }))

    return res.json(folders)
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to load folders" })
  }
})

// -----------------------------------------------------------------------------
// 3. UPLOAD MEDIA (Base64 file with validation)
// -----------------------------------------------------------------------------
mediaRouter.post("/upload", requireAuth, requireRole(["OWNER", "MANAGER"]), async (req: AuthRequest, res: Response) => {
  try {
    await ensureUploadsDir()

    const { filename, data, folder = "General", altText } = req.body

    if (!filename || !data) {
      return res.status(400).json({ error: "Filename and file data are required" })
    }

    // Parse base64 data URL e.g. "data:image/png;base64,iVBORw0KGgo..."
    let base64Content = data
    let mimeType = ""

    const matches = data.match(/^data:([a-zA-Z0-9\/\+\-\.]+);base64,(.+)$/)
    if (matches) {
      mimeType = matches[1].toLowerCase()
      base64Content = matches[2]
    } else {
      // Deduce from extension
      const ext = path.extname(filename).toLowerCase().replace(".", "")
      if (ext === "png") mimeType = "image/png"
      else if (ext === "jpg" || ext === "jpeg") mimeType = "image/jpeg"
      else if (ext === "webp") mimeType = "image/webp"
      else if (ext === "svg") mimeType = "image/svg+xml"
      else if (ext === "mp4") mimeType = "video/mp4"
      else if (ext === "webm") mimeType = "video/webm"
    }

    if (!ALLOWED_TYPES[mimeType]) {
      return res.status(400).json({
        error: `Unsupported file type: ${mimeType || "unknown"}. Allowed formats: JPG, PNG, WebP, SVG, MP4, WebM.`,
      })
    }

    const buffer = Buffer.from(base64Content, "base64")
    const fileSize = buffer.length

    // Max size: 50MB for video, 15MB for images
    const isVideo = mimeType.startsWith("video/")
    const maxSizeBytes = isVideo ? 50 * 1024 * 1024 : 15 * 1024 * 1024
    if (fileSize > maxSizeBytes) {
      return res.status(400).json({
        error: `File is too large (${(fileSize / (1024 * 1024)).toFixed(1)}MB). Max limit is ${isVideo ? "50MB for videos" : "15MB for images"}.`,
      })
    }

    // Sanitize filename and create unique name
    const cleanExt = ALLOWED_TYPES[mimeType]
    const baseName = path
      .basename(filename, path.extname(filename))
      .replace(/[^a-zA-Z0-9\-_]/g, "-")
      .slice(0, 40)
    const uniqueFilename = `${Date.now()}-${baseName}.${cleanExt}`
    const diskPath = path.join(UPLOADS_DIR, uniqueFilename)

    await fs.writeFile(diskPath, buffer)

    const publicUrl = `/assets/uploads/${uniqueFilename}`

    const record = await prisma.mediaFile.create({
      data: {
        filename: uniqueFilename,
        url: publicUrl,
        folder: String(folder).trim() || "General",
        mimeType,
        size: fileSize,
        altText: altText ? String(altText).trim() : baseName.replace(/[-_]/g, " "),
      },
    })

    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      userName: req.user?.name || "User",
      userRole: req.user?.role || "OWNER",
      action: "MEDIA_UPLOAD",
      entityType: "Media",
      entityId: record.id,
      details: { filename: uniqueFilename, size: fileSize, mimeType, folder },
      req,
    })

    return res.status(201).json(record)
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to upload file" })
  }
})

// -----------------------------------------------------------------------------
// 4. UPDATE MEDIA DETAILS (Alt text, folder, rename)
// -----------------------------------------------------------------------------
mediaRouter.patch("/:id", requireAuth, requireRole(["OWNER", "MANAGER"]), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    const { altText, folder } = req.body

    const existing = await prisma.mediaFile.findUnique({ where: { id } })
    if (!existing) {
      return res.status(404).json({ error: "Media file not found" })
    }

    // System assets cannot be deleted
    if (existing.isSystem) {
      return res.status(403).json({ error: "System assets are required by the website layout and cannot be deleted." })
    }

    const updateData: any = {}
    if (altText !== undefined) updateData.altText = String(altText).trim()
    if (folder !== undefined) updateData.folder = String(folder).trim() || "General"

    const updated = await prisma.mediaFile.update({
      where: { id },
      data: updateData,
    })

    return res.json(updated)
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to update media details" })
  }
})

// -----------------------------------------------------------------------------
// 5. REPLACE MEDIA FILE (Keep URL, replace binary)
// -----------------------------------------------------------------------------
mediaRouter.post("/:id/replace", requireAuth, requireRole(["OWNER", "MANAGER"]), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    const { data } = req.body

    if (!data) {
      return res.status(400).json({ error: "Replacement file data is required" })
    }

    const existing = await prisma.mediaFile.findUnique({ where: { id } })
    if (!existing) {
      return res.status(404).json({ error: "Media file not found" })
    }

    // System assets cannot be deleted
    if (existing.isSystem) {
      return res.status(403).json({ error: "System assets are required by the website layout and cannot be deleted." })
    }

    let base64Content = data
    const matches = data.match(/^data:([a-zA-Z0-9\/\+\-\.]+);base64,(.+)$/)
    if (matches) {
      base64Content = matches[2]
    }

    const buffer = Buffer.from(base64Content, "base64")
    const diskPath = existing.url.startsWith("/assets/uploads/")
      ? path.join(UPLOADS_DIR, existing.filename)
      : path.join(ASSETS_DIR, existing.filename)

    await fs.writeFile(diskPath, buffer)

    const updated = await prisma.mediaFile.update({
      where: { id },
      data: { size: buffer.length },
    })

    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      userName: req.user?.name || "User",
      userRole: req.user?.role || "OWNER",
      action: "MEDIA_REPLACE",
      entityType: "Media",
      entityId: id,
      details: { filename: existing.filename, newSize: buffer.length },
      req,
    })

    return res.json({ message: "File replaced successfully", media: updated })
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to replace file" })
  }
})

// -----------------------------------------------------------------------------
// 6. DELETE MEDIA FILE (With usage check)
// -----------------------------------------------------------------------------
mediaRouter.delete("/:id", requireAuth, requireRole(["OWNER", "MANAGER"]), async (req: AuthRequest, res: Response) => {
  try {
    const { id } = req.params
    const { force = "false" } = req.query

    const existing = await prisma.mediaFile.findUnique({ where: { id } })
    if (!existing) {
      return res.status(404).json({ error: "Media file not found" })
    }

    // System assets cannot be deleted
    if (existing.isSystem) {
      return res.status(403).json({ error: "System assets are required by the website layout and cannot be deleted." })
    }

    // Check if in use
    const usedInProducts = await checkMediaUsage(existing.filename, existing.url)
    if (usedInProducts.length > 0 && force !== "true") {
      return res.status(409).json({
        warning: `This media file is currently in use by ${usedInProducts.length} product(s). Deleting it will cause broken image links.`,
        products: usedInProducts.map((p) => ({ id: p.id, name: p.name, slug: p.slug })),
        requiresConfirmation: true,
      })
    }

    // Delete DB record
    await prisma.mediaFile.delete({ where: { id } })

    // If it was an upload, delete physical file safely
    if (existing.url.startsWith("/assets/uploads/")) {
      const diskPath = path.join(UPLOADS_DIR, existing.filename)
      if (existsSync(diskPath)) {
        await fs.unlink(diskPath).catch(() => {})
      }
    }

    await logActivity({
      userId: req.user?.id,
      userEmail: req.user?.email || "system",
      userName: req.user?.name || "User",
      userRole: req.user?.role || "OWNER",
      action: "MEDIA_DELETE",
      entityType: "Media",
      entityId: id,
      details: { filename: existing.filename, url: existing.url, wasInUse: usedInProducts.length > 0 },
      req,
    })

    return res.json({ message: "Media file deleted successfully" })
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to delete media file" })
  }
})
