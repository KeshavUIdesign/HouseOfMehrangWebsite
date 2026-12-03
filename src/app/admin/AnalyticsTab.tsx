import React, { useState, useEffect } from "react"

interface AnalyticsTabProps {
  token: string
  userRole: "OWNER" | "MANAGER" | "STAFF"
  showToast: (msg: string, type?: "success" | "error") => void
  confirmAction: (dialog: any) => void
}

export function AnalyticsTab({ token, userRole, showToast }: AnalyticsTabProps) {
  const [activeSubTab, setActiveSubTab] = useState<"traffic" | "tags" | "cookies" | "custom">("traffic")
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  // Tracking Tags & Cookie Config
  const [config, setConfig] = useState<any>({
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
        essential: true,
        analytics: false,
        marketing: false,
      },
    },
    customCode: {
      headCode: "",
      bodyCode: "",
      testModeOnly: true,
    },
  })

  // Traffic summary
  const [trafficSummary, setTrafficSummary] = useState<any>(null)

  const isStaff = userRole === "STAFF"
  const isOwner = userRole === "OWNER"

  useEffect(() => {
    fetchAnalytics()
  }, [])

  const fetchAnalytics = async () => {
    setLoading(true)
    try {
      const res = await fetch("/api/admin/analytics", {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const data = await res.json()
        if (data.config) setConfig(data.config)
        if (data.trafficSummary) setTrafficSummary(data.trafficSummary)
      }
    } catch (err) {
      console.error("Failed to fetch analytics:", err)
    } finally {
      setLoading(false)
    }
  }

  const handleSaveTags = async () => {
    if (isStaff) return
    setSaving(true)
    try {
      const res = await fetch("/api/admin/analytics", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ga4Id: config.ga4Id,
          gtmId: config.gtmId,
          metaPixelId: config.metaPixelId,
          clarityId: config.clarityId,
          cookieConsent: config.cookieConsent,
        }),
      })

      if (!res.ok) throw new Error("Failed to save tracking settings")
      showToast("Tracking tags and cookie consent saved!", "success")
    } catch (err: any) {
      showToast(err.message || "Save failed", "error")
    } finally {
      setSaving(false)
    }
  }

  const handleSaveCustomCode = async () => {
    if (!isOwner) {
      showToast("Only Studio Owners can modify custom header/body scripts.", "error")
      return
    }

    setSaving(true)
    try {
      const res = await fetch("/api/admin/analytics/custom-code", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(config.customCode),
      })

      if (!res.ok) throw new Error("Failed to save custom scripts")
      showToast("Custom code updated successfully!", "success")
    } catch (err: any) {
      showToast(err.message || "Failed to update custom code", "error")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      {/* Header & Sub-Tabs */}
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
            Analytics, Tracking & DPDP Privacy Compliance
          </h2>
          <p style={{ color: "#6B7280", fontSize: "14px", margin: 0 }}>
            Manage Google Analytics 4, Meta Pixel, Microsoft Clarity, and DPDP Act-compliant cookie consent opt-ins.
          </p>
        </div>

        <div style={{ display: "flex", background: "#F3F4F6", padding: "4px", borderRadius: "8px", gap: "4px" }}>
          {[
            { key: "traffic", label: "📈 Traffic Overview" },
            { key: "tags", label: "🏷️ Tracking Tags" },
            { key: "cookies", label: "🍪 DPDP Cookie Banner" },
            { key: "custom", label: "💻 Custom Scripts (Owner)" },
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
          SUB-TAB 1: TRAFFIC OVERVIEW & CONSOLE LAUNCHERS
          ========================================================= */}
      {activeSubTab === "traffic" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          {/* Quick Console Launchers */}
          <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
            <a
              href="https://analytics.google.com/analytics/web/#/"
              target="_blank"
              rel="noreferrer"
              style={{
                flex: 1,
                minWidth: "240px",
                background: "#FFFFFF",
                border: "1px solid #E5E7EB",
                borderRadius: "10px",
                padding: "16px 20px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                textDecoration: "none",
                color: "#111827",
                boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <span style={{ fontSize: "24px" }}>📊</span>
                <div>
                  <strong style={{ fontSize: "14px", display: "block" }}>Open Google Analytics 4</strong>
                  <span style={{ fontSize: "12px", color: "#6B7280" }}>Full real-time audience & event metrics</span>
                </div>
              </div>
              <span style={{ fontSize: "14px", color: "#0F4C5C" }}>↗</span>
            </a>

            <a
              href="https://search.google.com/search-console"
              target="_blank"
              rel="noreferrer"
              style={{
                flex: 1,
                minWidth: "240px",
                background: "#FFFFFF",
                border: "1px solid #E5E7EB",
                borderRadius: "10px",
                padding: "16px 20px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                textDecoration: "none",
                color: "#111827",
                boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <span style={{ fontSize: "24px" }}>🔍</span>
                <div>
                  <strong style={{ fontSize: "14px", display: "block" }}>Open Google Search Console</strong>
                  <span style={{ fontSize: "12px", color: "#6B7280" }}>Organic impressions, queries & index status</span>
                </div>
              </div>
              <span style={{ fontSize: "14px", color: "#0F4C5C" }}>↗</span>
            </a>
          </div>

          {/* Traffic KPI Metrics & Data Source */}
          {!config.ga4Id || !trafficSummary?.connected ? (
            <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px dashed #D1D5DB", padding: "40px 24px", textAlign: "center" }}>
              <span style={{ fontSize: "36px", display: "block", marginBottom: "12px" }}>📊</span>
              <h3 style={{ fontSize: "17px", fontWeight: "600", color: "#0F4C5C", margin: "0 0 8px" }}>
                Traffic Analytics Not Connected Yet
              </h3>
              <p style={{ fontSize: "13px", color: "#6B7280", maxWidth: "480px", margin: "0 auto 20px", lineHeight: "1.5" }}>
                House of Mehrang does not display simulated or fake traffic statistics. Connect your official Google Analytics 4 Measurement ID to stream real visitor sessions and live engagement.
              </p>
              <button
                onClick={() => setActiveSubTab("tags")}
                style={{
                  background: "#0F4C5C",
                  color: "#FFFFFF",
                  border: "none",
                  borderRadius: "8px",
                  padding: "10px 20px",
                  fontSize: "13.5px",
                  fontWeight: "500",
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  boxShadow: "0 2px 4px rgba(15, 76, 92, 0.15)",
                }}
              >
                <span>🏷️</span>
                <span>Connect Google Analytics</span>
              </button>
            </div>
          ) : (
            <>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "16px" }}>
                <div style={{ background: "#FFFFFF", borderRadius: "10px", border: "1px solid #E5E7EB", padding: "20px" }}>
                  <span style={{ fontSize: "12px", color: "#6B7280", textTransform: "uppercase", fontWeight: "600" }}>Sessions (30 Days)</span>
                  <div style={{ fontSize: "24px", fontWeight: "700", color: "#0F4C5C", marginTop: "4px" }}>
                    {trafficSummary?.sessionsLast30Days?.toLocaleString() || "Not connected yet"}
                  </div>
                  <span style={{ fontSize: "11px", color: "#6B7280" }}>Live GA4 Stream</span>
                </div>

                <div style={{ background: "#FFFFFF", borderRadius: "10px", border: "1px solid #E5E7EB", padding: "20px" }}>
                  <span style={{ fontSize: "12px", color: "#6B7280", textTransform: "uppercase", fontWeight: "600" }}>Unique Visitors</span>
                  <div style={{ fontSize: "24px", fontWeight: "700", color: "#0F4C5C", marginTop: "4px" }}>
                    {trafficSummary?.uniqueVisitorsLast30Days?.toLocaleString() || "Not connected yet"}
                  </div>
                  <span style={{ fontSize: "11px", color: "#6B7280" }}>Live GA4 Stream</span>
                </div>

                <div style={{ background: "#FFFFFF", borderRadius: "10px", border: "1px solid #E5E7EB", padding: "20px" }}>
                  <span style={{ fontSize: "12px", color: "#6B7280", textTransform: "uppercase", fontWeight: "600" }}>Avg Session Duration</span>
                  <div style={{ fontSize: "24px", fontWeight: "700", color: "#0F4C5C", marginTop: "4px" }}>
                    {trafficSummary?.avgSessionDuration || "Not connected yet"}
                  </div>
                  <span style={{ fontSize: "11px", color: "#6B7280" }}>Live GA4 Stream</span>
                </div>

                <div style={{ background: "#FFFFFF", borderRadius: "10px", border: "1px solid #E5E7EB", padding: "20px" }}>
                  <span style={{ fontSize: "12px", color: "#6B7280", textTransform: "uppercase", fontWeight: "600" }}>Bounce Rate</span>
                  <div style={{ fontSize: "24px", fontWeight: "700", color: "#0F4C5C", marginTop: "4px" }}>
                    {trafficSummary?.bounceRate || "Not connected yet"}
                  </div>
                  <span style={{ fontSize: "11px", color: "#6B7280" }}>Live GA4 Stream</span>
                </div>
              </div>

              {/* Traffic Breakdown: Referrers & Top Pages */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
                <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "20px" }}>
                  <h4 style={{ fontSize: "15px", fontWeight: "600", color: "#111827", margin: "0 0 16px" }}>Traffic Sources & Referrals</h4>
                  <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    {(trafficSummary?.topReferrers || []).map((ref: any, idx: number) => (
                      <div key={idx} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "13px", padding: "8px 0", borderBottom: "1px solid #F3F4F6" }}>
                        <div>
                          <strong style={{ color: "#374151" }}>{ref.source}</strong>
                          <div style={{ fontSize: "11px", color: "#9CA3AF" }}>{ref.visits} sessions</div>
                        </div>
                        <span style={{ padding: "3px 8px", background: "rgba(15, 76, 92, 0.08)", color: "#0F4C5C", borderRadius: "4px", fontWeight: "600", fontSize: "12px" }}>{ref.share}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "20px" }}>
                  <h4 style={{ fontSize: "15px", fontWeight: "600", color: "#111827", margin: "0 0 16px" }}>Most Engaging Studio Destinations</h4>
                  <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                    {(trafficSummary?.topPages || []).map((pg: any, idx: number) => (
                      <div key={idx} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: "13px", padding: "8px 0", borderBottom: "1px solid #F3F4F6" }}>
                        <div>
                          <strong style={{ color: "#374151" }}>{pg.title}</strong>
                          <div style={{ fontSize: "11px", color: "#9CA3AF", fontFamily: "monospace" }}>{pg.path}</div>
                        </div>
                        <span style={{ color: "#4B5563", fontSize: "12px" }}>{pg.views.toLocaleString()} views</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* =========================================================
          SUB-TAB 2: TRACKING TAGS & MEASUREMENT IDS
          ========================================================= */}
      {activeSubTab === "tags" && (
        <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "24px" }}>
          <h3 style={{ fontSize: "16px", fontWeight: "600", color: "#111827", margin: "0 0 6px" }}>
            Marketing Tags & Measurement IDs
          </h3>
          <p style={{ fontSize: "13px", color: "#6B7280", margin: "0 0 20px" }}>
            Configure your analytics IDs. Scripts are loaded strictly after a visitor gives consent on the DPDP Act banner.
          </p>

          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                Google Analytics 4 Measurement ID
              </label>
              <input
                type="text"
                disabled={isStaff}
                value={config.ga4Id || ""}
                onChange={(e) => setConfig({ ...config, ga4Id: e.target.value })}
                placeholder="G-XXXXXXXXXX"
                style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px", fontFamily: "monospace" }}
              />
              <span style={{ fontSize: "11px", color: "#6B7280" }}>Found in GA4 Admin → Data Streams → Web Stream Details.</span>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                Google Tag Manager Container ID (Optional)
              </label>
              <input
                type="text"
                disabled={isStaff}
                value={config.gtmId || ""}
                onChange={(e) => setConfig({ ...config, gtmId: e.target.value })}
                placeholder="GTM-XXXXXXX"
                style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px", fontFamily: "monospace" }}
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                  Meta Pixel ID (Facebook / Instagram)
                </label>
                <input
                  type="text"
                  disabled={isStaff}
                  value={config.metaPixelId || ""}
                  onChange={(e) => setConfig({ ...config, metaPixelId: e.target.value })}
                  placeholder="123456789012345"
                  style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px", fontFamily: "monospace" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                  Microsoft Clarity Project ID (Heatmaps & Session Recordings)
                </label>
                <input
                  type="text"
                  disabled={isStaff}
                  value={config.clarityId || ""}
                  onChange={(e) => setConfig({ ...config, clarityId: e.target.value })}
                  placeholder="e.g. ms-clarity-hm"
                  style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px", fontFamily: "monospace" }}
                />
              </div>
            </div>

            {!isStaff && (
              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "12px" }}>
                <button
                  type="button"
                  onClick={handleSaveTags}
                  disabled={saving}
                  style={{ padding: "10px 24px", background: "#0F4C5C", color: "#FFFFFF", border: "none", borderRadius: "6px", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}
                >
                  {saving ? "Saving..." : "Save Tracking Tags"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================
          SUB-TAB 3: DPDP ACT COOKIE CONSENT BANNER
          ========================================================= */}
      {activeSubTab === "cookies" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 420px", gap: "24px" }}>
          {/* Banner Settings Form */}
          <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "24px", display: "flex", flexDirection: "column", gap: "18px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ fontSize: "16px", fontWeight: "600", color: "#111827", margin: 0 }}>
                India DPDP Act Cookie Compliance
              </h3>
              <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "13px", fontWeight: "600" }}>
                <input
                  type="checkbox"
                  disabled={isStaff}
                  checked={config.cookieConsent?.enabled ?? true}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      cookieConsent: { ...config.cookieConsent, enabled: e.target.checked },
                    })
                  }
                  style={{ width: "18px", height: "18px", accentColor: "#0F4C5C" }}
                />
                Banner Active
              </label>
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                Banner Headline
              </label>
              <input
                type="text"
                disabled={isStaff}
                value={config.cookieConsent?.headline || ""}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    cookieConsent: { ...config.cookieConsent, headline: e.target.value },
                  })
                }
                style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px" }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                Explanatory Body Text
              </label>
              <textarea
                rows={4}
                disabled={isStaff}
                value={config.cookieConsent?.body || ""}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    cookieConsent: { ...config.cookieConsent, body: e.target.value },
                  })
                }
                style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px", lineHeight: "1.5" }}
              />
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                  Privacy Policy Link
                </label>
                <input
                  type="text"
                  disabled={isStaff}
                  value={config.cookieConsent?.privacyPolicyLink || "/privacy"}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      cookieConsent: { ...config.cookieConsent, privacyPolicyLink: e.target.value },
                    })
                  }
                  style={{ width: "100%", padding: "8px 10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                  Consent Duration (Days)
                </label>
                <input
                  type="number"
                  disabled={isStaff}
                  value={config.cookieConsent?.cookieDurationDays || 180}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      cookieConsent: { ...config.cookieConsent, cookieDurationDays: Number(e.target.value) },
                    })
                  }
                  style={{ width: "100%", padding: "8px 10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                />
              </div>
            </div>

            {!isStaff && (
              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "12px" }}>
                <button
                  type="button"
                  onClick={handleSaveTags}
                  disabled={saving}
                  style={{ padding: "10px 24px", background: "#0F4C5C", color: "#FFFFFF", border: "none", borderRadius: "6px", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}
                >
                  {saving ? "Saving..." : "Save Cookie Settings"}
                </button>
              </div>
            )}
          </div>

          {/* Right: Live Interactive DPDP Cookie Banner Preview */}
          <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "20px" }}>
            <h4 style={{ fontSize: "14px", fontWeight: "600", color: "#111827", margin: "0 0 14px" }}>
              Live Visitor Banner Preview
            </h4>

            {/* Preview Banner Box */}
            <div
              style={{
                background: "#0F4C5C",
                color: "#FFFFFF",
                borderRadius: "10px",
                padding: "20px",
                boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.2)",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "8px" }}>
                <span style={{ fontSize: "18px" }}>🛡️</span>
                <strong style={{ fontSize: "14px", color: "#F3F4F6" }}>
                  {config.cookieConsent?.headline}
                </strong>
              </div>
              <p style={{ fontSize: "12px", color: "#D1D5DB", margin: "0 0 16px", lineHeight: "1.5" }}>
                {config.cookieConsent?.body}
              </p>

              <div style={{ background: "rgba(255,255,255,0.08)", borderRadius: "6px", padding: "10px 12px", marginBottom: "16px", fontSize: "12px", display: "flex", flexDirection: "column", gap: "6px" }}>
                <label style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <input type="checkbox" checked disabled style={{ accentColor: "#D48B38" }} />
                  <span>Essential Cookies (Required for secure checkout)</span>
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                  <input type="checkbox" defaultChecked style={{ accentColor: "#D48B38" }} />
                  <span>Analytics & Design Engagement Cookies</span>
                </label>
              </div>

              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                <button
                  type="button"
                  style={{ flex: 1, padding: "8px 12px", background: "#D48B38", color: "#FFFFFF", border: "none", borderRadius: "6px", fontSize: "12px", fontWeight: "600", cursor: "pointer" }}
                >
                  Accept All
                </button>
                <button
                  type="button"
                  style={{ flex: 1, padding: "8px 12px", background: "rgba(255,255,255,0.15)", color: "#FFFFFF", border: "none", borderRadius: "6px", fontSize: "12px", cursor: "pointer" }}
                >
                  Essential Only
                </button>
              </div>
            </div>

            <p style={{ fontSize: "12px", color: "#6B7280", marginTop: "16px", lineHeight: "1.5" }}>
              💡 In compliance with the Digital Personal Data Protection (DPDP) Act of India, non-essential cookies must never be set before the user clicks "Accept".
            </p>
          </div>
        </div>
      )}

      {/* =========================================================
          SUB-TAB 4: CUSTOM SCRIPTS (OWNER ONLY)
          ========================================================= */}
      {activeSubTab === "custom" && (
        <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "24px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "6px" }}>
            <h3 style={{ fontSize: "16px", fontWeight: "600", color: "#111827", margin: 0 }}>
              Custom &lt;head&gt; and &lt;body&gt; Script Injection
            </h3>
            <span style={{ fontSize: "11px", fontWeight: "700", color: "#B45309", background: "#FEF3C7", padding: "4px 10px", borderRadius: "12px" }}>
              OWNER PRIVILEGE ONLY
            </span>
          </div>
          <p style={{ fontSize: "13px", color: "#6B7280", margin: "0 0 16px" }}>
            Add custom verification tags or chat widgets. For safety, Test Mode runs scripts only for logged-in studio administrators.
          </p>

          <div style={{ background: "#FEF2F2", border: "1px solid #FCA5A5", borderRadius: "8px", padding: "14px", marginBottom: "20px", color: "#991B1B", fontSize: "13px" }}>
            ⚠️ <strong>Security Notice:</strong> Injected code runs in visitor browsers. Ensure any third-party scripts come from verified, trusted vendors.
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                Custom Header HTML / Script (Appends inside &lt;head&gt;)
              </label>
              <textarea
                rows={5}
                disabled={!isOwner}
                value={config.customCode?.headCode || ""}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    customCode: { ...config.customCode, headCode: e.target.value },
                  })
                }
                placeholder="<!-- e.g. <script src='https://trusted-vendor.com/sdk.js'></script> -->"
                style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "12px", fontFamily: "monospace", lineHeight: "1.5" }}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                Custom Body HTML / Script (Appends before closing &lt;/body&gt;)
              </label>
              <textarea
                rows={5}
                disabled={!isOwner}
                value={config.customCode?.bodyCode || ""}
                onChange={(e) =>
                  setConfig({
                    ...config,
                    customCode: { ...config.customCode, bodyCode: e.target.value },
                  })
                }
                placeholder="<!-- e.g. <script>...</script> -->"
                style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "12px", fontFamily: "monospace", lineHeight: "1.5" }}
              />
            </div>

            <div style={{ borderTop: "1px solid #E5E7EB", paddingTop: "16px" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "10px", cursor: isOwner ? "pointer" : "default", fontSize: "13px", fontWeight: "600" }}>
                <input
                  type="checkbox"
                  disabled={!isOwner}
                  checked={config.customCode?.testModeOnly ?? true}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      customCode: { ...config.customCode, testModeOnly: e.target.checked },
                    })
                  }
                  style={{ width: "18px", height: "18px", accentColor: "#0F4C5C" }}
                />
                Test Mode Active (Executes only for logged-in studio administrators)
              </label>
            </div>

            {isOwner && (
              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "12px" }}>
                <button
                  type="button"
                  onClick={handleSaveCustomCode}
                  disabled={saving}
                  style={{ padding: "10px 24px", background: "#0F4C5C", color: "#FFFFFF", border: "none", borderRadius: "6px", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}
                >
                  {saving ? "Saving..." : "Save Custom Scripts"}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
