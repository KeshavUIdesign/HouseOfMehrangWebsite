import React, { useState, useEffect, useRef } from "react"
import { Link } from "react-router"
import { A } from "./site-data"
import CatalogueTab from "./admin/CatalogueTab"
import StockTab from "./admin/StockTab"
import MediaTab from "./admin/MediaTab"
import OrdersTab from "./admin/OrdersTab"
import EnquiriesTab from "./admin/EnquiriesTab"
import CustomersTab from "./admin/CustomersTab"
import { ContentTab } from "./admin/ContentTab"
import { SettingsTab } from "./admin/SettingsTab"
import { SeoTab } from "./admin/SeoTab"
import { AnalyticsTab } from "./admin/AnalyticsTab"

export type Role = "OWNER" | "MANAGER" | "STAFF"

export interface UserProfile {
  id: string
  email: string
  name: string
  role: Role
  phone?: string
  isActive?: boolean
  lastLogin?: string
  createdAt?: string
  mustChangePassword?: boolean
}

type Tab =
  | "overview"
  | "catalogue"
  | "stock"
  | "orders"
  | "enquiries"
  | "customers"
  | "content"
  | "media"
  | "seo"
  | "analytics"
  | "settings"
  | "users"
  | "activity"

export default function AdminDashboard() {
  // Authentication State
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const [authLoading, setAuthLoading] = useState(true)

  // First Owner Setup State (One-Time Setup)
  const [hasOwner, setHasOwner] = useState<boolean | null>(null)
  const [setupForm, setSetupForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  })
  const [setupError, setSetupError] = useState<string | null>(null)
  const [setupSubmitting, setSetupSubmitting] = useState(false)

  // Force Password Change on First Login (Invited Users)
  const [mustChangePasswordModal, setMustChangePasswordModal] = useState(false)
  const [newPasswordVal, setNewPasswordVal] = useState("")
  const [confirmPasswordVal, setConfirmPasswordVal] = useState("")
  const [changePasswordError, setChangePasswordError] = useState<string | null>(null)
  const [changePasswordSubmitting, setChangePasswordSubmitting] = useState(false)

  // Login Form State
  const [loginEmail, setLoginEmail] = useState("")
  const [loginPassword, setLoginPassword] = useState("")
  const [loginError, setLoginError] = useState<string | null>(null)
  const [loginSubmitting, setLoginSubmitting] = useState(false)
  const [forgotModalOpen, setForgotModalOpen] = useState(false)
  const [forgotEmail, setForgotEmail] = useState("")
  const [forgotMessage, setForgotMessage] = useState<string | null>(null)

  // Navigation & UI State
  const [activeTab, setActiveTab] = useState<Tab>("overview")
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [globalSearch, setGlobalSearch] = useState("")
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null)
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string
    message: string
    onConfirm: () => void
  } | null>(null)

  // Overview Data State
  const [metricsLoading, setMetricsLoading] = useState(false)
  const [metrics, setMetrics] = useState<any>(null)

  // Users Data State (Owner only)
  const [users, setUsers] = useState<UserProfile[]>([])
  const [usersLoading, setUsersLoading] = useState(false)
  const [userSearch, setUserSearch] = useState("")
  const [userRoleFilter, setUserRoleFilter] = useState("ALL")
  const [inviteModalOpen, setInviteModalOpen] = useState(false)
  const [inviteForm, setInviteForm] = useState({
    name: "",
    email: "",
    phone: "",
    role: "STAFF" as Role,
    password: "",
  })

  // Activity Log State
  const [activityLogs, setActivityLogs] = useState<any[]>([])
  const [activityLoading, setActivityLoading] = useState(false)
  const [activitySearch, setActivitySearch] = useState("")
  const [activityActionFilter, setActivityActionFilter] = useState("ALL")
  const [activityPage, setActivityPage] = useState(1)
  const [activityTotalPages, setActivityTotalPages] = useState(1)

  // 30-Minute Idle Logout Tracker
  const lastActivityRef = useRef<number>(Date.now())
  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 4000)
  }

  // Check saved token and setup status on mount
  useEffect(() => {
    fetch("/api/auth/setup-status")
      .then((r) => r.json())
      .then((data) => {
        if (data && typeof data.hasOwner === "boolean") {
          setHasOwner(data.hasOwner)
        }
      })
      .catch(() => {})

    const savedToken = localStorage.getItem("hom_admin_token")
    if (savedToken) {
      setToken(savedToken)
      fetchProfile(savedToken)
    } else {
      setAuthLoading(false)
    }

    // Idle logout timer: check every 30 seconds
    const updateActivity = () => {
      lastActivityRef.current = Date.now()
    }
    window.addEventListener("mousemove", updateActivity)
    window.addEventListener("keydown", updateActivity)
    window.addEventListener("click", updateActivity)
    window.addEventListener("scroll", updateActivity)

    const idleInterval = setInterval(() => {
      const storedToken = localStorage.getItem("hom_admin_token")
      if (storedToken && Date.now() - lastActivityRef.current > 30 * 60 * 1000) {
        handleLogout("You were automatically logged out due to 30 minutes of inactivity.")
      }
    }, 30000)

    return () => {
      window.removeEventListener("mousemove", updateActivity)
      window.removeEventListener("keydown", updateActivity)
      window.removeEventListener("click", updateActivity)
      window.removeEventListener("scroll", updateActivity)
      clearInterval(idleInterval)
    }
  }, [])

  const fetchProfile = async (authToken: string) => {
    try {
      const res = await fetch("/api/auth/me", {
        headers: { Authorization: `Bearer ${authToken}` },
      })
      if (res.ok) {
        const data = await res.json()
        setCurrentUser(data.user)
        if (data.user?.mustChangePassword) {
          setMustChangePasswordModal(true)
        }
      } else {
        localStorage.removeItem("hom_admin_token")
        setToken(null)
        setCurrentUser(null)
      }
    } catch {
      localStorage.removeItem("hom_admin_token")
      setToken(null)
      setCurrentUser(null)
    } finally {
      setAuthLoading(false)
    }
  }

  // Handle First Owner Setup (When database has 0 owners)
  const handleSetupOwner = async (e: React.FormEvent) => {
    e.preventDefault()
    setSetupError(null)
    if (setupForm.password !== setupForm.confirmPassword) {
      setSetupError("Passwords do not match.")
      return
    }
    if (setupForm.password.length < 8) {
      setSetupError("Password must be at least 8 characters long.")
      return
    }
    setSetupSubmitting(true)
    try {
      const res = await fetch("/api/auth/setup-first-owner", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: setupForm.name,
          email: setupForm.email,
          phone: setupForm.phone,
          password: setupForm.password,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || "Failed to initialize studio owner.")
      }

      localStorage.setItem("hom_admin_token", data.token)
      setToken(data.token)
      setCurrentUser(data.user)
      setHasOwner(true)
      showToast(`Welcome to House of Mehrang, ${data.user.name}! Owner account created.`)
    } catch (err: any) {
      setSetupError(err.message || "Failed to initialize owner account.")
    } finally {
      setSetupSubmitting(false)
    }
  }

  // Handle Required Password Change on First Login
  const handleChangeInitialPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setChangePasswordError(null)
    if (newPasswordVal !== confirmPasswordVal) {
      setChangePasswordError("Passwords do not match.")
      return
    }
    if (newPasswordVal.length < 8) {
      setChangePasswordError("New password must be at least 8 characters long.")
      return
    }
    setChangePasswordSubmitting(true)
    try {
      const res = await fetch("/api/auth/change-initial-password", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ newPassword: newPasswordVal }),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || "Failed to update password.")
      }

      showToast("Password updated successfully! Welcome to your studio dashboard.")
      if (currentUser) {
        setCurrentUser({ ...currentUser, mustChangePassword: false })
      }
      setMustChangePasswordModal(false)
      setNewPasswordVal("")
      setConfirmPasswordVal("")
    } catch (err: any) {
      setChangePasswordError(err.message || "Failed to change password.")
    } finally {
      setChangePasswordSubmitting(false)
    }
  }

  // Handle Login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoginError(null)
    setLoginSubmitting(true)

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      })

      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || "Login failed.")
      }

      localStorage.setItem("hom_admin_token", data.token)
      setToken(data.token)
      setCurrentUser(data.user)
      lastActivityRef.current = Date.now()
      if (data.user?.mustChangePassword || data.mustChangePassword) {
        setMustChangePasswordModal(true)
      }
      showToast(`Welcome back, ${data.user.name}!`)
    } catch (err: any) {
      setLoginError(err.message || "An error occurred during login.")
    } finally {
      setLoginSubmitting(false)
    }
  }

  // Handle Logout
  const handleLogout = async (reason?: string) => {
    if (token) {
      try {
        await fetch("/api/auth/logout", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        })
      } catch {}
    }
    localStorage.removeItem("hom_admin_token")
    setToken(null)
    setCurrentUser(null)
    if (reason) {
      showToast(reason, "error")
    } else {
      showToast("Logged out successfully.")
    }
  }

  // Handle Forgot Password
  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: forgotEmail }),
      })
      const data = await res.json()
      setForgotMessage(data.message || "Instructions dispatched.")
    } catch {
      setForgotMessage("Failed to request password reset.")
    }
  }

  // Fetch Overview Metrics
  const fetchMetrics = async () => {
    if (!token) return
    setMetricsLoading(true)
    try {
      const res = await fetch("/api/admin/metrics", {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const data = await res.json()
        setMetrics(data)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setMetricsLoading(false)
    }
  }

  // Fetch Users (Owner only)
  const fetchUsers = async () => {
    if (!token || currentUser?.role !== "OWNER") return
    setUsersLoading(true)
    try {
      let url = "/api/admin/users?"
      if (userSearch) url += `search=${encodeURIComponent(userSearch)}&`
      if (userRoleFilter !== "ALL") url += `role=${userRoleFilter}&`

      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const data = await res.json()
        setUsers(data)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setUsersLoading(false)
    }
  }

  // Fetch Activity Logs (Owner & Manager)
  const fetchActivityLogs = async () => {
    if (!token || currentUser?.role === "STAFF") return
    setActivityLoading(true)
    try {
      let url = `/api/admin/activity?page=${activityPage}&limit=25&`
      if (activitySearch) url += `search=${encodeURIComponent(activitySearch)}&`
      if (activityActionFilter !== "ALL") url += `action=${activityActionFilter}&`

      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const data = await res.json()
        setActivityLogs(data.logs || [])
        setActivityTotalPages(data.pagination?.totalPages || 1)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setActivityLoading(false)
    }
  }

  // Load data according to active tab
  useEffect(() => {
    if (!currentUser || !token) return
    if (activeTab === "overview") fetchMetrics()
    if (activeTab === "users" && currentUser.role === "OWNER") fetchUsers()
    if (activeTab === "activity" && currentUser.role !== "STAFF") fetchActivityLogs()
  }, [activeTab, currentUser, token, activityPage, userRoleFilter, activityActionFilter])

  // Handle Invite User
  const handleInviteUser = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(inviteForm),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to create user.")

      showToast(`User ${inviteForm.name} invited as ${inviteForm.role}!`)
      setInviteModalOpen(false)
      setInviteForm({ name: "", email: "", phone: "", role: "STAFF", password: "" })
      fetchUsers()
    } catch (err: any) {
      showToast(err.message, "error")
    }
  }

  // Toggle User Active Status
  const toggleUserActive = async (user: UserProfile) => {
    const actionName = user.isActive ? "deactivate" : "activate"
    setConfirmDialog({
      title: `${actionName.toUpperCase()} USER ACCOUNT`,
      message: `Are you sure you want to ${actionName} ${user.name} (${user.email})?`,
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/admin/users/${user.id}`, {
            method: "PATCH",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ isActive: !user.isActive }),
          })
          if (!res.ok) {
            const data = await res.json()
            throw new Error(data.error)
          }
          showToast(`User ${user.name} has been ${user.isActive ? "deactivated" : "activated"}.`)
          fetchUsers()
        } catch (err: any) {
          showToast(err.message, "error")
        }
      },
    })
  }

  // Delete User
  const deleteUser = async (user: UserProfile) => {
    setConfirmDialog({
      title: "PERMANENTLY DELETE USER",
      message: `Are you sure you want to permanently delete ${user.name}? This action cannot be undone.`,
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/admin/users/${user.id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
          })
          if (!res.ok) {
            const data = await res.json()
            throw new Error(data.error)
          }
          showToast(`User ${user.name} removed.`)
          fetchUsers()
        } catch (err: any) {
          showToast(err.message, "error")
        }
      },
    })
  }

  // ---------------------------------------------------------------------------
  // AUTH LOADING SCREEN
  // ---------------------------------------------------------------------------
  if (authLoading) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "#FAFAF8", fontFamily: "'Hanken Grotesk', system-ui, sans-serif" }}>
        <div style={{ textAlign: "center" }}>
          <div style={{ width: "40px", height: "40px", border: "3px solid #0F4C5C", borderTopColor: "transparent", borderRadius: "50%", animation: "spin 1s linear infinite", margin: "0 auto 16px" }} />
          <p style={{ color: "#0F4C5C", fontSize: "14px", letterSpacing: "0.05em" }}>Verifying studio credentials...</p>
        </div>
      </div>
    )
  }

  // ---------------------------------------------------------------------------
  // LOGIN SCREEN (When unauthenticated)
  // ---------------------------------------------------------------------------
  if (!currentUser) {
    return (
      <div style={{ minHeight: "100vh", background: "#F5F3EF", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", padding: "24px", fontFamily: "'Hanken Grotesk', system-ui, sans-serif" }}>
        {/* Brand Header */}
        <div style={{ textAlign: "center", marginBottom: "32px", maxWidth: "420px" }}>
          <img src={`${A}/c4c45.png`} alt="House of Mehrang" style={{ width: "54px", height: "54px", borderRadius: "50%", objectFit: "cover", margin: "0 auto 12px", boxShadow: "0 4px 14px rgba(15, 76, 92, 0.2)" }} />
          <span style={{ fontSize: "11px", letterSpacing: "0.2em", textTransform: "uppercase", color: "#D48B38", fontWeight: "600" }}>Studio Administration</span>
          <h1 style={{ fontSize: "28px", fontWeight: "300", color: "#0F4C5C", margin: "6px 0 4px" }}>House of Mehrang</h1>
          <p style={{ fontSize: "14px", color: "#6B7280", margin: 0 }}>Secure Content & Operations Management Portal</p>
        </div>

        {/* Box: Initial Owner Setup OR Standard Sign-In */}
        {hasOwner === false ? (
          <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.05)", width: "100%", maxWidth: "460px", padding: "36px" }}>
            <div style={{ display: "inline-block", background: "rgba(212, 139, 56, 0.12)", color: "#B45309", fontSize: "11px", fontWeight: "700", letterSpacing: "0.08em", padding: "4px 8px", borderRadius: "4px", textTransform: "uppercase", marginBottom: "12px" }}>
              One-Time Initial Setup
            </div>
            <h2 style={{ fontSize: "20px", fontWeight: "600", color: "#0F4C5C", margin: "0 0 8px" }}>Create First Studio Owner</h2>
            <p style={{ fontSize: "13px", color: "#6B7280", margin: "0 0 24px", lineHeight: "1.5" }}>
              No administrator account exists in the database. Create your primary Studio Owner credentials below to secure full management control.
            </p>

            {setupError && (
              <div style={{ background: "#FEE2E2", border: "1px solid #FCA5A5", color: "#991B1B", padding: "12px 14px", borderRadius: "8px", fontSize: "13px", marginBottom: "20px", lineHeight: "1.4" }}>
                {setupError}
              </div>
            )}

            <form onSubmit={handleSetupOwner} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>Full Name</label>
                <input
                  type="text"
                  required
                  value={setupForm.name}
                  onChange={(e) => setSetupForm({ ...setupForm, name: e.target.value })}
                  placeholder="e.g. Studio Director"
                  style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px", boxSizing: "border-box" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>Email Address</label>
                <input
                  type="email"
                  required
                  value={setupForm.email}
                  onChange={(e) => setSetupForm({ ...setupForm, email: e.target.value })}
                  placeholder="name@yourdomain.com"
                  style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px", boxSizing: "border-box" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>Phone / WhatsApp (Optional)</label>
                <input
                  type="tel"
                  value={setupForm.phone}
                  onChange={(e) => setSetupForm({ ...setupForm, phone: e.target.value })}
                  placeholder="+91 ..."
                  style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px", boxSizing: "border-box" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>Strong Password (min 8 characters)</label>
                <input
                  type="password"
                  required
                  value={setupForm.password}
                  onChange={(e) => setSetupForm({ ...setupForm, password: e.target.value })}
                  placeholder="••••••••••••"
                  style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px", boxSizing: "border-box" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>Confirm Password</label>
                <input
                  type="password"
                  required
                  value={setupForm.confirmPassword}
                  onChange={(e) => setSetupForm({ ...setupForm, confirmPassword: e.target.value })}
                  placeholder="••••••••••••"
                  style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px", boxSizing: "border-box" }}
                />
              </div>

              <button
                type="submit"
                disabled={setupSubmitting}
                style={{
                  background: "#0F4C5C",
                  color: "#FFFFFF",
                  border: "none",
                  borderRadius: "8px",
                  padding: "13px",
                  fontSize: "14px",
                  fontWeight: "600",
                  cursor: setupSubmitting ? "not-allowed" : "pointer",
                  marginTop: "6px",
                  boxShadow: "0 2px 4px rgba(15, 76, 92, 0.2)",
                }}
              >
                {setupSubmitting ? "Creating Owner Account..." : "Initialize Studio & Enter Dashboard"}
              </button>
            </form>
          </div>
        ) : (
          <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.05)", width: "100%", maxWidth: "420px", padding: "36px" }}>
            <h2 style={{ fontSize: "18px", fontWeight: "500", color: "#1D232A", margin: "0 0 8px" }}>Sign In</h2>
            <p style={{ fontSize: "13px", color: "#6B7280", margin: "0 0 24px" }}>Enter your studio credentials to access the management dashboard.</p>

            {loginError && (
              <div style={{ background: "#FEE2E2", border: "1px solid #FCA5A5", color: "#991B1B", padding: "12px 14px", borderRadius: "8px", fontSize: "13px", marginBottom: "20px", lineHeight: "1.4" }}>
                {loginError}
              </div>
            )}

            <form onSubmit={handleLogin} style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
              <div>
                <label style={{ display: "block", fontSize: "13px", fontWeight: "500", color: "#374151", marginBottom: "6px" }}>Email Address</label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="name@yourdomain.com"
                  style={{ width: "100%", padding: "11px 14px", borderRadius: "8px", border: "1px solid #D1D5DB", fontSize: "14px", outline: "none", boxSizing: "border-box" }}
                />
              </div>

              <div>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                  <label style={{ fontSize: "13px", fontWeight: "500", color: "#374151" }}>Password</label>
                  <button
                    type="button"
                    onClick={() => { setForgotModalOpen(true); setForgotMessage(null) }}
                    style={{ background: "none", border: "none", color: "#0F4C5C", fontSize: "12px", cursor: "pointer", padding: 0 }}
                  >
                    Forgot password?
                  </button>
                </div>
                <input
                  type="password"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••••••"
                  style={{ width: "100%", padding: "11px 14px", borderRadius: "8px", border: "1px solid #D1D5DB", fontSize: "14px", outline: "none", boxSizing: "border-box" }}
                />
              </div>

              <button
                type="submit"
                disabled={loginSubmitting}
                style={{
                  background: "#0F4C5C",
                  color: "#FFFFFF",
                  border: "none",
                  borderRadius: "8px",
                  padding: "13px",
                  fontSize: "14px",
                  fontWeight: "500",
                  cursor: loginSubmitting ? "not-allowed" : "pointer",
                  opacity: loginSubmitting ? 0.7 : 1,
                  marginTop: "6px",
                  transition: "background 0.2s",
                }}
              >
                {loginSubmitting ? "Authenticating..." : "Sign in to Studio Portal"}
              </button>
            </form>

            <div style={{ borderTop: "1px solid #F3F4F6", marginTop: "24px", paddingTop: "20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "12px", color: "#9CA3AF" }}>Role-Based Access (Owner / Manager / Staff)</span>
              <Link to="/" style={{ fontSize: "12px", color: "#0F4C5C", textDecoration: "none", fontWeight: "500" }}>
                Public Site ↗
              </Link>
            </div>
          </div>
        )}

        {/* Forgot Password Modal */}
        {forgotModalOpen && (
          <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", padding: "20px", zIndex: 1000 }}>
            <div style={{ background: "#fff", borderRadius: "12px", padding: "28px", maxWidth: "400px", width: "100%", boxShadow: "0 20px 25px -5px rgba(0,0,0,0.1)" }}>
              <h3 style={{ margin: "0 0 8px", fontSize: "18px", color: "#0F4C5C" }}>Reset Studio Password</h3>
              <p style={{ margin: "0 0 20px", fontSize: "13px", color: "#6B7280" }}>Enter your registered email address and we'll dispatch password reset instructions.</p>
              {forgotMessage ? (
                <div>
                  <div style={{ padding: "12px", background: "#ECFDF5", color: "#065F46", borderRadius: "8px", fontSize: "13px", marginBottom: "16px" }}>
                    {forgotMessage}
                  </div>
                  <button onClick={() => setForgotModalOpen(false)} style={{ width: "100%", padding: "10px", background: "#0F4C5C", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer" }}>
                    Close
                  </button>
                </div>
              ) : (
                <form onSubmit={handleForgotPassword} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  <input
                    type="email"
                    required
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    placeholder="you@houseofmehrang.com"
                    style={{ padding: "10px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px" }}
                  />
                  <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end" }}>
                    <button type="button" onClick={() => setForgotModalOpen(false)} style={{ padding: "10px 16px", background: "#F3F4F6", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "13px" }}>
                      Cancel
                    </button>
                    <button type="submit" style={{ padding: "10px 16px", background: "#0F4C5C", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "13px" }}>
                      Dispatch Reset Email
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    )
  }

  // ---------------------------------------------------------------------------
  // AUTHENTICATED STUDIO DASHBOARD LAYOUT
  // ---------------------------------------------------------------------------
  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "#FAFAF8", fontFamily: "'Hanken Grotesk', system-ui, sans-serif", color: "#1D232A" }}>
      {/* Toast Notification */}
      {toast && (
        <div style={{
          position: "fixed",
          bottom: "24px",
          right: "24px",
          zIndex: 9999,
          background: toast.type === "success" ? "#0F4C5C" : "#991B1B",
          color: "#FFFFFF",
          padding: "14px 22px",
          borderRadius: "8px",
          boxShadow: "0 10px 25px rgba(0,0,0,0.15)",
          fontSize: "14px",
          display: "flex",
          alignItems: "center",
          gap: "12px",
          animation: "slideIn 0.3s ease",
        }}>
          <span>{toast.type === "success" ? "✓" : "✕"}</span>
          <span>{toast.message}</span>
        </div>
      )}

      {/* Confirmation Dialog */}
      {confirmDialog && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 9998, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
          <div style={{ background: "#FFFFFF", borderRadius: "12px", padding: "28px", maxWidth: "440px", width: "100%", boxShadow: "0 20px 25px -5px rgba(0,0,0,0.15)" }}>
            <h3 style={{ margin: "0 0 10px", fontSize: "18px", color: "#111827", fontWeight: "600" }}>{confirmDialog.title}</h3>
            <p style={{ margin: "0 0 24px", fontSize: "14px", color: "#4B5563", lineHeight: "1.5" }}>{confirmDialog.message}</p>
            <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end" }}>
              <button
                onClick={() => setConfirmDialog(null)}
                style={{ padding: "10px 18px", background: "#F3F4F6", border: "1px solid #D1D5DB", borderRadius: "6px", cursor: "pointer", fontSize: "14px", color: "#374151" }}
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  confirmDialog.onConfirm()
                  setConfirmDialog(null)
                }}
                style={{ padding: "10px 18px", background: "#B91C1C", color: "#FFFFFF", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "14px", fontWeight: "500" }}
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mandatory Password Change Modal for Newly Invited Team Members */}
      {mustChangePasswordModal && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", zIndex: 99999, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
          <div style={{ background: "#FFFFFF", borderRadius: "12px", padding: "32px", maxWidth: "440px", width: "100%", boxShadow: "0 25px 50px -12px rgba(0,0,0,0.25)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", marginBottom: "8px" }}>
              <span style={{ fontSize: "22px" }}>🔒</span>
              <h3 style={{ margin: 0, fontSize: "18px", color: "#0F4C5C", fontWeight: "600" }}>Password Change Required</h3>
            </div>
            <p style={{ margin: "0 0 20px", fontSize: "13px", color: "#6B7280", lineHeight: "1.5" }}>
              As a security measure, you must set a new confidential password before accessing the House of Mehrang studio dashboard.
            </p>

            {changePasswordError && (
              <div style={{ background: "#FEE2E2", border: "1px solid #FCA5A5", color: "#991B1B", padding: "10px 12px", borderRadius: "6px", fontSize: "13px", marginBottom: "16px" }}>
                {changePasswordError}
              </div>
            )}

            <form onSubmit={handleChangeInitialPassword} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "4px" }}>New Password (min 8 characters)</label>
                <input
                  type="password"
                  required
                  value={newPasswordVal}
                  onChange={(e) => setNewPasswordVal(e.target.value)}
                  placeholder="••••••••••••"
                  style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px", boxSizing: "border-box" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "4px" }}>Confirm New Password</label>
                <input
                  type="password"
                  required
                  value={confirmPasswordVal}
                  onChange={(e) => setConfirmPasswordVal(e.target.value)}
                  placeholder="••••••••••••"
                  style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px", boxSizing: "border-box" }}
                />
              </div>

              <button
                type="submit"
                disabled={changePasswordSubmitting}
                style={{
                  background: "#0F4C5C",
                  color: "#FFFFFF",
                  border: "none",
                  borderRadius: "6px",
                  padding: "12px",
                  fontSize: "14px",
                  fontWeight: "600",
                  cursor: changePasswordSubmitting ? "not-allowed" : "pointer",
                  marginTop: "6px",
                }}
              >
                {changePasswordSubmitting ? "Updating Password..." : "Set Password & Enter Dashboard"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* LEFT SIDEBAR */}
      <aside style={{
        width: "270px",
        background: "#0A333E",
        color: "#F3F4F6",
        display: "flex",
        flexDirection: "column",
        flexShrink: 0,
        borderRight: "1px solid rgba(255,255,255,0.06)",
      }}>
        {/* Brand Title Area */}
        <div style={{ padding: "22px 18px", borderBottom: "1px solid rgba(255,255,255,0.08)", display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
          <img src={`${A}/c4c45.png`} alt="" style={{ width: "38px", height: "38px", borderRadius: "50%", objectFit: "cover", border: "2px solid #D48B38", flexShrink: 0 }} />
          <div style={{ minWidth: 0, overflow: "hidden" }}>
            <h2 style={{ fontSize: "15px", fontWeight: "500", margin: 0, color: "#FFFFFF", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>House of Mehrang</h2>
            <span style={{ fontSize: "11px", letterSpacing: "0.15em", textTransform: "uppercase", color: "#D48B38", display: "block", whiteSpace: "nowrap" }}>Studio CMS</span>
          </div>
        </div>

        {/* Navigation Sections */}
        <nav style={{ flex: 1, padding: "16px 12px", display: "flex", flexDirection: "column", gap: "4px", overflowY: "auto" }}>
          {[
            { key: "overview", label: "Overview", icon: "📊" },
            { key: "catalogue", label: "Catalogue", icon: "🎨" },
            { key: "stock", label: "Stock", icon: "📦" },
            { key: "orders", label: "Orders", icon: "🛍️" },
            { key: "enquiries", label: "Enquiries", icon: "💬" },
            { key: "customers", label: "Customers", icon: "👥" },
            { key: "content", label: "Content", icon: "📝" },
            { key: "media", label: "Media Library", icon: "🎬" },
            { key: "seo", label: "SEO", icon: "🔍" },
            { key: "analytics", label: "Analytics & Tracking", icon: "📈" },
            { key: "settings", label: "Settings", icon: "⚙️" },
          ].map((item) => {
            const isRestrictedForStaff = currentUser.role === "STAFF" && !["overview", "orders", "enquiries"].includes(item.key)
            if (isRestrictedForStaff) return null

            const isCurrent = activeTab === item.key
            return (
              <button
                key={item.key}
                onClick={() => setActiveTab(item.key as Tab)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  padding: "10px 14px",
                  borderRadius: "8px",
                  border: "none",
                  background: isCurrent ? "rgba(212, 139, 56, 0.2)" : "transparent",
                  color: isCurrent ? "#FFFFFF" : "#9CA3AF",
                  fontWeight: isCurrent ? "500" : "400",
                  cursor: "pointer",
                  fontSize: "13.5px",
                  textAlign: "left",
                  transition: "all 0.15s ease",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <span style={{ fontSize: "16px" }}>{item.icon}</span>
                  <span>{item.label}</span>
                </div>
              </button>
            )
          })}

          {/* User Management (Owner only) */}
          {currentUser.role === "OWNER" && (
            <button
              onClick={() => setActiveTab("users")}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                padding: "10px 14px",
                borderRadius: "8px",
                border: "none",
                background: activeTab === "users" ? "rgba(212, 139, 56, 0.2)" : "transparent",
                color: activeTab === "users" ? "#FFFFFF" : "#9CA3AF",
                fontWeight: activeTab === "users" ? "500" : "400",
                cursor: "pointer",
                fontSize: "13.5px",
                marginTop: "8px",
              }}
            >
              <span style={{ fontSize: "16px" }}>🛡️</span>
              <span>Users</span>
            </button>
          )}

          {/* Activity Log (Owner & Manager) */}
          {currentUser.role !== "STAFF" && (
            <button
              onClick={() => setActiveTab("activity")}
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                padding: "10px 14px",
                borderRadius: "8px",
                border: "none",
                background: activeTab === "activity" ? "rgba(212, 139, 56, 0.2)" : "transparent",
                color: activeTab === "activity" ? "#FFFFFF" : "#9CA3AF",
                fontWeight: activeTab === "activity" ? "500" : "400",
                cursor: "pointer",
                fontSize: "13.5px",
              }}
            >
              <span style={{ fontSize: "16px" }}>📋</span>
              <span>Activity Log</span>
            </button>
          )}
        </nav>

        {/* User Mini Profile in Sidebar Footer */}
        <div style={{ padding: "16px 20px", borderTop: "1px solid rgba(255,255,255,0.08)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <div style={{ fontSize: "13px", fontWeight: "500", color: "#FFFFFF" }}>{currentUser.name}</div>
            <span style={{
              fontSize: "10px",
              padding: "2px 8px",
              borderRadius: "4px",
              background: currentUser.role === "OWNER" ? "#0F4C5C" : currentUser.role === "MANAGER" ? "#D48B38" : "#4B5563",
              color: "#FFFFFF",
              fontWeight: "600",
              letterSpacing: "0.05em",
            }}>
              {currentUser.role}
            </span>
          </div>
          <button
            onClick={() => handleLogout()}
            title="Log Out"
            style={{ background: "none", border: "none", color: "#9CA3AF", cursor: "pointer", fontSize: "16px", padding: "4px" }}
          >
            ↪
          </button>
        </div>
      </aside>

      {/* RIGHT MAIN WORKSPACE */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
        {/* Top Bar */}
        <header style={{
          height: "64px",
          background: "#FFFFFF",
          borderBottom: "1px solid #E5E7EB",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 32px",
          flexShrink: 0,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "16px", flex: 1, maxWidth: "450px" }}>
            <span style={{ color: "#9CA3AF", fontSize: "16px" }}>🔍</span>
            <input
              type="text"
              placeholder="Search across orders, products, enquiries..."
              value={globalSearch}
              onChange={(e) => setGlobalSearch(e.target.value)}
              style={{ width: "100%", border: "none", outline: "none", fontSize: "14px", color: "#1F2937" }}
            />
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "20px" }}>
            <span style={{ fontSize: "12px", color: "#6B7280" }}>
              Session: <strong style={{ color: "#0F4C5C" }}>Active (30m idle timeout)</strong>
            </span>
            <Link
              to="/"
              target="_blank"
              style={{
                fontSize: "13px",
                color: "#0F4C5C",
                textDecoration: "none",
                fontWeight: "500",
                display: "flex",
                alignItems: "center",
                gap: "4px",
                padding: "6px 12px",
                borderRadius: "6px",
                background: "rgba(15, 76, 92, 0.06)",
              }}
            >
              View Website ↗
            </Link>
            <button
              onClick={() => handleLogout()}
              style={{
                padding: "6px 14px",
                borderRadius: "6px",
                border: "1px solid #D1D5DB",
                background: "#FFFFFF",
                fontSize: "13px",
                cursor: "pointer",
                color: "#374151",
              }}
            >
              Sign out
            </button>
          </div>
        </header>

        {/* Main Content Body */}
        <main style={{ flex: 1, padding: "32px", overflowY: "auto", maxWidth: "1280px", width: "100%", margin: "0 auto", boxSizing: "border-box" }}>
          {/* ===================================================================
              TAB 1: OVERVIEW
              =================================================================== */}
          {activeTab === "overview" && (
            <div>
              {/* Header Title & Quick Shortcuts */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: "28px", flexWrap: "wrap", gap: "16px" }}>
                <div>
                  <span style={{ fontSize: "12px", letterSpacing: "0.15em", textTransform: "uppercase", color: "#D48B38", fontWeight: "600" }}>
                    Executive Summary
                  </span>
                  <h1 style={{ fontSize: "26px", fontWeight: "300", color: "#0F4C5C", margin: "4px 0 0" }}>
                    Studio Performance Overview
                  </h1>
                </div>

                <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                  <button
                    onClick={() => setActiveTab("catalogue")}
                    style={{ padding: "8px 14px", background: "#0F4C5C", color: "#fff", border: "none", borderRadius: "6px", fontSize: "13px", cursor: "pointer" }}
                  >
                    + Add Product
                  </button>
                  <button
                    onClick={() => setActiveTab("content")}
                    style={{ padding: "8px 14px", background: "#FFFFFF", color: "#0F4C5C", border: "1px solid #0F4C5C", borderRadius: "6px", fontSize: "13px", cursor: "pointer" }}
                  >
                    + New Blog Post
                  </button>
                  <button
                    onClick={() => setActiveTab("enquiries")}
                    style={{ padding: "8px 14px", background: "#FFFFFF", color: "#374151", border: "1px solid #D1D5DB", borderRadius: "6px", fontSize: "13px", cursor: "pointer" }}
                  >
                    View Inquiries
                  </button>
                </div>
              </div>

              {/* 4 Metric Cards */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "20px", marginBottom: "32px" }}>
                <div style={{ background: "#FFFFFF", padding: "24px", borderRadius: "10px", border: "1px solid #E5E7EB", boxShadow: "0 1px 3px rgba(0,0,0,0.03)" }}>
                  <span style={{ fontSize: "12px", color: "#6B7280", textTransform: "uppercase", fontWeight: "500" }}>Revenue (Paid)</span>
                  <h2 style={{ fontSize: "28px", fontWeight: "300", margin: "8px 0 4px", color: "#0F4C5C" }}>
                    ₹{metrics?.revenueAllTime ? Number(metrics.revenueAllTime).toLocaleString("en-IN") : 0}
                  </h2>
                  <small style={{ color: "#10B981", fontSize: "12px" }}>
                    ₹{metrics?.revenueThisMonth ? Number(metrics.revenueThisMonth).toLocaleString("en-IN") : 0} this month
                  </small>
                </div>

                <div style={{ background: "#FFFFFF", padding: "24px", borderRadius: "10px", border: "1px solid #E5E7EB", boxShadow: "0 1px 3px rgba(0,0,0,0.03)" }}>
                  <span style={{ fontSize: "12px", color: "#6B7280", textTransform: "uppercase", fontWeight: "500" }}>Orders by Status</span>
                  <div style={{ display: "flex", gap: "10px", marginTop: "12px", flexWrap: "wrap" }}>
                    <span style={{ fontSize: "12px", padding: "4px 8px", background: "#E6F4EA", color: "#137333", borderRadius: "4px", fontWeight: "500" }}>
                      Paid: {metrics?.ordersByStatus?.PAID || 0}
                    </span>
                    <span style={{ fontSize: "12px", padding: "4px 8px", background: "#FFF7E6", color: "#B06000", borderRadius: "4px", fontWeight: "500" }}>
                      Pending: {metrics?.ordersByStatus?.PENDING || 0}
                    </span>
                    <span style={{ fontSize: "12px", padding: "4px 8px", background: "#E8F0FE", color: "#1A73E8", borderRadius: "4px", fontWeight: "500" }}>
                      Shipped: {metrics?.ordersByStatus?.SHIPPED || 0}
                    </span>
                  </div>
                </div>

                <div style={{ background: "#FFFFFF", padding: "24px", borderRadius: "10px", border: "1px solid #E5E7EB", boxShadow: "0 1px 3px rgba(0,0,0,0.03)" }}>
                  <span style={{ fontSize: "12px", color: "#6B7280", textTransform: "uppercase", fontWeight: "500" }}>New Inquiries & Leads</span>
                  <h2 style={{ fontSize: "28px", fontWeight: "300", margin: "8px 0 4px", color: "#D48B38" }}>
                    {metrics?.newEnquiriesCount || 0}
                  </h2>
                  <small style={{ color: "#6B7280", fontSize: "12px" }}>Trade applications & consultation requests</small>
                </div>

                <div style={{ background: "#FFFFFF", padding: "24px", borderRadius: "10px", border: "1px solid #E5E7EB", boxShadow: "0 1px 3px rgba(0,0,0,0.03)" }}>
                  <span style={{ fontSize: "12px", color: "#6B7280", textTransform: "uppercase", fontWeight: "500" }}>Low Stock Alert</span>
                  <h2 style={{ fontSize: "28px", fontWeight: "300", margin: "8px 0 4px", color: metrics?.lowStockCount > 0 ? "#DC2626" : "#10B981" }}>
                    {metrics?.lowStockCount || 0}
                  </h2>
                  <small style={{ color: "#6B7280", fontSize: "12px" }}>Products below threshold (≤ 10 rolls)</small>
                </div>
              </div>

              {/* 30-Day Orders & Enquiries Chart */}
              <div style={{ background: "#FFFFFF", padding: "24px", borderRadius: "10px", border: "1px solid #E5E7EB", marginBottom: "32px", boxShadow: "0 1px 3px rgba(0,0,0,0.03)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                  <div>
                    <h3 style={{ fontSize: "16px", fontWeight: "600", margin: "0 0 4px" }}>30-Day Activity & Orders Trend</h3>
                    <p style={{ fontSize: "13px", color: "#6B7280", margin: 0 }}>Daily customer orders vs incoming studio enquiries</p>
                  </div>
                  <div style={{ display: "flex", gap: "16px", fontSize: "12px" }}>
                    <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <span style={{ width: "10px", height: "10px", background: "#0F4C5C", borderRadius: "2px" }} /> Orders
                    </span>
                    <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                      <span style={{ width: "10px", height: "10px", background: "#D48B38", borderRadius: "2px" }} /> Inquiries
                    </span>
                  </div>
                </div>

                {/* SVG Visual Chart */}
                <div style={{ height: "160px", display: "flex", alignItems: "flex-end", gap: "6px", borderBottom: "1px solid #E5E7EB", paddingBottom: "8px" }}>
                  {(metrics?.chartData || Array.from({ length: 30 })).map((point: any, idx: number) => {
                    const orderH = Math.min(130, (point?.orders || 0) * 25 + 6)
                    const enquiryH = Math.min(130, (point?.enquiries || 0) * 20 + 4)
                    return (
                      <div key={idx} style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "flex-end", alignItems: "center", height: "100%", position: "relative" }} title={`${point?.date || ""}: ${point?.orders || 0} orders, ${point?.enquiries || 0} enquiries`}>
                        <div style={{ width: "100%", maxWidth: "10px", display: "flex", gap: "2px", alignItems: "flex-end" }}>
                          <div style={{ width: "4px", height: `${orderH}px`, background: "#0F4C5C", borderRadius: "2px 2px 0 0" }} />
                          <div style={{ width: "4px", height: `${enquiryH}px`, background: "#D48B38", borderRadius: "2px 2px 0 0" }} />
                        </div>
                      </div>
                    )
                  })}
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: "8px", fontSize: "11px", color: "#9CA3AF" }}>
                  <span>30 Days Ago</span>
                  <span>15 Days Ago</span>
                  <span>Today</span>
                </div>
              </div>

              {/* Recent Tables Grid: Orders, Enquiries, Low Stock */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: "24px" }}>
                {/* Recent Orders List */}
                <div style={{ background: "#FFFFFF", padding: "20px", borderRadius: "10px", border: "1px solid #E5E7EB" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
                    <h3 style={{ fontSize: "15px", fontWeight: "600", margin: 0 }}>Recent Orders</h3>
                    <button onClick={() => setActiveTab("orders")} style={{ background: "none", border: "none", color: "#0F4C5C", fontSize: "12px", cursor: "pointer", fontWeight: "500" }}>
                      View all →
                    </button>
                  </div>
                  {!metrics?.recentOrders || metrics.recentOrders.length === 0 ? (
                    <p style={{ fontSize: "13px", color: "#6B7280" }}>No customer orders placed yet.</p>
                  ) : (
                    metrics.recentOrders.map((ord: any) => (
                      <div key={ord.id} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderBottom: "1px solid #F3F4F6", fontSize: "13px" }}>
                        <div>
                          <strong>{ord.orderNumber}</strong> · {ord.customerName}
                          <br />
                          <small style={{ color: "#6B7280" }}>{new Date(ord.createdAt).toLocaleDateString()}</small>
                        </div>
                        <div style={{ textAlign: "right" }}>
                          <strong>₹{ord.total}</strong>
                          <br />
                          <small style={{ color: ord.status === "PAID" ? "#10B981" : "#D48B38" }}>{ord.status}</small>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Recent Inquiries List */}
                <div style={{ background: "#FFFFFF", padding: "20px", borderRadius: "10px", border: "1px solid #E5E7EB" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
                    <h3 style={{ fontSize: "15px", fontWeight: "600", margin: 0 }}>Recent Enquiries</h3>
                    <button onClick={() => setActiveTab("enquiries")} style={{ background: "none", border: "none", color: "#0F4C5C", fontSize: "12px", cursor: "pointer", fontWeight: "500" }}>
                      View inbox →
                    </button>
                  </div>
                  {!metrics?.recentEnquiries || metrics.recentEnquiries.length === 0 ? (
                    <p style={{ fontSize: "13px", color: "#6B7280" }}>No incoming requests yet.</p>
                  ) : (
                    metrics.recentEnquiries.map((enq: any) => (
                      <div key={enq.id} style={{ display: "flex", justifyContent: "space-between", padding: "10px 0", borderBottom: "1px solid #F3F4F6", fontSize: "13px" }}>
                        <div>
                          <strong>{enq.name}</strong> ({enq.type})
                          <br />
                          <small style={{ color: "#6B7280" }}>{enq.detail}</small>
                        </div>
                        <span style={{ fontSize: "11px", padding: "2px 8px", borderRadius: "4px", background: "#FEF3C7", color: "#B45309", alignSelf: "center" }}>
                          {enq.status}
                        </span>
                      </div>
                    ))
                  )}
                </div>

                {/* Low Stock Items List */}
                <div style={{ background: "#FFFFFF", padding: "20px", borderRadius: "10px", border: "1px solid #E5E7EB" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
                    <h3 style={{ fontSize: "15px", fontWeight: "600", margin: 0 }}>Inventory Alerts</h3>
                    <button onClick={() => setActiveTab("stock")} style={{ background: "none", border: "none", color: "#0F4C5C", fontSize: "12px", cursor: "pointer", fontWeight: "500" }}>
                      Stock manager →
                    </button>
                  </div>
                  {!metrics?.lowStockItems || metrics.lowStockItems.length === 0 ? (
                    <p style={{ fontSize: "13px", color: "#10B981" }}>All wallpaper inventory healthy.</p>
                  ) : (
                    metrics.lowStockItems.map((item: any) => (
                      <div key={item.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderBottom: "1px solid #F3F4F6", fontSize: "13px" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                          <img src={`${A}/${item.image}`} alt="" style={{ width: "32px", height: "32px", borderRadius: "4px", objectFit: "cover" }} />
                          <span>{item.name}</span>
                        </div>
                        <span style={{ color: "#DC2626", fontWeight: "600", fontSize: "12px" }}>
                          {item.stockQuantity} rolls left
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ===================================================================
              TAB 2: USERS MANAGEMENT (OWNER ONLY)
              =================================================================== */}
          {activeTab === "users" && (
            <div>
              {currentUser.role !== "OWNER" ? (
                <div style={{ background: "#FEE2E2", color: "#991B1B", padding: "20px", borderRadius: "8px" }}>
                  Access Restricted: User management is reserved for the Studio Owner.
                </div>
              ) : (
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px", flexWrap: "wrap", gap: "16px" }}>
                    <div>
                      <span style={{ fontSize: "12px", letterSpacing: "0.15em", textTransform: "uppercase", color: "#D48B38", fontWeight: "600" }}>Access Control</span>
                      <h1 style={{ fontSize: "24px", fontWeight: "300", color: "#0F4C5C", margin: "4px 0 0" }}>Studio Team & Role Permissions</h1>
                    </div>
                    <button
                      onClick={() => setInviteModalOpen(true)}
                      style={{ padding: "10px 18px", background: "#0F4C5C", color: "#FFFFFF", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "13.5px", fontWeight: "500" }}
                    >
                      + Invite New Team Member
                    </button>
                  </div>

                  {/* Filter Toolbar */}
                  <div style={{ background: "#FFFFFF", padding: "16px", borderRadius: "8px", border: "1px solid #E5E7EB", marginBottom: "20px", display: "flex", gap: "16px", flexWrap: "wrap", alignItems: "center" }}>
                    <input
                      type="text"
                      placeholder="Search users by name or email..."
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && fetchUsers()}
                      style={{ flex: 1, minWidth: "220px", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13.5px" }}
                    />
                    <select
                      value={userRoleFilter}
                      onChange={(e) => setUserRoleFilter(e.target.value)}
                      style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13.5px" }}
                    >
                      <option value="ALL">All Roles</option>
                      <option value="OWNER">Owner (Full Access)</option>
                      <option value="MANAGER">Manager (Catalog/Orders)</option>
                      <option value="STAFF">Staff (Orders/Inquiries)</option>
                    </select>
                    <button
                      onClick={fetchUsers}
                      style={{ padding: "8px 16px", background: "#F3F4F6", border: "1px solid #D1D5DB", borderRadius: "6px", cursor: "pointer", fontSize: "13px" }}
                    >
                      Filter
                    </button>
                  </div>

                  {/* Users Table */}
                  <div style={{ background: "#FFFFFF", borderRadius: "8px", border: "1px solid #E5E7EB", overflow: "hidden" }}>
                    {usersLoading ? (
                      <div style={{ textAlign: "center", padding: "40px 0" }}>Loading team members...</div>
                    ) : (
                      <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "13.5px" }}>
                        <thead>
                          <tr style={{ background: "#F9FAFB", borderBottom: "1px solid #E5E7EB", color: "#4B5563" }}>
                            <th style={{ padding: "12px 16px" }}>Team Member</th>
                            <th style={{ padding: "12px 16px" }}>Assigned Role</th>
                            <th style={{ padding: "12px 16px" }}>Account Status</th>
                            <th style={{ padding: "12px 16px" }}>Last Login</th>
                            <th style={{ padding: "12px 16px", textAlign: "right" }}>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {users.map((u) => (
                            <tr key={u.id} style={{ borderBottom: "1px solid #F3F4F6" }}>
                              <td style={{ padding: "14px 16px" }}>
                                <strong>{u.name}</strong>
                                <br />
                                <small style={{ color: "#6B7280" }}>{u.email} {u.phone ? `· ${u.phone}` : ""}</small>
                              </td>
                              <td style={{ padding: "14px 16px" }}>
                                <span style={{
                                  padding: "4px 10px",
                                  borderRadius: "4px",
                                  fontSize: "11px",
                                  fontWeight: "600",
                                  background: u.role === "OWNER" ? "#E0F2FE" : u.role === "MANAGER" ? "#FEF3C7" : "#F3F4F6",
                                  color: u.role === "OWNER" ? "#0369A1" : u.role === "MANAGER" ? "#B45309" : "#374151",
                                }}>
                                  {u.role}
                                </span>
                              </td>
                              <td style={{ padding: "14px 16px" }}>
                                <span style={{
                                  display: "inline-flex",
                                  alignItems: "center",
                                  gap: "6px",
                                  fontSize: "12px",
                                  color: u.isActive ? "#10B981" : "#EF4444",
                                }}>
                                  <span style={{ width: "8px", height: "8px", borderRadius: "50%", background: u.isActive ? "#10B981" : "#EF4444" }} />
                                  {u.isActive ? "Active" : "Deactivated"}
                                </span>
                              </td>
                              <td style={{ padding: "14px 16px", color: "#6B7280" }}>
                                {u.lastLogin ? new Date(u.lastLogin).toLocaleString() : "Never"}
                              </td>
                              <td style={{ padding: "14px 16px", textAlign: "right" }}>
                                {u.id !== currentUser.id && (
                                  <div style={{ display: "inline-flex", gap: "8px" }}>
                                    <button
                                      onClick={() => toggleUserActive(u)}
                                      style={{ padding: "4px 8px", fontSize: "12px", borderRadius: "4px", border: "1px solid #D1D5DB", background: "#FFFFFF", cursor: "pointer" }}
                                    >
                                      {u.isActive ? "Deactivate" : "Activate"}
                                    </button>
                                    <button
                                      onClick={() => deleteUser(u)}
                                      style={{ padding: "4px 8px", fontSize: "12px", borderRadius: "4px", border: "1px solid #FCA5A5", background: "#FEF2F2", color: "#DC2626", cursor: "pointer" }}
                                    >
                                      Delete
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              )}

              {/* Invite User Modal */}
              {inviteModalOpen && (
                <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
                  <div style={{ background: "#FFFFFF", borderRadius: "12px", padding: "28px", maxWidth: "460px", width: "100%", boxShadow: "0 20px 25px -5px rgba(0,0,0,0.15)" }}>
                    <h3 style={{ margin: "0 0 6px", fontSize: "18px", color: "#0F4C5C" }}>Invite Studio Member</h3>
                    <p style={{ margin: "0 0 20px", fontSize: "13px", color: "#6B7280" }}>Assign granular role permissions to control dashboard access.</p>
                    <form onSubmit={handleInviteUser} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                      <div>
                        <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Full Name *</label>
                        <input
                          required
                          value={inviteForm.name}
                          onChange={(e) => setInviteForm({ ...inviteForm, name: e.target.value })}
                          placeholder="e.g. Ananya Rao"
                          style={{ width: "100%", padding: "9px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13.5px", boxSizing: "border-box" }}
                        />
                      </div>
                      <div>
                        <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Email Address *</label>
                        <input
                          type="email"
                          required
                          value={inviteForm.email}
                          onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })}
                          placeholder="ananya@houseofmehrang.com"
                          style={{ width: "100%", padding: "9px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13.5px", boxSizing: "border-box" }}
                        />
                      </div>
                      <div>
                        <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Role & Permissions *</label>
                        <select
                          value={inviteForm.role}
                          onChange={(e) => setInviteForm({ ...inviteForm, role: e.target.value as Role })}
                          style={{ width: "100%", padding: "9px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13.5px", boxSizing: "border-box" }}
                        >
                          <option value="STAFF">Staff (View & Update Orders / Inquiries only)</option>
                          <option value="MANAGER">Manager (Everything except Users & Secrets)</option>
                          <option value="OWNER">Owner (Unrestricted Access)</option>
                        </select>
                      </div>
                      <div>
                        <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Initial Password (min 8 chars)</label>
                        <input
                          type="password"
                          value={inviteForm.password}
                          onChange={(e) => setInviteForm({ ...inviteForm, password: e.target.value })}
                          placeholder="Default: Mehrang@2026!"
                          style={{ width: "100%", padding: "9px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13.5px", boxSizing: "border-box" }}
                        />
                      </div>
                      <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end", marginTop: "10px" }}>
                        <button type="button" onClick={() => setInviteModalOpen(false)} style={{ padding: "9px 16px", background: "#F3F4F6", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "13px" }}>
                          Cancel
                        </button>
                        <button type="submit" style={{ padding: "9px 18px", background: "#0F4C5C", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "13px", fontWeight: "500" }}>
                          Send Studio Access
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ===================================================================
              TAB 3: ACTIVITY LOG (AUDIT TRAIL)
              =================================================================== */}
          {activeTab === "activity" && (
            <div>
              <div style={{ marginBottom: "24px" }}>
                <span style={{ fontSize: "12px", letterSpacing: "0.15em", textTransform: "uppercase", color: "#D48B38", fontWeight: "600" }}>
                  Compliance & Security
                </span>
                <h1 style={{ fontSize: "24px", fontWeight: "300", color: "#0F4C5C", margin: "4px 0 0" }}>
                  System Audit & Activity Trail
                </h1>
                <p style={{ color: "#6B7280", fontSize: "13px", margin: "4px 0 0" }}>
                  Immutable log recording who changed what, action types, entity targets, and timestamps.
                </p>
              </div>

              {/* Filters */}
              <div style={{ background: "#FFFFFF", padding: "16px", borderRadius: "8px", border: "1px solid #E5E7EB", marginBottom: "20px", display: "flex", gap: "16px", flexWrap: "wrap", alignItems: "center" }}>
                <input
                  type="text"
                  placeholder="Filter by user or action keyword..."
                  value={activitySearch}
                  onChange={(e) => setActivitySearch(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && fetchActivityLogs()}
                  style={{ flex: 1, minWidth: "220px", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13.5px" }}
                />
                <select
                  value={activityActionFilter}
                  onChange={(e) => setActivityActionFilter(e.target.value)}
                  style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13.5px" }}
                >
                  <option value="ALL">All Recorded Actions</option>
                  <option value="LOGIN_SUCCESS">Successful Logins</option>
                  <option value="LOGIN_FAILED">Failed Login Attempts</option>
                  <option value="USER_INVITE">User Invitations</option>
                  <option value="ORDER_STATUS_UPDATE">Order Status Updates</option>
                  <option value="PRODUCT_UPDATE">Catalog / Stock Changes</option>
                  <option value="SETTINGS_UPDATE">Settings & Media Updates</option>
                </select>
                <button
                  onClick={() => { setActivityPage(1); fetchActivityLogs() }}
                  style={{ padding: "8px 16px", background: "#F3F4F6", border: "1px solid #D1D5DB", borderRadius: "6px", cursor: "pointer", fontSize: "13px" }}
                >
                  Filter
                </button>
              </div>

              {/* Activity Table */}
              <div style={{ background: "#FFFFFF", borderRadius: "8px", border: "1px solid #E5E7EB", overflow: "hidden" }}>
                {activityLoading ? (
                  <div style={{ textAlign: "center", padding: "40px 0" }}>Querying audit records...</div>
                ) : activityLogs.length === 0 ? (
                  <div style={{ textAlign: "center", padding: "40px 0", color: "#6B7280" }}>No audit log entries matching criteria.</div>
                ) : (
                  <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "13px" }}>
                    <thead>
                      <tr style={{ background: "#F9FAFB", borderBottom: "1px solid #E5E7EB", color: "#4B5563" }}>
                        <th style={{ padding: "12px 16px" }}>Timestamp</th>
                        <th style={{ padding: "12px 16px" }}>User</th>
                        <th style={{ padding: "12px 16px" }}>Action</th>
                        <th style={{ padding: "12px 16px" }}>Entity</th>
                        <th style={{ padding: "12px 16px" }}>Details</th>
                        <th style={{ padding: "12px 16px" }}>IP Address</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activityLogs.map((log) => (
                        <tr key={log.id} style={{ borderBottom: "1px solid #F3F4F6" }}>
                          <td style={{ padding: "12px 16px", color: "#4B5563", whiteSpace: "nowrap" }}>
                            {new Date(log.createdAt).toLocaleString()}
                          </td>
                          <td style={{ padding: "12px 16px" }}>
                            <strong>{log.userName}</strong>
                            <br />
                            <small style={{ color: "#6B7280" }}>{log.userRole}</small>
                          </td>
                          <td style={{ padding: "12px 16px" }}>
                            <span style={{
                              padding: "3px 8px",
                              borderRadius: "4px",
                              fontSize: "11px",
                              fontWeight: "600",
                              background: log.action.includes("FAILED") ? "#FEE2E2" : log.action.includes("UPDATE") ? "#FEF3C7" : "#E0F2FE",
                              color: log.action.includes("FAILED") ? "#991B1B" : log.action.includes("UPDATE") ? "#92400E" : "#0369A1",
                            }}>
                              {log.action}
                            </span>
                          </td>
                          <td style={{ padding: "12px 16px", color: "#374151" }}>
                            {log.entityType}
                          </td>
                          <td style={{ padding: "12px 16px", maxWidth: "340px", fontSize: "12px", color: "#6B7280", wordBreak: "break-word" }}>
                            {log.details ? JSON.stringify(log.details) : "—"}
                          </td>
                          <td style={{ padding: "12px 16px", color: "#9CA3AF", fontFamily: "monospace", fontSize: "11px" }}>
                            {log.ipAddress || "127.0.0.1"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}

                {/* Pagination */}
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 20px", borderTop: "1px solid #E5E7EB", background: "#F9FAFB" }}>
                  <span style={{ fontSize: "12px", color: "#6B7280" }}>Page {activityPage} of {activityTotalPages}</span>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      disabled={activityPage <= 1}
                      onClick={() => setActivityPage((p) => Math.max(1, p - 1))}
                      style={{ padding: "6px 12px", borderRadius: "4px", border: "1px solid #D1D5DB", background: "#fff", cursor: activityPage <= 1 ? "not-allowed" : "pointer" }}
                    >
                      Previous
                    </button>
                    <button
                      disabled={activityPage >= activityTotalPages}
                      onClick={() => setActivityPage((p) => p + 1)}
                      style={{ padding: "6px 12px", borderRadius: "4px", border: "1px solid #D1D5DB", background: "#fff", cursor: activityPage >= activityTotalPages ? "not-allowed" : "pointer" }}
                    >
                      Next
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ===================================================================
              TAB: CATALOGUE MANAGEMENT
              =================================================================== */}
          {activeTab === "catalogue" && (
            <CatalogueTab
              token={token!}
              userRole={currentUser.role}
              showToast={showToast}
              confirmAction={setConfirmDialog}
            />
          )}

          {/* ===================================================================
              TAB: STOCK MANAGEMENT & AUDIT LOGS
              =================================================================== */}
          {activeTab === "stock" && (
            <StockTab
              token={token!}
              userRole={currentUser.role}
              showToast={showToast}
              confirmAction={setConfirmDialog}
            />
          )}

          {/* ===================================================================
              TAB: MEDIA LIBRARY
              =================================================================== */}
          {activeTab === "media" && (
            <MediaTab
              token={token!}
              userRole={currentUser.role}
              showToast={showToast}
              confirmAction={setConfirmDialog}
            />
          )}

          {/* ===================================================================
              TAB: ORDERS & SHIPMENTS
              =================================================================== */}
          {activeTab === "orders" && (
            <OrdersTab
              token={token!}
              userRole={currentUser.role}
              showToast={showToast}
              confirmAction={setConfirmDialog}
            />
          )}

          {/* ===================================================================
              TAB: ENQUIRIES & TRADE APPLICATIONS
              =================================================================== */}
          {activeTab === "enquiries" && (
            <EnquiriesTab
              token={token!}
              userRole={currentUser.role}
              showToast={showToast}
              confirmAction={setConfirmDialog}
            />
          )}

          {/* ===================================================================
              TAB: CUSTOMERS & CLIENT 360
              =================================================================== */}
          {activeTab === "customers" && (
            <CustomersTab
              token={token!}
              userRole={currentUser.role}
              showToast={showToast}
              confirmAction={setConfirmDialog}
            />
          )}

          {/* ===================================================================
              TAB: CONTENT & EDITORIAL CMS
              =================================================================== */}
          {activeTab === "content" && (
            <ContentTab
              token={token!}
              userRole={currentUser.role}
              showToast={showToast}
              confirmAction={setConfirmDialog}
            />
          )}

          {/* ===================================================================
              TAB: STUDIO SETTINGS & PAYMENT STATUS
              =================================================================== */}
          {activeTab === "settings" && (
            <SettingsTab
              token={token!}
              userRole={currentUser.role}
              showToast={showToast}
              confirmAction={setConfirmDialog}
            />
          )}

          {/* ===================================================================
              TAB: SEO SUITE & URL ARCHITECTURE
              =================================================================== */}
          {activeTab === "seo" && (
            <SeoTab
              token={token!}
              userRole={currentUser.role}
              showToast={showToast}
              confirmAction={setConfirmDialog}
            />
          )}

          {/* ===================================================================
              TAB: ANALYTICS, TRACKING & DPDP COOKIE BANNER
              =================================================================== */}
          {activeTab === "analytics" && (
            <AnalyticsTab
              token={token!}
              userRole={currentUser.role}
              showToast={showToast}
              confirmAction={setConfirmDialog}
            />
          )}
        </main>
      </div>
    </div>
  )
}
