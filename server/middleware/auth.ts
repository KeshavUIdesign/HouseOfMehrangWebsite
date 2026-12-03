import { Request, Response, NextFunction } from "express"
import jwt from "jsonwebtoken"
import { prisma } from "../db"

const JWT_SECRET = process.env.JWT_SECRET || "house-of-mehrang-secure-jwt-secret-key-2026"
const IDLE_TIMEOUT_MINUTES = 30

export interface AuthenticatedUser {
  id: string
  email: string
  name: string
  role: "OWNER" | "MANAGER" | "STAFF" | "CUSTOMER"
}

export interface AuthenticatedRequest extends Request {
  user?: AuthenticatedUser
}

export function signToken(user: AuthenticatedUser): string {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
    },
    JWT_SECRET,
    { expiresIn: "8h" }
  )
}

export async function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  const authHeader = req.headers.authorization
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ error: "Authentication required. Please log in." })
  }

  const token = authHeader.split(" ")[1]

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AuthenticatedUser

    // Check user in database to ensure account is active and role is fresh
    const dbUser = await prisma.user.findUnique({
      where: { id: decoded.id },
      select: { id: true, email: true, name: true, role: true, isActive: true },
    })

    if (!dbUser || !dbUser.isActive) {
      return res.status(401).json({ error: "Account is inactive or does not exist." })
    }

    req.user = {
      id: dbUser.id,
      email: dbUser.email,
      name: dbUser.name,
      role: dbUser.role as any,
    }

    next()
  } catch (err: any) {
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({ error: "Session expired. Please log in again." })
    }
    return res.status(401).json({ error: "Invalid session token." })
  }
}

export function requireRole(allowedRoles: string[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: "Authentication required." })
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: `Access denied. Requires one of: ${allowedRoles.join(", ")}`,
      })
    }

    next()
  }
}

export async function logActivity(
  req: AuthenticatedRequest,
  data: {
    action: string
    entityType: string
    entityId?: string
    details?: any
  }
) {
  try {
    const user = req.user || {
      id: null,
      email: "system@houseofmehrang.com",
      name: "System / Guest",
      role: "SYSTEM",
    }

    const ip =
      (req.headers["x-forwarded-for"] as string)?.split(",")[0]?.trim() ||
      req.socket.remoteAddress ||
      "127.0.0.1"
    const userAgent = req.headers["user-agent"] || "unknown"

    await prisma.activityLog.create({
      data: {
        userId: user.id || undefined,
        userEmail: user.email,
        userName: user.name,
        userRole: user.role,
        action: data.action,
        entityType: data.entityType,
        entityId: data.entityId,
        details: data.details ? data.details : undefined,
        ipAddress: ip,
        userAgent,
      },
    })
  } catch (err) {
    console.error("Failed to write activity audit log:", err)
  }
}
