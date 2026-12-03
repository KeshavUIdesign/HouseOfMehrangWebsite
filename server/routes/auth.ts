import { Router, Request, Response } from "express"
import bcrypt from "bcryptjs"
import crypto from "node:crypto"
import { prisma } from "../db"
import { signToken, requireAuth, logActivity, AuthenticatedRequest } from "../middleware/auth"

export const authRouter = Router()

// In-memory rate limiting map (IP/Email -> attempts count & timestamp)
interface RateLimitRecord {
  attempts: number
  firstAttemptTime: number
}
const loginRateLimit = new Map<string, RateLimitRecord>()

function checkRateLimit(key: string): { allowed: boolean; remainingMinutes: number } {
  const record = loginRateLimit.get(key)
  const now = Date.now()
  const WINDOW_MS = 15 * 60 * 1000 // 15 minutes
  const MAX_ATTEMPTS = 5

  if (!record) {
    loginRateLimit.set(key, { attempts: 1, firstAttemptTime: now })
    return { allowed: true, remainingMinutes: 15 }
  }

  if (now - record.firstAttemptTime > WINDOW_MS) {
    loginRateLimit.set(key, { attempts: 1, firstAttemptTime: now })
    return { allowed: true, remainingMinutes: 15 }
  }

  if (record.attempts >= MAX_ATTEMPTS) {
    const remainingMs = WINDOW_MS - (now - record.firstAttemptTime)
    const remainingMinutes = Math.ceil(remainingMs / 60000)
    return { allowed: false, remainingMinutes }
  }

  record.attempts += 1
  return { allowed: true, remainingMinutes: 15 }
}

function clearRateLimit(key: string) {
  loginRateLimit.delete(key)
}

// 0. Check Setup Status: Is there an existing Owner?
authRouter.get("/setup-status", async (_req: Request, res: Response) => {
  try {
    const ownerCount = await prisma.user.count({ where: { role: "OWNER" } })
    return res.json({ hasOwner: ownerCount > 0 })
  } catch (error: any) {
    return res.status(500).json({ error: "Failed to verify setup status." })
  }
})

// 0.1 Setup First Owner (One-Time Setup: only succeeds when zero owners exist)
authRouter.post("/setup-first-owner", async (req: Request, res: Response) => {
  try {
    const existingOwners = await prisma.user.count({ where: { role: "OWNER" } })
    if (existingOwners > 0) {
      return res.status(403).json({ error: "First owner setup is already completed. Please log in." })
    }

    const { name, email, password, phone } = req.body
    if (!name || !email || !password) {
      return res.status(400).json({ error: "Name, email, and password are required." })
    }

    const cleanEmail = String(email).trim().toLowerCase()
    if (password.length < 8) {
      return res.status(400).json({ error: "Password must be at least 8 characters long." })
    }

    const salt = await bcrypt.genSalt(12)
    const passwordHash = await bcrypt.hash(password, salt)

    const owner = await prisma.user.create({
      data: {
        name: String(name).trim(),
        email: cleanEmail,
        phone: phone ? String(phone).trim() : null,
        passwordHash,
        role: "OWNER",
        isActive: true,
        mustChangePassword: false,
      },
    })

    const token = signToken({
      id: owner.id,
      email: owner.email,
      name: owner.name,
      role: "OWNER",
    })

    await logActivity(
      {
        ...req,
        user: { id: owner.id, email: owner.email, name: owner.name, role: "OWNER" },
      } as any,
      {
        action: "INITIAL_OWNER_SETUP",
        entityType: "User",
        entityId: owner.id,
        details: { email: cleanEmail, name: owner.name },
      }
    )

    return res.status(201).json({
      success: true,
      message: "Owner account initialized successfully.",
      token,
      user: {
        id: owner.id,
        email: owner.email,
        name: owner.name,
        role: owner.role,
        mustChangePassword: false,
      },
    })
  } catch (error: any) {
    console.error("Setup owner error:", error)
    return res.status(500).json({ error: "Failed to create first owner account." })
  }
})

// 1. Admin Login
authRouter.post("/login", async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body

    if (!email || !password) {
      return res.status(400).json({ error: "Email and password are required." })
    }

    const cleanEmail = String(email).trim().toLowerCase()
    const clientIp = (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() || req.socket.remoteAddress || "127.0.0.1"
    const rateLimitKey = `${clientIp}:${cleanEmail}`

    const rateCheck = checkRateLimit(rateLimitKey)
    if (!rateCheck.allowed) {
      return res.status(429).json({
        error: `Too many failed login attempts. For security, access is temporarily locked for ${rateCheck.remainingMinutes} minutes.`,
      })
    }

    const user = await prisma.user.findUnique({
      where: { email: cleanEmail },
    })

    if (!user || !user.passwordHash) {
      await logActivity(req as any, {
        action: "LOGIN_FAILED",
        entityType: "Auth",
        details: { email: cleanEmail, reason: "User not found or no password" },
      })
      return res.status(401).json({ error: "Invalid email or password." })
    }

    if (!user.isActive) {
      return res.status(403).json({ error: "This account has been deactivated. Please contact the studio owner." })
    }

    // Role check: Only OWNER, MANAGER, or STAFF can access the admin dashboard
    if (!["OWNER", "MANAGER", "STAFF"].includes(user.role)) {
      return res.status(403).json({ error: "Access denied. Studio administration privileges required." })
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash)
    if (!isMatch) {
      await logActivity(req as any, {
        action: "LOGIN_FAILED",
        entityType: "Auth",
        details: { email: cleanEmail, reason: "Incorrect password" },
      })
      return res.status(401).json({ error: "Invalid email or password." })
    }

    // Success: clear rate limit, update last login
    clearRateLimit(rateLimitKey)
    await prisma.user.update({
      where: { id: user.id },
      data: {
        lastLogin: new Date(),
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    })

    const token = signToken({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role as any,
    })

    await logActivity(
      {
        ...req,
        user: { id: user.id, email: user.email, name: user.name, role: user.role as any },
      } as any,
      {
        action: "LOGIN_SUCCESS",
        entityType: "Auth",
        entityId: user.id,
        details: { role: user.role },
      }
    )

    return res.json({
      token,
      mustChangePassword: Boolean(user.mustChangePassword),
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        mustChangePassword: Boolean(user.mustChangePassword),
      },
    })
  } catch (error: any) {
    console.error("Login error:", error)
    return res.status(500).json({ error: "Internal authentication error." })
  }
})

