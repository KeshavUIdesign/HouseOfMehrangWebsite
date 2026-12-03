import React, { useState, useEffect } from "react"
import { A } from "../site-data"

interface SeoTabProps {
  token: string
  userRole: "OWNER" | "MANAGER" | "STAFF"
  showToast: (msg: string, type?: "success" | "error") => void
  confirmAction: (dialog: any) => void
}

interface SeoGlobal {
  siteTitle: string
  defaultMetaDescription: string
  socialShareImage: string
  favicon: string
  logo: string
  brandName: string
  language: string
  region: string
  canonicalBase: string
  gscVerification: string
  hideFromSearchEngines: boolean
}

interface SeoIssue {
  type: "critical" | "warning" | "notice"
  entity: string
  title: string
  message: string
  actionUrl?: string
}

interface SeoHealthReport {
  score: number
  totalAudited: number
  issuesCount: number
  issues: SeoIssue[]
  summary: {
    productsAudited: number
    pagesAudited: number
    articlesAudited: number
    mediaAudited: number
    missingAltCount: number
  }
}

interface UrlRedirectItem {
  id: string
  sourceUrl: string
  destinationUrl: string
  statusCode: number
  isActive: boolean
  hitCount: number
  notes?: string
  createdAt: string
}

function RequiredBadge({ value }: { value: any }) {
  const isEmpty =
    value === undefined ||
    value === null ||
    (typeof value === "string" && value.trim() === "")
  if (!isEmpty) return null
  return (
    <span
      style={{
        display: "inline-block",
        fontSize: "11px",
        fontWeight: "600",
        color: "#B45309",
        background: "#FEF3C7",
        border: "1px solid #FDE68A",
        padding: "1px 6px",
        borderRadius: "4px",
        marginLeft: "8px",
      }}
    >
      Required before launch
    </span>
  )
}

