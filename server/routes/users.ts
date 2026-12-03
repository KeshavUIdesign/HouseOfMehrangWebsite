import { Router, Response } from "express"
import bcrypt from "bcryptjs"
import { prisma } from "../db"
import { AuthenticatedRequest, requireAuth, requireRole, logActivity } from "../middleware/auth"

export const usersRouter = Router()

// All user management routes require valid authentication and OWNER role
usersRouter.use(requireAuth)
usersRouter.use(requireRole(["OWNER"]))

// 1. List Users
usersRouter.get("/", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { search, role, status } = req.query

    const where: any = {}

    if (search) {
      where.OR = [
        { name: { contains: String(search), mode: "insensitive" } },
        { email: { contains: String(search), mode: "insensitive" } },
      ]
    }

    if (role && ["OWNER", "MANAGER", "STAFF", "CUSTOMER"].includes(String(role))) {
      where.role = String(role)
    }

    if (status === "active") where.isActive = true
    if (status === "inactive") where.isActive = false

    const users = await prisma.user.findMany({
      where,
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        role: true,
        isActive: true,
        lastLogin: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    })

    return res.json(users)
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to list users." })
  }
})

// 2. Invite / Create Admin User
usersRouter.post("/", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { email, name, role, password, phone } = req.body

    if (!email || !name || !role) {
      return res.status(400).json({ error: "Email, name, and role are required." })
    }

    if (!["OWNER", "MANAGER", "STAFF"].includes(role)) {
      return res.status(400).json({ error: "Invalid role. Must be OWNER, MANAGER, or STAFF." })
    }

    const cleanEmail = String(email).trim().toLowerCase()

    const existing = await prisma.user.findUnique({ where: { email: cleanEmail } })
    if (existing) {
      return res.status(409).json({ error: "A user with this email address already exists." })
    }

    // Default or provided password
    const userPassword = password || "Mehrang@2026!"
    const salt = await bcrypt.genSalt(10)
    const passwordHash = await bcrypt.hash(userPassword, salt)

    const newUser = await prisma.user.create({
      data: {
        email: cleanEmail,
        name,
        phone: phone || null,
        role,
        passwordHash,
        isActive: true,
        mustChangePassword: true,
      },
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        role: true,
        isActive: true,
        mustChangePassword: true,
        createdAt: true,
      },
    })

    await logActivity(req, {
      action: "USER_INVITE",
      entityType: "User",
      entityId: newUser.id,
      details: { email: cleanEmail, name, role },
    })

    return res.status(201).json({
      success: true,
      user: newUser,
      message: `User created successfully with role ${role}.`,
    })
  } catch (error: any) {
    console.error("Create user error:", error)
    return res.status(500).json({ error: "Failed to create user." })
  }
})

// 3. Update User (Role, Active Status, Name)
usersRouter.patch("/:id", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params
    const { role, isActive, name, phone, newPassword } = req.body

    const existing = await prisma.user.findUnique({ where: { id } })
    if (!existing) {
      return res.status(404).json({ error: "User not found." })
    }

    // Prevent Owner from deactivating or demoting their own account
    if (req.user?.id === id && (isActive === false || (role && role !== "OWNER"))) {
      return res.status(400).json({ error: "You cannot deactivate or demote your own Owner account." })
    }

    const data: any = {}
    if (role && ["OWNER", "MANAGER", "STAFF"].includes(role)) data.role = role
    if (typeof isActive === "boolean") data.isActive = isActive
    if (name) data.name = name
    if (phone !== undefined) data.phone = phone

    if (newPassword && newPassword.length >= 8) {
      const salt = await bcrypt.genSalt(10)
      data.passwordHash = await bcrypt.hash(newPassword, salt)
    }

    const updated = await prisma.user.update({
      where: { id },
      data,
      select: {
        id: true,
        email: true,
        name: true,
        phone: true,
        role: true,
        isActive: true,
        updatedAt: true,
      },
    })

    await logActivity(req, {
      action: isActive === false ? "USER_DEACTIVATE" : "USER_UPDATE",
      entityType: "User",
      entityId: id,
      details: {
        changes: { role, isActive, name },
        targetEmail: existing.email,
      },
    })

    return res.json({ success: true, user: updated })
  } catch (error: any) {
    return res.status(500).json({ error: "Failed to update user." })
  }
})

// 4. Delete User (Hard delete)
usersRouter.delete("/:id", async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { id } = req.params

    if (req.user?.id === id) {
      return res.status(400).json({ error: "You cannot delete your own Owner account." })
    }

    const existing = await prisma.user.findUnique({ where: { id } })
    if (!existing) {
      return res.status(404).json({ error: "User not found." })
    }

    await prisma.user.delete({ where: { id } })

    await logActivity(req, {
      action: "USER_DELETE",
      entityType: "User",
      entityId: id,
      details: { deletedEmail: existing.email, name: existing.name },
    })

    return res.json({ success: true, message: "User deleted successfully." })
  } catch (error: any) {
    return res.status(500).json({ error: "Failed to delete user." })
  }
})