// 2. Get Current Authenticated Profile
authRouter.get("/me", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  return res.json({ user: req.user })
})

// 3. Logout
authRouter.post("/logout", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  await logActivity(req, {
    action: "LOGOUT",
    entityType: "Auth",
    entityId: req.user?.id,
  })
  return res.json({ success: true, message: "Logged out successfully." })
})

// 4. Request Password Reset Token
authRouter.post("/forgot-password", async (req: Request, res: Response) => {
  try {
    const { email } = req.body
    if (!email) {
      return res.status(400).json({ error: "Email is required." })
    }

    const cleanEmail = String(email).trim().toLowerCase()
    const user = await prisma.user.findUnique({ where: { email: cleanEmail } })

    if (user && user.isActive) {
      const resetToken = crypto.randomBytes(32).toString("hex")
      const resetTokenExpiry = new Date(Date.now() + 60 * 60 * 1000) // 1 hour

      await prisma.user.update({
        where: { id: user.id },
        data: { resetToken, resetTokenExpiry },
      })

      await logActivity(req as any, {
        action: "PASSWORD_RESET_REQUESTED",
        entityType: "User",
        entityId: user.id,
        details: { email: cleanEmail },
      })

      // In production with an email provider (Resend, SendGrid, SMTP), send email with reset link.
      // For testing, return message and log token:
      console.log(`[PASSWORD RESET] Token for ${cleanEmail}: ${resetToken}`)
    }

    // Always return success message to avoid leaking user existence
    return res.json({
      success: true,
      message: "If an active account exists with this email, password reset instructions have been dispatched.",
    })
  } catch (error: any) {
    return res.status(500).json({ error: "Failed to process password reset." })
  }
})

// 5. Reset Password With Token
authRouter.post("/reset-password", async (req: Request, res: Response) => {
  try {
    const { token, newPassword } = req.body
    if (!token || !newPassword || newPassword.length < 8) {
      return res.status(400).json({ error: "Valid reset token and new password (min 8 characters) required." })
    }

    const user = await prisma.user.findFirst({
      where: {
        resetToken: token,
        resetTokenExpiry: { gt: new Date() },
      },
    })

    if (!user) {
      return res.status(400).json({ error: "Reset token is invalid or has expired." })
    }

    const salt = await bcrypt.genSalt(10)
    const passwordHash = await bcrypt.hash(newPassword, salt)

    await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        resetToken: null,
        resetTokenExpiry: null,
      },
    })

    await logActivity(req as any, {
      action: "PASSWORD_RESET_COMPLETED",
      entityType: "User",
      entityId: user.id,
      details: { email: user.email },
    })

    return res.json({ success: true, message: "Password updated successfully. You can now log in." })
  } catch (error: any) {
    return res.status(500).json({ error: "Failed to reset password." })
  }
})

// 6. Force Initial Password Change (for invited users)
authRouter.post("/change-initial-password", requireAuth, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const { currentPassword, newPassword } = req.body
    if (!newPassword || newPassword.length < 8) {
      return res.status(400).json({ error: "New password must be at least 8 characters long." })
    }

    const user = await prisma.user.findUnique({ where: { id: req.user?.id } })
    if (!user || !user.passwordHash) {
      return res.status(404).json({ error: "User not found." })
    }

    if (currentPassword) {
      const isMatch = await bcrypt.compare(currentPassword, user.passwordHash)
      if (!isMatch) {
        return res.status(400).json({ error: "Current temporary password is incorrect." })
      }
    }

    const salt = await bcrypt.genSalt(12)
    const passwordHash = await bcrypt.hash(newPassword, salt)

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash,
        mustChangePassword: false,
      },
    })

    const token = signToken({
      id: updated.id,
      email: updated.email,
      name: updated.name,
      role: updated.role as any,
    })

    await logActivity(req, {
      action: "INITIAL_PASSWORD_CHANGED",
      entityType: "User",
      entityId: updated.id,
      details: { email: updated.email },
    })

    return res.json({
      success: true,
      message: "Password updated successfully.",
      token,
      user: {
        id: updated.id,
        email: updated.email,
        name: updated.name,
        role: updated.role,
        mustChangePassword: false,
      },
    })
  } catch (error: any) {
    return res.status(500).json({ error: "Failed to update password." })
  }
})