export function SeoTab({ token, userRole, showToast, confirmAction }: SeoTabProps) {
  const [activeSubTab, setActiveSubTab] = useState<"global" | "health" | "redirects" | "robots">("global")
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)

  // 1. Global SEO State
  const [seoGlobal, setSeoGlobal] = useState<SeoGlobal>({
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
  })

  // 2. SEO Health Audit State
  const [healthReport, setHealthReport] = useState<SeoHealthReport | null>(null)
  const [auditing, setAuditing] = useState(false)

  // 3. Redirects State
  const [redirects, setRedirects] = useState<UrlRedirectItem[]>([])
  const [isRedirectModalOpen, setIsRedirectModalOpen] = useState(false)
  const [redirectForm, setRedirectForm] = useState({
    sourceUrl: "",
    destinationUrl: "",
    statusCode: 301,
    notes: "",
  })

  // 4. Robots.txt State
  const [robotsTxt, setRobotsTxt] = useState("")

  const isStaff = userRole === "STAFF"

  useEffect(() => {
    fetchSeoSettings()
    fetchHealthReport()
    fetchRedirects()
  }, [])

  const fetchSeoSettings = async () => {
    try {
      const res = await fetch("/api/admin/seo", {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const data = await res.json()
        if (data.seoGlobal) setSeoGlobal(data.seoGlobal)
        if (data.robotsTxt) setRobotsTxt(data.robotsTxt)
      }
    } catch (err) {
      console.error("Failed to fetch SEO settings:", err)
    }
  }

  const fetchHealthReport = async () => {
    setAuditing(true)
    try {
      const res = await fetch("/api/admin/seo/health", {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const data = await res.json()
        setHealthReport(data)
      }
    } catch (err) {
      console.error("Failed to fetch health report:", err)
    } finally {
      setAuditing(false)
    }
  }

  const fetchRedirects = async () => {
    try {
      const res = await fetch("/api/admin/seo/redirects", {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const data = await res.json()
        setRedirects(data.redirects || [])
      }
    } catch (err) {
      console.error("Failed to fetch redirects:", err)
    }
  }

  const handleSaveGlobalSeo = async () => {
    if (isStaff) return
    setSaving(true)
    try {
      const res = await fetch("/api/admin/seo", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ seoGlobal, robotsTxt }),
      })

      if (!res.ok) throw new Error("Failed to save SEO configuration")
      showToast("Global SEO settings saved successfully!", "success")
      setHasUnsavedChanges(false)
    } catch (err: any) {
      showToast(err.message || "Failed to save SEO settings", "error")
    } finally {
      setSaving(false)
    }
  }

  const handleCreateRedirect = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!redirectForm.sourceUrl || !redirectForm.destinationUrl) {
      showToast("Source and Destination URLs are required", "error")
      return
    }

    setSaving(true)
    try {
      const res = await fetch("/api/admin/seo/redirects", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(redirectForm),
      })

      const data = await res.json()
      if (!res.ok) throw new Error(data.error || "Failed to create redirect")

      showToast("Redirect created successfully!", "success")
      setIsRedirectModalOpen(false)
      setRedirectForm({ sourceUrl: "", destinationUrl: "", statusCode: 301, notes: "" })
      fetchRedirects()
    } catch (err: any) {
      showToast(err.message || "Failed to create redirect", "error")
    } finally {
      setSaving(false)
    }
  }

  const handleToggleRedirect = async (redirect: UrlRedirectItem) => {
    if (isStaff) return
    try {
      const res = await fetch(`/api/admin/seo/redirects/${redirect.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ isActive: !redirect.isActive }),
      })
      if (!res.ok) throw new Error("Toggle failed")
      showToast(`Redirect ${!redirect.isActive ? "activated" : "deactivated"}`, "success")
      fetchRedirects()
    } catch (err: any) {
      showToast(err.message || "Action failed", "error")
    }
  }

  const handleDeleteRedirect = (redirect: UrlRedirectItem) => {
    if (isStaff) return
    confirmAction({
      title: "Delete 301 Redirect?",
      message: `Delete rule redirecting "${redirect.sourceUrl}" to "${redirect.destinationUrl}"?`,
      confirmLabel: "Delete Redirect",
      isDestructive: true,
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/admin/seo/redirects/${redirect.id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
          })
          if (!res.ok) throw new Error("Delete failed")
          showToast("Redirect deleted", "success")
          fetchRedirects()
        } catch (err: any) {
          showToast(err.message || "Failed to delete redirect", "error")
        }
      },
    })
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      {/* Header & Sub-Navigation */}
      <div
        style={{
          background: "#FFFFFF",
          borderRadius: "12px",
          border: "1px solid #E5E7EB",
          padding: "24px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "16px",
        }}
      >
        <div>
          <h2 style={{ fontSize: "20px", fontWeight: "600", color: "#0F4C5C", margin: "0 0 6px" }}>
            Search Engine Optimisation & URL Architecture
          </h2>
          <p style={{ color: "#6B7280", fontSize: "14px", margin: 0 }}>
            Configure metadata, Google preview snippets, 301 redirects, automated sitemap.xml, and schema structured data.
          </p>
        </div>

        <div style={{ display: "flex", background: "#F3F4F6", padding: "4px", borderRadius: "8px", gap: "4px" }}>
          {[
            { key: "global", label: "🌐 Global SEO & Meta" },
            { key: "health", label: `🩺 Health Audit (${healthReport?.score ?? "--"}%)` },
            { key: "redirects", label: `🔀 301 Redirects (${redirects.length})` },
            { key: "robots", label: "🤖 Robots & Sitemaps" },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveSubTab(tab.key as any)}
              style={{
                padding: "8px 16px",
                border: "none",
                borderRadius: "6px",
                cursor: "pointer",
                fontSize: "13px",
                fontWeight: activeSubTab === tab.key ? "600" : "400",
                background: activeSubTab === tab.key ? "#0F4C5C" : "transparent",
                color: activeSubTab === tab.key ? "#FFFFFF" : "#4B5563",
                transition: "all 0.15s ease",
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* =========================================================
          SUB-TAB 1: GLOBAL SEO & GOOGLE PREVIEW
          ========================================================= */}
      {activeSubTab === "global" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 420px", gap: "24px" }}>
          {/* Left: SEO Fields */}
          <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "24px", display: "flex", flexDirection: "column", gap: "18px" }}>
            <h3 style={{ fontSize: "16px", fontWeight: "600", color: "#111827", margin: 0 }}>
              Studio Meta Tags & Brand Identity
            </h3>

            <div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                <label style={{ fontSize: "12px", fontWeight: "600", color: "#374151" }}>Default Site Title</label>
                <span style={{ fontSize: "11px", color: seoGlobal.siteTitle.length > 60 ? "#EF4444" : "#6B7280" }}>
                  {seoGlobal.siteTitle.length} / 60 chars
                </span>
              </div>
              <input
                type="text"
                disabled={isStaff}
                value={seoGlobal.siteTitle}
                onChange={(e) => {
                  setSeoGlobal({ ...seoGlobal, siteTitle: e.target.value })
                  setHasUnsavedChanges(true)
                }}
                style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px" }}
              />
            </div>

            <div>
              <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                <label style={{ fontSize: "12px", fontWeight: "600", color: "#374151" }}>Default Meta Description</label>
                <span style={{ fontSize: "11px", color: seoGlobal.defaultMetaDescription.length > 160 ? "#EF4444" : "#6B7280" }}>
                  {seoGlobal.defaultMetaDescription.length} / 160 chars
                </span>
              </div>
              <textarea
                rows={4}
                disabled={isStaff}
                value={seoGlobal.defaultMetaDescription}
                onChange={(e) => {
                  setSeoGlobal({ ...seoGlobal, defaultMetaDescription: e.target.value })
                  setHasUnsavedChanges(true)
                }}
                style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px", lineHeight: "1.5" }}
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                  Canonical Website Base URL
                  <RequiredBadge value={seoGlobal.canonicalBase} />
                </label>
                <input
                  type="text"
                  disabled={isStaff}
                  placeholder="https://yourdomain.com"
                  value={seoGlobal.canonicalBase}
                  onChange={(e) => {
                    setSeoGlobal({ ...seoGlobal, canonicalBase: e.target.value })
                    setHasUnsavedChanges(true)
                  }}
                  style={{ width: "100%", padding: "8px 10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                  Language & Region
                </label>
                <div style={{ display: "flex", gap: "8px" }}>
                  <input
                    type="text"
                    disabled={isStaff}
                    value={seoGlobal.language}
                    onChange={(e) => setSeoGlobal({ ...seoGlobal, language: e.target.value })}
                    style={{ flex: 1, padding: "8px 10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                    placeholder="en-IN"
                  />
                  <input
                    type="text"
                    disabled={isStaff}
                    value={seoGlobal.region}
                    onChange={(e) => setSeoGlobal({ ...seoGlobal, region: e.target.value })}
                    style={{ flex: 1, padding: "8px 10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                    placeholder="IN-MH"
                  />
                </div>
              </div>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                Google Search Console Verification Tag / Code
                <RequiredBadge value={seoGlobal.gscVerification} />
              </label>
              <input
                type="text"
                disabled={isStaff}
                value={seoGlobal.gscVerification}
                onChange={(e) => {
                  setSeoGlobal({ ...seoGlobal, gscVerification: e.target.value })
                  setHasUnsavedChanges(true)
                }}
                placeholder="google-site-verification=xxxxxxxxxxxxxxxxxxxxxxxxx"
                style={{ width: "100%", padding: "8px 10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px", fontFamily: "monospace" }}
              />
            </div>

            {/* Emergency Search Engine Indexing Toggle */}
            <div style={{ borderTop: "1px solid #E5E7EB", paddingTop: "16px" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer", fontSize: "13px", color: seoGlobal.hideFromSearchEngines ? "#EF4444" : "#374151" }}>
                <input
                  type="checkbox"
                  disabled={isStaff}
                  checked={seoGlobal.hideFromSearchEngines}
                  onChange={(e) => {
                    setSeoGlobal({ ...seoGlobal, hideFromSearchEngines: e.target.checked })
                    setHasUnsavedChanges(true)
                  }}
                  style={{ width: "18px", height: "18px", accentColor: "#EF4444" }}
                />
                <strong>Discourage search engines from indexing this site</strong> (Adds <code>noindex, nofollow</code> headers)
              </label>
            </div>

            {!isStaff && (
              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "12px" }}>
                <button
                  type="button"
                  onClick={handleSaveGlobalSeo}
                  disabled={saving}
                  style={{
                    padding: "10px 24px",
                    background: "#0F4C5C",
                    color: "#FFFFFF",
                    border: "none",
                    borderRadius: "6px",
                    fontSize: "13px",
                    fontWeight: "600",
                    cursor: saving ? "not-allowed" : "pointer",
                  }}
                >
                  {saving ? "Saving..." : "Save Global SEO"}
                </button>
              </div>
            )}
          </div>

          {/* Right: Live Google Search Snippet Preview */}
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "20px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "14px" }}>
                <span style={{ fontSize: "16px" }}>🔍</span>
                <h4 style={{ fontSize: "14px", fontWeight: "600", color: "#111827", margin: 0 }}>
                  Live Google Search Result Preview
                </h4>
              </div>

              {/* Google Result Card Simulation */}
              <div style={{ background: "#FFFFFF", border: "1px solid #E5E7EB", borderRadius: "8px", padding: "16px", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "4px" }}>
                  <div style={{ width: "24px", height: "24px", borderRadius: "50%", background: "#F3F4F6", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "12px" }}>
                    🌿
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", fontSize: "12px", lineHeight: "1.2" }}>
                    <span style={{ color: "#202124", fontWeight: "500" }}>{seoGlobal.brandName}</span>
                    <span style={{ color: "#5F6368", fontSize: "11px" }}>{seoGlobal.canonicalBase}</span>
                  </div>
                </div>

                <div style={{ color: "#1A0DAB", fontSize: "17px", fontWeight: "400", margin: "4px 0", cursor: "pointer", lineHeight: "1.3" }}>
                  {seoGlobal.siteTitle || "House of Mehrang"}
                </div>

                <div style={{ color: "#4D5156", fontSize: "13px", lineHeight: "1.4" }}>
                  {seoGlobal.defaultMetaDescription || "No meta description provided."}
                </div>
              </div>

              <div style={{ marginTop: "14px", padding: "12px", background: "#F9FAFB", borderRadius: "6px", fontSize: "12px", color: "#6B7280" }}>
                💡 <strong>Tip for Interior Luxury Brands:</strong> Keeping your title under 60 characters and description under 155 characters prevents Google from truncating your narrative on mobile screens.
              </div>
            </div>

            {/* Social Share Card Simulation (OpenGraph) */}
            <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "20px" }}>
              <h4 style={{ fontSize: "14px", fontWeight: "600", color: "#111827", margin: "0 0 12px" }}>
                WhatsApp / Instagram Share Preview
              </h4>
              <div style={{ border: "1px solid #E5E7EB", borderRadius: "8px", overflow: "hidden", background: "#F9FAFB" }}>
                <img
                  src={`${A}/${seoGlobal.socialShareImage || "88bb3.png"}`}
                  alt="Social share banner"
                  style={{ width: "100%", height: "140px", objectFit: "cover" }}
                />
                <div style={{ padding: "12px" }}>
                  <div style={{ fontSize: "11px", color: "#9CA3AF", textTransform: "uppercase" }}>HOUSEOFMEHRANG.COM</div>
                  <div style={{ fontSize: "14px", fontWeight: "600", color: "#111827", margin: "2px 0 4px" }}>
                    {seoGlobal.siteTitle}
                  </div>
                  <div style={{ fontSize: "12px", color: "#6B7280" }}>
                    {seoGlobal.defaultMetaDescription.slice(0, 80)}...
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================
          SUB-TAB 2: SEO HEALTH AUDIT & DIAGNOSTICS
          ========================================================= */}
      {activeSubTab === "health" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          {/* Health Gauge & Audit Cards */}
          <div style={{ display: "grid", gridTemplateColumns: "240px 1fr", gap: "20px" }}>
            <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "24px", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", textAlign: "center" }}>
              <div
                style={{
                  width: "100px",
                  height: "100px",
                  borderRadius: "50%",
                  border: `8px solid ${(healthReport?.score ?? 100) > 80 ? "#10B981" : (healthReport?.score ?? 100) > 60 ? "#F59E0B" : "#EF4444"}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "28px",
                  fontWeight: "700",
                  color: "#0F4C5C",
                  marginBottom: "12px",
                }}
              >
                {healthReport?.score ?? 100}%
              </div>
              <h4 style={{ margin: "0 0 4px", fontSize: "16px", color: "#111827" }}>SEO Health Score</h4>
              <span style={{ fontSize: "12px", color: "#6B7280" }}>
                {(healthReport?.score ?? 100) > 80 ? "Excellent Archival Indexing" : "Optimization Recommended"}
              </span>
              <button
                type="button"
                onClick={fetchHealthReport}
                disabled={auditing}
                style={{ marginTop: "16px", padding: "6px 14px", background: "#F3F4F6", border: "1px solid #D1D5DB", borderRadius: "6px", fontSize: "12px", cursor: "pointer" }}
              >
                {auditing ? "Scanning Database..." : "↺ Re-run Audit"}
              </button>
            </div>

            {/* Summary Metrics */}
            <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "24px" }}>
              <h4 style={{ fontSize: "15px", fontWeight: "600", color: "#111827", margin: "0 0 16px" }}>
                Site Inventory Audited
              </h4>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "16px" }}>
                <div style={{ background: "#F9FAFB", padding: "14px", borderRadius: "8px", textAlign: "center" }}>
                  <div style={{ fontSize: "22px", fontWeight: "700", color: "#0F4C5C" }}>{healthReport?.summary.productsAudited || 0}</div>
                  <div style={{ fontSize: "12px", color: "#6B7280" }}>Artworks / Rolls</div>
                </div>
                <div style={{ background: "#F9FAFB", padding: "14px", borderRadius: "8px", textAlign: "center" }}>
                  <div style={{ fontSize: "22px", fontWeight: "700", color: "#0F4C5C" }}>{healthReport?.summary.pagesAudited || 0}</div>
                  <div style={{ fontSize: "12px", color: "#6B7280" }}>Core Pages</div>
                </div>
                <div style={{ background: "#F9FAFB", padding: "14px", borderRadius: "8px", textAlign: "center" }}>
                  <div style={{ fontSize: "22px", fontWeight: "700", color: "#0F4C5C" }}>{healthReport?.summary.articlesAudited || 0}</div>
                  <div style={{ fontSize: "12px", color: "#6B7280" }}>Journal Articles</div>
                </div>
                <div style={{ background: "#F9FAFB", padding: "14px", borderRadius: "8px", textAlign: "center" }}>
                  <div style={{ fontSize: "22px", fontWeight: "700", color: "#0F4C5C" }}>{healthReport?.summary.mediaAudited || 0}</div>
                  <div style={{ fontSize: "12px", color: "#6B7280" }}>Media Assets</div>
                </div>
              </div>
            </div>
          </div>

          {/* Actionable Issues List */}
          <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "24px" }}>
            <h4 style={{ fontSize: "15px", fontWeight: "600", color: "#111827", margin: "0 0 16px" }}>
              Diagnostics & Recommendations ({healthReport?.issuesCount || 0})
            </h4>

            {(!healthReport?.issues || healthReport.issues.length === 0) ? (
              <div style={{ padding: "32px", textAlign: "center", color: "#10B981" }}>
                ✨ Outstanding! All pages, products, and journal articles pass SEO criteria.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                {healthReport.issues.map((iss, idx) => {
                  const isCrit = iss.type === "critical"
                  const isWarn = iss.type === "warning"
                  return (
                    <div
                      key={idx}
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        gap: "12px",
                        padding: "12px 16px",
                        borderRadius: "8px",
                        background: isCrit ? "#FEF2F2" : isWarn ? "#FFFBEB" : "#F0FDF4",
                        border: `1px solid ${isCrit ? "#FCA5A5" : isWarn ? "#FCD34D" : "#86EFAC"}`,
                      }}
                    >
                      <span style={{ fontSize: "16px" }}>{isCrit ? "🔴" : isWarn ? "🟡" : "🔵"}</span>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <strong style={{ fontSize: "13px", color: "#111827" }}>{iss.title}</strong>
                          <span style={{ fontSize: "11px", fontWeight: "600", color: "#6B7280" }}>{iss.entity}</span>
                        </div>
                        <p style={{ margin: "2px 0 0", fontSize: "12px", color: "#4B5563" }}>{iss.message}</p>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================
          SUB-TAB 3: 301 URL REDIRECTS MANAGER
          ========================================================= */}
      {activeSubTab === "redirects" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div>
              <h3 style={{ fontSize: "16px", fontWeight: "600", color: "#111827", margin: "0 0 4px" }}>
                Active URL Redirects ({redirects.length})
              </h3>
              <p style={{ fontSize: "13px", color: "#6B7280", margin: 0 }}>
                Automatically forward outdated links or campaign short-links to new destinations to preserve SEO equity.
              </p>
            </div>
            {!isStaff && (
              <button
                type="button"
                onClick={() => setIsRedirectModalOpen(true)}
                style={{ padding: "8px 18px", background: "#0F4C5C", color: "#FFFFFF", border: "none", borderRadius: "6px", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}
              >
                + New 301 Redirect
              </button>
            )}
          </div>

          {/* Redirects Table */}
          <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", overflow: "hidden" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
              <thead>
                <tr style={{ background: "#F9FAFB", borderBottom: "1px solid #E5E7EB", textAlign: "left", color: "#6B7280" }}>
                  <th style={{ padding: "12px 16px" }}>Source Path (Old)</th>
                  <th style={{ padding: "12px 16px" }}>Destination URL (New)</th>
                  <th style={{ padding: "12px 16px" }}>Status Code</th>
                  <th style={{ padding: "12px 16px" }}>Total Hits</th>
                  <th style={{ padding: "12px 16px" }}>Status</th>
                  {!isStaff && <th style={{ padding: "12px 16px", textAlign: "right" }}>Actions</th>}
                </tr>
              </thead>
              <tbody>
                {redirects.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ padding: "32px", textAlign: "center", color: "#9CA3AF" }}>
                      No redirects defined yet. Click "+ New 301 Redirect" above to add one.
                    </td>
                  </tr>
                ) : (
                  redirects.map((r) => (
                    <tr key={r.id} style={{ borderBottom: "1px solid #F3F4F6" }}>
                      <td style={{ padding: "12px 16px", fontFamily: "monospace", color: "#0F4C5C", fontWeight: "600" }}>
                        {r.sourceUrl}
                      </td>
                      <td style={{ padding: "12px 16px", color: "#374151" }}>{r.destinationUrl}</td>
                      <td style={{ padding: "12px 16px" }}>
                        <span style={{ padding: "2px 8px", borderRadius: "4px", background: r.statusCode === 301 ? "#D1FAE5" : "#DBEAFE", color: r.statusCode === 301 ? "#065F46" : "#1E40AF", fontSize: "11px", fontWeight: "600" }}>
                          {r.statusCode === 301 ? "301 Permanent" : "302 Temporary"}
                        </span>
                      </td>
                      <td style={{ padding: "12px 16px", color: "#6B7280" }}>{r.hitCount} redirects</td>
                      <td style={{ padding: "12px 16px" }}>
                        <button
                          type="button"
                          disabled={isStaff}
                          onClick={() => handleToggleRedirect(r)}
                          style={{
                            border: "none",
                            background: "none",
                            color: r.isActive ? "#10B981" : "#9CA3AF",
                            cursor: isStaff ? "default" : "pointer",
                            fontSize: "12px",
                            fontWeight: "600",
                          }}
                        >
                          {r.isActive ? "● Active" : "○ Inactive"}
                        </button>
                      </td>
                      {!isStaff && (
                        <td style={{ padding: "12px 16px", textAlign: "right" }}>
                          <button
                            type="button"
                            onClick={() => handleDeleteRedirect(r)}
                            style={{ border: "none", background: "none", color: "#EF4444", fontSize: "12px", cursor: "pointer" }}
                          >
                            Delete
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* New Redirect Modal */}
          {isRedirectModalOpen && (
            <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, padding: "20px" }}>
              <div style={{ background: "#FFFFFF", borderRadius: "10px", width: "100%", maxWidth: "500px", padding: "24px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                  <h4 style={{ fontSize: "16px", fontWeight: "600", color: "#0F4C5C", margin: 0 }}>Add 301 Redirect</h4>
                  <button type="button" onClick={() => setIsRedirectModalOpen(false)} style={{ border: "none", background: "none", cursor: "pointer", fontSize: "18px" }}>✕</button>
                </div>

                <form onSubmit={handleCreateRedirect} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "4px" }}>
                      Source Path (e.g. /old-collection/calm) *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="/legacy-url-slug"
                      value={redirectForm.sourceUrl}
                      onChange={(e) => setRedirectForm({ ...redirectForm, sourceUrl: e.target.value })}
                      style={{ width: "100%", padding: "8px 10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "4px" }}>
                      Target Destination (e.g. /wallpapers) *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="/wallpapers/new-mural"
                      value={redirectForm.destinationUrl}
                      onChange={(e) => setRedirectForm({ ...redirectForm, destinationUrl: e.target.value })}
                      style={{ width: "100%", padding: "8px 10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                    />
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "4px" }}>
                        HTTP Status Code
                      </label>
                      <select
                        value={redirectForm.statusCode}
                        onChange={(e) => setRedirectForm({ ...redirectForm, statusCode: Number(e.target.value) })}
                        style={{ width: "100%", padding: "8px 10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                      >
                        <option value={301}>301 (Permanent Redirect)</option>
                        <option value={302}>302 (Temporary Redirect)</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "4px" }}>
                        Optional Internal Note
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 2026 catalogue restructure"
                        value={redirectForm.notes}
                        onChange={(e) => setRedirectForm({ ...redirectForm, notes: e.target.value })}
                        style={{ width: "100%", padding: "8px 10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                      />
                    </div>
                  </div>

                  <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", marginTop: "10px" }}>
                    <button type="button" onClick={() => setIsRedirectModalOpen(false)} style={{ padding: "8px 14px", background: "#F3F4F6", border: "none", borderRadius: "6px", fontSize: "13px", cursor: "pointer" }}>
                      Cancel
                    </button>
                    <button type="submit" disabled={saving} style={{ padding: "8px 18px", background: "#0F4C5C", color: "#FFFFFF", border: "none", borderRadius: "6px", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}>
                      {saving ? "Saving..." : "Create Redirect"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =========================================================
          SUB-TAB 4: ROBOTS.TXT & SITEMAP.XML
          ========================================================= */}
      {activeSubTab === "robots" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px" }}>
          {/* Robots.txt Editor */}
          <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "24px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
              <h3 style={{ fontSize: "16px", fontWeight: "600", color: "#111827", margin: 0 }}>
                robots.txt Configuration
              </h3>
              <a
                href="/robots.txt"
                target="_blank"
                rel="noreferrer"
                style={{ fontSize: "12px", color: "#0F4C5C", textDecoration: "underline" }}
              >
                ↗ View Live robots.txt
              </a>
            </div>
            <p style={{ fontSize: "12px", color: "#6B7280", margin: "0 0 12px" }}>
              Instructs search engine web crawlers which paths are safe to index versus confidential studio admin paths.
            </p>
            <textarea
              rows={10}
              disabled={isStaff}
              value={robotsTxt}
              onChange={(e) => {
                setRobotsTxt(e.target.value)
                setHasUnsavedChanges(true)
              }}
              style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "12px", fontFamily: "monospace", lineHeight: "1.5" }}
            />
            {!isStaff && (
              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "12px" }}>
                <button
                  type="button"
                  onClick={handleSaveGlobalSeo}
                  disabled={saving}
                  style={{ padding: "8px 18px", background: "#0F4C5C", color: "#FFFFFF", border: "none", borderRadius: "6px", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}
                >
                  Save robots.txt
                </button>
              </div>
            )}
          </div>

          {/* Sitemap.xml Info */}
          <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "24px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
              <h3 style={{ fontSize: "16px", fontWeight: "600", color: "#111827", margin: 0 }}>
                Automated sitemap.xml
              </h3>
              <a
                href="/sitemap.xml"
                target="_blank"
                rel="noreferrer"
                style={{ fontSize: "12px", color: "#0F4C5C", textDecoration: "underline" }}
              >
                ↗ View Live sitemap.xml
              </a>
            </div>
            <p style={{ fontSize: "13px", color: "#6B7280", margin: "0 0 16px", lineHeight: "1.5" }}>
              Your sitemap is generated dynamically by the server on demand. When new products, collections, or journal articles are published, they appear automatically in Google's crawl list without any manual file rebuilding.
            </p>

            <div style={{ background: "#F9FAFB", border: "1px solid #E5E7EB", borderRadius: "8px", padding: "16px", display: "flex", flexDirection: "column", gap: "10px", fontSize: "13px", color: "#374151" }}>
              <div>✓ <strong>Auto-Lastmod:</strong> Synced with PostgreSQL database timestamps.</div>
              <div>✓ <strong>Image Sitemap:</strong> Links archival wallpaper artwork previews.</div>
              <div>✓ <strong>Google Search Console Ready:</strong> Ready for submission at <code>https://houseofmehrang.com/sitemap.xml</code>.</div>
            </div>

            <div style={{ marginTop: "20px" }}>
              <h4 style={{ fontSize: "13px", fontWeight: "600", color: "#111827", margin: "0 0 8px" }}>
                Active Structured Data Schemas (JSON-LD)
              </h4>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "8px" }}>
                {["LocalBusiness (Mumbai Studio)", "Product Schema", "BreadcrumbList", "FAQPage", "Article Schema"].map((sc) => (
                  <span key={sc} style={{ padding: "4px 10px", borderRadius: "12px", background: "rgba(15, 76, 92, 0.08)", color: "#0F4C5C", fontSize: "11px", fontWeight: "600" }}>
                    ✓ {sc}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
