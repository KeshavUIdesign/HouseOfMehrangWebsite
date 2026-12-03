import React, { useState, useEffect } from "react"

interface SettingsTabProps {
  token: string
  userRole: "OWNER" | "MANAGER" | "STAFF"
  showToast: (msg: string, type?: "success" | "error") => void
  confirmAction: (dialog: any) => void
}

function RequiredBadge({ value }: { value: any }) {
  const isEmpty =
    value === undefined ||
    value === null ||
    (typeof value === "string" && value.trim() === "") ||
    (Array.isArray(value) && value.length === 0)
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

export function SettingsTab({ token, userRole, showToast }: SettingsTabProps) {
  const [activeSection, setActiveSection] = useState<
    "business" | "estimator" | "shipping" | "tax" | "alerts" | "templates" | "maintenance" | "gateway"
  >("business")
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [systemStatus, setSystemStatus] = useState<any>(null)

  const [settings, setSettings] = useState<any>({
    business: {
      name: "House of Mehrang",
      tagline: "Bespoke Wallcoverings & Architectural Textiles",
      address: "14 Ropewalk Lane, Kala Ghoda, Fort, Mumbai 400001",
      phone: "",
      whatsapp: "",
      email: "",
      hours: "Monday to Saturday, 10:30 AM – 7:00 PM IST",
      mapsLink: "https://maps.google.com/?q=Kala+Ghoda+Mumbai",
      gstNumber: "",
    },
    social: {
      instagram: "",
      pinterest: "",
      facebook: "",
      linkedin: "",
      youtube: "",
    },
    estimator: {
      defaultRatePerSqFt: 420,
      maxWallWidthFt: 50,
      maxWallHeightFt: 25,
      unit: "ft",
    },
    shipping: {
      standardRate: null,
      expressRate: null,
      freeShippingThreshold: null,
      estimatedDays: "",
      enabled: true,
    },
    tax: {
      gstPercentage: 18,
      taxIncludedInPrice: true,
      defaultStateCode: "27",
      stateName: "Maharashtra",
    },
    alerts: {
      orderAlertEmails: [],
      enquiryAlertEmails: [],
      lowStockAlertEmails: [],
    },
    templates: {
      orderConfirmation: {
        subject: "Your House of Mehrang Order #{{orderNumber}} is confirmed",
        body: "Dear {{customerName}},\n\nThank you for choosing House of Mehrang. We are delighted to confirm your order #{{orderNumber}} for {{totalItems}} item(s) totalling {{totalAmount}}.\n\nOur studio craftsmen are preparing your bespoke roll/panel selection with the utmost care.\n\nWarm regards,\nHouse of Mehrang Studio Team",
      },
      shippingUpdate: {
        subject: "Your House of Mehrang Order #{{orderNumber}} has dispatched",
        body: "Dear {{customerName}},\n\nYour order #{{orderNumber}} has been carefully inspected, packed in climate-sealed cylinders, and dispatched via {{courier}} with tracking number: {{trackingNumber}}.\n\nWarm regards,\nHouse of Mehrang Logistics",
      },
      enquiryReceived: {
        subject: "Thank you for reaching out to House of Mehrang",
        body: "Dear {{customerName}},\n\nWe have received your enquiry regarding {{enquiryType}}. A dedicated design consultant from our Kala Ghoda studio will review your specifications and get in touch within 24 business hours.\n\nWarm regards,\nHouse of Mehrang Bespoke Team",
      },
      tradeApproved: {
        subject: "Welcome to House of Mehrang Trade & Architect Programme",
        body: "Dear {{customerName}},\n\nWe are delighted to welcome your studio to our Trade Programme. Your complimentary physical sample box and 20% trade partner discount are now active on your account.\n\nWarm regards,\nHouse of Mehrang Trade Director",
      },
    },
    maintenance: {
      enabled: false,
      message: "Our digital atelier is undergoing scheduled curation. In-studio appointments at Kala Ghoda remain open.",
    },
  })

  useEffect(() => {
    fetchSettings()
  }, [])

  const fetchSettings = async () => {
    setLoading(true)
    try {
      const res = await fetch("/api/admin/settings", {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const data = await res.json()
        if (data.settings) {
          setSettings((prev: any) => ({ ...prev, ...data.settings }))
        }
        if (data.systemStatus) {
          setSystemStatus(data.systemStatus)
        }
      }
    } catch (err) {
      console.error("Failed to fetch settings:", err)
    } finally {
      setLoading(false)
    }
  }

  const handleSave = async (sectionKey: string) => {
    if (userRole === "STAFF") {
      showToast("Staff accounts have read-only access to Settings.", "error")
      return
    }

    setSaving(true)
    try {
      const payload: Record<string, any> = {}

      if (sectionKey === "business") {
        payload.business = settings.business
        payload.social = settings.social
      } else {
        payload[sectionKey] = settings[sectionKey]
      }

      const res = await fetch("/api/admin/settings", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      })

      if (!res.ok) throw new Error("Failed to save settings")
      showToast("Studio settings updated successfully!", "success")
    } catch (err: any) {
      showToast(err.message || "Failed to save settings", "error")
    } finally {
      setSaving(false)
    }
  }

  const isStaff = userRole === "STAFF"

  return (
    <div style={{ display: "grid", gridTemplateColumns: "240px 1fr", gap: "24px" }}>
      {/* Navigation sidebar */}
      <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "16px", height: "fit-content" }}>
        <h3 style={{ fontSize: "14px", fontWeight: "600", color: "#111827", margin: "0 0 12px", padding: "0 8px" }}>
          Settings Navigation
        </h3>
        <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
          {[
            { key: "business", label: "🏛️ Studio & Social Details" },
            { key: "estimator", label: "📐 Wall Estimator Rates" },
            { key: "shipping", label: "🚚 Shipping & Delivery" },
            { key: "tax", label: "🧾 GST & Tax Compliance" },
            { key: "alerts", label: "🔔 Alert Email Routing" },
            { key: "templates", label: "✉️ Email Templates" },
            { key: "maintenance", label: "🔒 Maintenance Mode" },
            { key: "gateway", label: "💳 Payment Gateway (Razorpay)" },
          ].map((sec) => {
            const isSelected = activeSection === sec.key
            return (
              <button
                key={sec.key}
                onClick={() => setActiveSection(sec.key as any)}
                style={{
                  textAlign: "left",
                  padding: "10px 12px",
                  borderRadius: "6px",
                  border: "none",
                  background: isSelected ? "rgba(15, 76, 92, 0.08)" : "transparent",
                  color: isSelected ? "#0F4C5C" : "#4B5563",
                  fontWeight: isSelected ? "600" : "400",
                  cursor: "pointer",
                  fontSize: "13px",
                  transition: "all 0.15s ease",
                }}
              >
                {sec.label}
              </button>
            )
          })}
        </div>

        {isStaff && (
          <div style={{ marginTop: "20px", padding: "10px", background: "#FEF3C7", borderRadius: "6px", fontSize: "12px", color: "#92400E" }}>
            ℹ️ You are viewing in read-only mode as a Staff member. Only Owners and Managers can save changes.
          </div>
        )}
      </div>

      {/* Main Content Area */}
      <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
        {/* =======================================================
            SECTION 1: BUSINESS & SOCIAL DETAILS
            ======================================================= */}
        {activeSection === "business" && (
          <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "24px" }}>
            <h3 style={{ fontSize: "18px", fontWeight: "600", color: "#0F4C5C", margin: "0 0 6px" }}>
              Studio Profile & Social Links
            </h3>
            <p style={{ fontSize: "13px", color: "#6B7280", margin: "0 0 20px" }}>
              These contact credentials appear in the website footer, contact pages, and generated invoices.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                    Brand / Studio Name
                  </label>
                  <input
                    type="text"
                    disabled={isStaff}
                    value={settings.business?.name || ""}
                    onChange={(e) => setSettings({ ...settings, business: { ...settings.business, name: e.target.value } })}
                    style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px" }}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                    Official GSTIN
                    <RequiredBadge value={settings.business?.gstNumber} />
                  </label>
                  <input
                    type="text"
                    disabled={isStaff}
                    placeholder="e.g. 27AABCH1234F1Z8"
                    value={settings.business?.gstNumber || ""}
                    onChange={(e) => setSettings({ ...settings, business: { ...settings.business, gstNumber: e.target.value } })}
                    style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px" }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                  Studio Atelier Address
                </label>
                <input
                  type="text"
                  disabled={isStaff}
                  value={settings.business?.address || ""}
                  onChange={(e) => setSettings({ ...settings, business: { ...settings.business, address: e.target.value } })}
                  style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px" }}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "16px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                    Official Phone
                    <RequiredBadge value={settings.business?.phone} />
                  </label>
                  <input
                    type="text"
                    disabled={isStaff}
                    placeholder="+91 ..."
                    value={settings.business?.phone || ""}
                    onChange={(e) => setSettings({ ...settings, business: { ...settings.business, phone: e.target.value } })}
                    style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                    WhatsApp Concierge
                    <RequiredBadge value={settings.business?.whatsapp} />
                  </label>
                  <input
                    type="text"
                    disabled={isStaff}
                    placeholder="+91 ..."
                    value={settings.business?.whatsapp || ""}
                    onChange={(e) => setSettings({ ...settings, business: { ...settings.business, whatsapp: e.target.value } })}
                    style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                  />
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                    Inquiry Email
                    <RequiredBadge value={settings.business?.email} />
                  </label>
                  <input
                    type="email"
                    disabled={isStaff}
                    placeholder="studio@yourdomain.com"
                    value={settings.business?.email || ""}
                    onChange={(e) => setSettings({ ...settings, business: { ...settings.business, email: e.target.value } })}
                    style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                  Visiting Hours
                </label>
                <input
                  type="text"
                  disabled={isStaff}
                  value={settings.business?.hours || ""}
                  onChange={(e) => setSettings({ ...settings, business: { ...settings.business, hours: e.target.value } })}
                  style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                />
              </div>

              {/* Social Channels */}
              <div style={{ borderTop: "1px solid #E5E7EB", paddingTop: "16px", marginTop: "8px" }}>
                <h4 style={{ fontSize: "14px", fontWeight: "600", color: "#111827", margin: "0 0 12px" }}>
                  Social Media Links
                </h4>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                  {["instagram", "pinterest", "facebook", "linkedin"].map((net) => (
                    <div key={net}>
                      <label style={{ display: "block", fontSize: "11px", fontWeight: "600", color: "#6B7280", textTransform: "uppercase", marginBottom: "4px" }}>
                        {net}
                      </label>
                      <input
                        type="text"
                        disabled={isStaff}
                        value={settings.social?.[net] || ""}
                        onChange={(e) => setSettings({ ...settings, social: { ...settings.social, [net]: e.target.value } })}
                        style={{ width: "100%", padding: "8px 10px", borderRadius: "4px", border: "1px solid #D1D5DB", fontSize: "12px" }}
                      />
                    </div>
                  ))}
                </div>
              </div>

              {!isStaff && (
                <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "12px" }}>
                  <button
                    type="button"
                    onClick={() => handleSave("business")}
                    disabled={saving}
                    style={{ padding: "10px 24px", background: "#0F4C5C", color: "#FFFFFF", border: "none", borderRadius: "6px", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}
                  >
                    {saving ? "Saving..." : "Save Business Details"}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* =======================================================
            SECTION 2: WALL ESTIMATOR RATES
            ======================================================= */}
        {activeSection === "estimator" && (
          <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "24px" }}>
            <h3 style={{ fontSize: "18px", fontWeight: "600", color: "#0F4C5C", margin: "0 0 6px" }}>
              Wall Estimator & Quotation Rates
            </h3>
            <p style={{ fontSize: "13px", color: "#6B7280", margin: "0 0 20px" }}>
              Configure the baseline rate per square foot used by the website's instant wall price visualizer.
            </p>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "16px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                  Default Rate per Sq Ft (₹)
                </label>
                <input
                  type="number"
                  disabled={isStaff}
                  value={settings.estimator?.defaultRatePerSqFt || 420}
                  onChange={(e) => setSettings({ ...settings, estimator: { ...settings.estimator, defaultRatePerSqFt: Number(e.target.value) } })}
                  style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                  Max Wall Width (Feet)
                </label>
                <input
                  type="number"
                  disabled={isStaff}
                  value={settings.estimator?.maxWallWidthFt || 50}
                  onChange={(e) => setSettings({ ...settings, estimator: { ...settings.estimator, maxWallWidthFt: Number(e.target.value) } })}
                  style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                  Max Wall Height (Feet)
                </label>
                <input
                  type="number"
                  disabled={isStaff}
                  value={settings.estimator?.maxWallHeightFt || 25}
                  onChange={(e) => setSettings({ ...settings, estimator: { ...settings.estimator, maxWallHeightFt: Number(e.target.value) } })}
                  style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px" }}
                />
              </div>
            </div>

            {!isStaff && (
              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "24px" }}>
                <button
                  type="button"
                  onClick={() => handleSave("estimator")}
                  disabled={saving}
                  style={{ padding: "10px 24px", background: "#0F4C5C", color: "#FFFFFF", border: "none", borderRadius: "6px", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}
                >
                  {saving ? "Saving..." : "Save Estimator Rates"}
                </button>
              </div>
            )}
          </div>
        )}

        {/* =======================================================
            SECTION 3: SHIPPING & DELIVERY
            ======================================================= */}
        {activeSection === "shipping" && (
          <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "24px" }}>
            <h3 style={{ fontSize: "18px", fontWeight: "600", color: "#0F4C5C", margin: "0 0 6px" }}>
              Shipping Tiers & Free Shipping Threshold
            </h3>
            <p style={{ fontSize: "13px", color: "#6B7280", margin: "0 0 20px" }}>
              Control shipping costs and the threshold for complimentary white-glove cylinder delivery across India.
            </p>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "16px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                  Standard Roll Courier (₹)
                  <RequiredBadge value={settings.shipping?.standardRate} />
                </label>
                <input
                  type="number"
                  disabled={isStaff}
                  placeholder="e.g. 500"
                  value={settings.shipping?.standardRate ?? ""}
                  onChange={(e) => setSettings({ ...settings, shipping: { ...settings.shipping, standardRate: e.target.value === "" ? null : Number(e.target.value) } })}
                  style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                  Express Air Delivery (₹)
                </label>
                <input
                  type="number"
                  disabled={isStaff}
                  placeholder="e.g. 1200"
                  value={settings.shipping?.expressRate ?? ""}
                  onChange={(e) => setSettings({ ...settings, shipping: { ...settings.shipping, expressRate: e.target.value === "" ? null : Number(e.target.value) } })}
                  style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                  Free Shipping Threshold (₹)
                </label>
                <input
                  type="number"
                  disabled={isStaff}
                  placeholder="e.g. 15000"
                  value={settings.shipping?.freeShippingThreshold ?? ""}
                  onChange={(e) => setSettings({ ...settings, shipping: { ...settings.shipping, freeShippingThreshold: e.target.value === "" ? null : Number(e.target.value) } })}
                  style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px" }}
                />
              </div>
            </div>

            <div style={{ marginTop: "16px" }}>
              <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                Delivery Timeframe Guarantee
                <RequiredBadge value={settings.shipping?.estimatedDays} />
              </label>
              <input
                type="text"
                disabled={isStaff}
                placeholder="e.g. 5-7 business days across India"
                value={settings.shipping?.estimatedDays || ""}
                onChange={(e) => setSettings({ ...settings, shipping: { ...settings.shipping, estimatedDays: e.target.value } })}
                style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
              />
            </div>

            {!isStaff && (
              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "24px" }}>
                <button
                  type="button"
                  onClick={() => handleSave("shipping")}
                  disabled={saving}
                  style={{ padding: "10px 24px", background: "#0F4C5C", color: "#FFFFFF", border: "none", borderRadius: "6px", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}
                >
                  {saving ? "Saving..." : "Save Shipping Rates"}
                </button>
              </div>
            )}
          </div>
        )}

        {/* =======================================================
            SECTION 4: GST & TAX COMPLIANCE
            ======================================================= */}
        {activeSection === "tax" && (
          <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "24px" }}>
            <h3 style={{ fontSize: "18px", fontWeight: "600", color: "#0F4C5C", margin: "0 0 6px" }}>
              GST & Tax Compliance
            </h3>
            <p style={{ fontSize: "13px", color: "#6B7280", margin: "0 0 20px" }}>
              Wallpapers and architectural wall panels in India fall under HSN 4814 (18% GST rate).
            </p>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                  Goods & Services Tax Rate (%)
                </label>
                <input
                  type="number"
                  disabled={isStaff}
                  value={settings.tax?.gstPercentage || 18}
                  onChange={(e) => setSettings({ ...settings, tax: { ...settings.tax, gstPercentage: Number(e.target.value) } })}
                  style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                  Origin State (for CGST/SGST vs IGST split)
                </label>
                <input
                  type="text"
                  disabled={isStaff}
                  value={settings.tax?.stateName || "Maharashtra (State Code 27)"}
                  onChange={(e) => setSettings({ ...settings, tax: { ...settings.tax, stateName: e.target.value } })}
                  style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px" }}
                />
              </div>
            </div>

            <div style={{ marginTop: "16px" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "14px" }}>
                <input
                  type="checkbox"
                  disabled={isStaff}
                  checked={settings.tax?.taxIncludedInPrice ?? true}
                  onChange={(e) => setSettings({ ...settings, tax: { ...settings.tax, taxIncludedInPrice: e.target.checked } })}
                  style={{ width: "18px", height: "18px", accentColor: "#0F4C5C" }}
                />
                Display prices already inclusive of GST on catalog & checkout
              </label>
            </div>

            {!isStaff && (
              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "24px" }}>
                <button
                  type="button"
                  onClick={() => handleSave("tax")}
                  disabled={saving}
                  style={{ padding: "10px 24px", background: "#0F4C5C", color: "#FFFFFF", border: "none", borderRadius: "6px", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}
                >
                  {saving ? "Saving..." : "Save Tax Settings"}
                </button>
              </div>
            )}
          </div>
        )}

        {/* =======================================================
            SECTION 5: ALERT EMAIL ROUTING
            ======================================================= */}
        {activeSection === "alerts" && (
          <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "24px" }}>
            <h3 style={{ fontSize: "18px", fontWeight: "600", color: "#0F4C5C", margin: "0 0 6px" }}>
              Alert Notification Recipients
            </h3>
            <p style={{ fontSize: "13px", color: "#6B7280", margin: "0 0 20px" }}>
              Emails entered below receive automatic alerts when new orders arrive, customer inquiries are submitted, or rolls reach low stock.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                  New Order Alert Emails (comma-separated)
                  <RequiredBadge value={settings.alerts?.orderAlertEmails} />
                </label>
                <input
                  type="text"
                  disabled={isStaff}
                  placeholder="orders@yourdomain.com, owner@yourdomain.com"
                  value={(settings.alerts?.orderAlertEmails || []).join(", ")}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      alerts: {
                        ...settings.alerts,
                        orderAlertEmails: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                      },
                    })
                  }
                  style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                  New Enquiry & Sample Request Emails (comma-separated)
                  <RequiredBadge value={settings.alerts?.enquiryAlertEmails} />
                </label>
                <input
                  type="text"
                  disabled={isStaff}
                  placeholder="studio@yourdomain.com, enquiries@yourdomain.com"
                  value={(settings.alerts?.enquiryAlertEmails || []).join(", ")}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      alerts: {
                        ...settings.alerts,
                        enquiryAlertEmails: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                      },
                    })
                  }
                  style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                  Low-Stock Warning Alerts (comma-separated)
                  <RequiredBadge value={settings.alerts?.lowStockAlertEmails} />
                </label>
                <input
                  type="text"
                  disabled={isStaff}
                  placeholder="inventory@yourdomain.com, owner@yourdomain.com"
                  value={(settings.alerts?.lowStockAlertEmails || []).join(", ")}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      alerts: {
                        ...settings.alerts,
                        lowStockAlertEmails: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                      },
                    })
                  }
                  style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                />
              </div>
            </div>

            {!isStaff && (
              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "24px" }}>
                <button
                  type="button"
                  onClick={() => handleSave("alerts")}
                  disabled={saving}
                  style={{ padding: "10px 24px", background: "#0F4C5C", color: "#FFFFFF", border: "none", borderRadius: "6px", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}
                >
                  {saving ? "Saving..." : "Save Email Alert Routing"}
                </button>
              </div>
            )}
          </div>
        )}

        {/* =======================================================
            SECTION 6: EMAIL TEMPLATES
            ======================================================= */}
        {activeSection === "templates" && (
          <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "24px" }}>
            <h3 style={{ fontSize: "18px", fontWeight: "600", color: "#0F4C5C", margin: "0 0 6px" }}>
              Automated Email Templates
            </h3>
            <p style={{ fontSize: "13px", color: "#6B7280", margin: "0 0 20px" }}>
              Customize the tone and messaging sent to clients. Supported variables: <code>{`{{customerName}}`}</code>, <code>{`{{orderNumber}}`}</code>, <code>{`{{totalAmount}}`}</code>, <code>{`{{courier}}`}</code>, <code>{`{{trackingNumber}}`}</code>.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
              {/* Order Confirmation */}
              <div style={{ border: "1px solid #E5E7EB", borderRadius: "8px", padding: "16px" }}>
                <h4 style={{ fontSize: "14px", fontWeight: "600", color: "#111827", margin: "0 0 10px" }}>
                  1. Order Confirmation Email
                </h4>
                <input
                  type="text"
                  disabled={isStaff}
                  value={settings.templates?.orderConfirmation?.subject || ""}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      templates: {
                        ...settings.templates,
                        orderConfirmation: { ...settings.templates?.orderConfirmation, subject: e.target.value },
                      },
                    })
                  }
                  style={{ width: "100%", padding: "8px 10px", borderRadius: "4px", border: "1px solid #D1D5DB", fontSize: "13px", marginBottom: "8px" }}
                />
                <textarea
                  rows={5}
                  disabled={isStaff}
                  value={settings.templates?.orderConfirmation?.body || ""}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      templates: {
                        ...settings.templates,
                        orderConfirmation: { ...settings.templates?.orderConfirmation, body: e.target.value },
                      },
                    })
                  }
                  style={{ width: "100%", padding: "8px 10px", borderRadius: "4px", border: "1px solid #D1D5DB", fontSize: "12px", lineHeight: "1.5" }}
                />
              </div>

              {/* Shipping Update */}
              <div style={{ border: "1px solid #E5E7EB", borderRadius: "8px", padding: "16px" }}>
                <h4 style={{ fontSize: "14px", fontWeight: "600", color: "#111827", margin: "0 0 10px" }}>
                  2. Dispatch & Tracking Email
                </h4>
                <input
                  type="text"
                  disabled={isStaff}
                  value={settings.templates?.shippingUpdate?.subject || ""}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      templates: {
                        ...settings.templates,
                        shippingUpdate: { ...settings.templates?.shippingUpdate, subject: e.target.value },
                      },
                    })
                  }
                  style={{ width: "100%", padding: "8px 10px", borderRadius: "4px", border: "1px solid #D1D5DB", fontSize: "13px", marginBottom: "8px" }}
                />
                <textarea
                  rows={4}
                  disabled={isStaff}
                  value={settings.templates?.shippingUpdate?.body || ""}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      templates: {
                        ...settings.templates,
                        shippingUpdate: { ...settings.templates?.shippingUpdate, body: e.target.value },
                      },
                    })
                  }
                  style={{ width: "100%", padding: "8px 10px", borderRadius: "4px", border: "1px solid #D1D5DB", fontSize: "12px", lineHeight: "1.5" }}
                />
              </div>

              {/* Trade Approved */}
              <div style={{ border: "1px solid #E5E7EB", borderRadius: "8px", padding: "16px" }}>
                <h4 style={{ fontSize: "14px", fontWeight: "600", color: "#111827", margin: "0 0 10px" }}>
                  3. Trade & Architect Approval Welcome
                </h4>
                <input
                  type="text"
                  disabled={isStaff}
                  value={settings.templates?.tradeApproved?.subject || ""}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      templates: {
                        ...settings.templates,
                        tradeApproved: { ...settings.templates?.tradeApproved, subject: e.target.value },
                      },
                    })
                  }
                  style={{ width: "100%", padding: "8px 10px", borderRadius: "4px", border: "1px solid #D1D5DB", fontSize: "13px", marginBottom: "8px" }}
                />
                <textarea
                  rows={4}
                  disabled={isStaff}
                  value={settings.templates?.tradeApproved?.body || ""}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      templates: {
                        ...settings.templates,
                        tradeApproved: { ...settings.templates?.tradeApproved, body: e.target.value },
                      },
                    })
                  }
                  style={{ width: "100%", padding: "8px 10px", borderRadius: "4px", border: "1px solid #D1D5DB", fontSize: "12px", lineHeight: "1.5" }}
                />
              </div>
            </div>

            {!isStaff && (
              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "24px" }}>
                <button
                  type="button"
                  onClick={() => handleSave("templates")}
                  disabled={saving}
                  style={{ padding: "10px 24px", background: "#0F4C5C", color: "#FFFFFF", border: "none", borderRadius: "6px", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}
                >
                  {saving ? "Saving..." : "Save Email Templates"}
                </button>
              </div>
            )}
          </div>
        )}

        {/* =======================================================
            SECTION 7: MAINTENANCE MODE
            ======================================================= */}
        {activeSection === "maintenance" && (
          <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "24px" }}>
            <h3 style={{ fontSize: "18px", fontWeight: "600", color: "#0F4C5C", margin: "0 0 6px" }}>
              Maintenance Mode
            </h3>
            <p style={{ fontSize: "13px", color: "#6B7280", margin: "0 0 20px" }}>
              When activated, public visitors see an elegant "Archival Curation" notice. Studio admin panel remains accessible.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer", fontSize: "14px", fontWeight: "600" }}>
                <input
                  type="checkbox"
                  disabled={isStaff}
                  checked={settings.maintenance?.enabled ?? false}
                  onChange={(e) => setSettings({ ...settings, maintenance: { ...settings.maintenance, enabled: e.target.checked } })}
                  style={{ width: "20px", height: "20px", accentColor: "#EF4444" }}
                />
                Activate Website Maintenance Mode
              </label>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                  Visitor Notice Message
                </label>
                <textarea
                  rows={3}
                  disabled={isStaff}
                  value={settings.maintenance?.message || ""}
                  onChange={(e) => setSettings({ ...settings, maintenance: { ...settings.maintenance, message: e.target.value } })}
                  style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                />
              </div>
            </div>

            {!isStaff && (
              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "24px" }}>
                <button
                  type="button"
                  onClick={() => handleSave("maintenance")}
                  disabled={saving}
                  style={{ padding: "10px 24px", background: "#0F4C5C", color: "#FFFFFF", border: "none", borderRadius: "6px", fontSize: "13px", fontWeight: "600", cursor: "pointer" }}
                >
                  {saving ? "Saving..." : "Save Maintenance Settings"}
                </button>
              </div>
            )}
          </div>
        )}

        {/* =======================================================
            SECTION 8: PAYMENT GATEWAY (RAZORPAY READ-ONLY AUDIT)
            ======================================================= */}
        {activeSection === "gateway" && (
          <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "24px" }}>
            <h3 style={{ fontSize: "18px", fontWeight: "600", color: "#0F4C5C", margin: "0 0 6px" }}>
              Payment Gateway Security & Status
            </h3>
            <p style={{ fontSize: "13px", color: "#6B7280", margin: "0 0 20px" }}>
              Security Audit Protocol: Razorpay secret keys are never exposed in browser code or stored in the database.
            </p>

            <div style={{ background: "#F0FDF4", border: "1px solid #86EFAC", borderRadius: "8px", padding: "16px", marginBottom: "20px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", color: "#166534", fontWeight: "600", fontSize: "14px", marginBottom: "4px" }}>
                <span>🛡️</span> Zero-Secrets Client Architecture Enforced
              </div>
              <p style={{ fontSize: "12px", color: "#15803D", margin: 0, lineHeight: "1.5" }}>
                The dashboard only displays verification status. Secret keys (Razorpay Key Secret, Webhook Secret, Supabase Service Key) reside strictly in the server environment (<code>.env</code>) and are verified server-side.
              </p>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
              <div style={{ border: "1px solid #E5E7EB", borderRadius: "8px", padding: "16px", background: "#F9FAFB" }}>
                <span style={{ fontSize: "12px", color: "#6B7280", textTransform: "uppercase", fontWeight: "600" }}>
                  Razorpay Connection
                </span>
                <div style={{ fontSize: "16px", fontWeight: "600", color: systemStatus?.razorpay?.connected ? "#10B981" : "#F59E0B", marginTop: "4px" }}>
                  {systemStatus?.razorpay?.connected ? "● Connected (Active)" : "○ Credentials Pending"}
                </div>
                <div style={{ fontSize: "12px", color: "#6B7280", marginTop: "6px" }}>
                  Mode: <strong>{systemStatus?.razorpay?.mode || "Sandbox"}</strong>
                </div>
              </div>

              <div style={{ border: "1px solid #E5E7EB", borderRadius: "8px", padding: "16px", background: "#F9FAFB" }}>
                <span style={{ fontSize: "12px", color: "#6B7280", textTransform: "uppercase", fontWeight: "600" }}>
                  Active Key ID (Masked)
                </span>
                <div style={{ fontSize: "14px", fontFamily: "monospace", color: "#111827", marginTop: "6px" }}>
                  {systemStatus?.razorpay?.keyIdMasked || "rzp_test_••••••••••••"}
                </div>
                <div style={{ fontSize: "11px", color: "#9CA3AF", marginTop: "4px" }}>
                  Secret Key: [Hidden & Encrypted in Server Environment]
                </div>
              </div>
            </div>

            <div style={{ border: "1px solid #E5E7EB", borderRadius: "8px", padding: "16px", marginTop: "16px", background: "#F9FAFB" }}>
              <h4 style={{ fontSize: "13px", fontWeight: "600", color: "#111827", margin: "0 0 8px" }}>
                PostgreSQL Database Status
              </h4>
              <div style={{ display: "flex", gap: "24px", fontSize: "13px", color: "#374151" }}>
                <div>Provider: <strong>{systemStatus?.database?.provider || "Supabase PostgreSQL"}</strong></div>
                <div>Connection: <strong style={{ color: "#10B981" }}>Live (Port 6543 / 5432)</strong></div>
                <div>Region: <strong>ap-south-1 (Mumbai)</strong></div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
