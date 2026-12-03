import React, { useState, useEffect } from "react"

export interface EnquiryRecord {
  id: string
  enquiryNumber: string
  type: "CONTACT" | "SAMPLE_REQUEST" | "QUOTATION" | "STUDIO_VISIT" | "TRADE_APPLICATION"
  status: "NEW" | "CONTACTED" | "SAMPLE_SENT" | "WON" | "CLOSED"
  name: string
  email: string
  phone: string
  subject?: string | null
  message?: string | null
  roomType?: string | null
  artworkName?: string | null
  wallWidth?: number | null
  wallHeight?: number | null
  wallArea?: number | null
  estimatedPrice?: number | null
  companyName?: string | null
  tradeRole?: string | null
  city?: string | null
  gstNumber?: string | null
  website?: string | null
  preferredDate?: string | null
  assignedTo?: string | null
  internalNotes?: string | null
  timeline?: any
  createdAt: string
  updatedAt: string
}

interface EnquiriesTabProps {
  token: string
  userRole: string
  showToast: (msg: string, type?: "success" | "error") => void
  confirmAction: (dialog: { title: string; message: string; onConfirm: () => void }) => void
}

const TYPE_CONFIG: Record<string, { label: string; icon: string }> = {
  ALL: { label: "All Messages", icon: "📬" },
  QUOTATION: { label: "Wall Quotations", icon: "📐" },
  SAMPLE_REQUEST: { label: "Sample Requests", icon: "📦" },
  TRADE_APPLICATION: { label: "Trade Partner", icon: "🏛️" },
  STUDIO_VISIT: { label: "Studio Visits", icon: "☕" },
  CONTACT: { label: "Contact Form", icon: "✉️" },
}

const STATUS_CONFIG: Record<string, { label: string; bg: string; color: string }> = {
  NEW: { label: "New Lead", bg: "#FEF3C7", color: "#92400E" },
  CONTACTED: { label: "Contacted", bg: "#E0F2FE", color: "#0369A1" },
  SAMPLE_SENT: { label: "Sample Sent", bg: "#EDE9FE", color: "#6D28D9" },
  WON: { label: "Won / Approved", bg: "#ECFDF5", color: "#065F46" },
  CLOSED: { label: "Closed", bg: "#F3F4F6", color: "#6B7280" },
}

export default function EnquiriesTab({ token, userRole, showToast, confirmAction }: EnquiriesTabProps) {
  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [typeFilter, setTypeFilter] = useState<string>("ALL")
  const [statusFilter, setStatusFilter] = useState<string>("ALL")
  const [search, setSearch] = useState<string>("")
  const [page, setPage] = useState<number>(1)
  const [totalPages, setTotalPages] = useState<number>(1)
  const [counts, setCounts] = useState<Record<string, number>>({})

  // Drawer
  const [selectedEnquiry, setSelectedEnquiry] = useState<EnquiryRecord | null>(null)
  const [statusDraft, setStatusDraft] = useState<string>("NEW")
  const [assignedToDraft, setAssignedToDraft] = useState<string>("")
  const [internalNotesDraft, setInternalNotesDraft] = useState<string>("")
  const [timelineNote, setTimelineNote] = useState<string>("")
  const [savingEnquiry, setSavingEnquiry] = useState<boolean>(false)

  // Fetch Enquiries
  const fetchEnquiries = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "15",
        type: typeFilter,
        status: statusFilter,
        search,
      })
      const res = await fetch(`/api/admin/enquiries?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || "Failed to load enquiries")
      }
      const data = await res.json()
      setEnquiries(data.enquiries || [])
      setTotalPages(data.pagination?.pages || 1)
      if (data.counts) setCounts(data.counts)
    } catch (err: any) {
      showToast(err.message, "error")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchEnquiries()
  }, [page, typeFilter, statusFilter])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setPage(1)
    fetchEnquiries()
  }

  // Open Details Drawer
  const openDrawer = (enq: EnquiryRecord) => {
    setSelectedEnquiry(enq)
    setStatusDraft(enq.status)
    setAssignedToDraft(enq.assignedTo || "")
    setInternalNotesDraft(enq.internalNotes || "")
    setTimelineNote("")
  }

  // Save Updates (Status, Assigned, Notes, Timeline)
  const handleSaveEnquiry = async () => {
    if (!selectedEnquiry) return
    setSavingEnquiry(true)
    try {
      const res = await fetch(`/api/admin/enquiries/${selectedEnquiry.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status: statusDraft,
          assignedTo: assignedToDraft,
          internalNotes: internalNotesDraft,
          timelineNote: timelineNote,
        }),
      })

      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || "Failed to update enquiry")
      }

      const updated = await res.json()
      setSelectedEnquiry(updated)
      setTimelineNote("")
      showToast("Enquiry updated successfully.")
      fetchEnquiries()
    } catch (err: any) {
      showToast(err.message, "error")
    } finally {
      setSavingEnquiry(false)
    }
  }

  // Trade Decision (Approve / Reject)
  const handleTradeDecision = (decision: "APPROVE" | "REJECT") => {
    if (!selectedEnquiry) return
    confirmAction({
      title: decision === "APPROVE" ? "Approve Trade Partner?" : "Reject Trade Application?",
      message:
        decision === "APPROVE"
          ? `Grant architect/trade program access to ${selectedEnquiry.name} (${selectedEnquiry.companyName || "Firm"}). Trade discount rates will be approved.`
          : `Decline trade partner application from ${selectedEnquiry.name}.`,
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/admin/enquiries/${selectedEnquiry.id}/trade-decision`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ decision, discountPercentage: 20 }),
          })
          if (!res.ok) throw new Error("Trade decision failed")
          const d = await res.json()
          showToast(d.message)
          setSelectedEnquiry(d.enquiry)
          fetchEnquiries()
        } catch (err: any) {
          showToast(err.message, "error")
        }
      },
    })
  }

  // Export CSV
  const handleExportCsv = () => {
    window.open("/api/admin/enquiries/export-csv", "_blank")
  }

  return (
    <div>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "22px", flexWrap: "wrap", gap: "14px" }}>
        <div>
          <span style={{ fontSize: "12px", letterSpacing: "0.15em", textTransform: "uppercase", color: "#D48B38", fontWeight: "600" }}>
            Customer Inquiries & Concierge
          </span>
          <h1 style={{ fontSize: "24px", fontWeight: "300", color: "#0F4C5C", margin: "4px 0 0" }}>
            Enquiries & Trade Applications
          </h1>
          <p style={{ color: "#6B7280", fontSize: "13px", margin: "4px 0 0" }}>
            One inbox for wall visualizer quotations, sample swatch requests, trade programme registrations, and studio visits.
          </p>
        </div>

        <div style={{ display: "flex", gap: "10px" }}>
          <button
            onClick={handleExportCsv}
            style={{ padding: "8px 14px", background: "#FFFFFF", border: "1px solid #D1D5DB", borderRadius: "6px", fontSize: "13px", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "6px" }}
          >
            📥 Export Enquiries CSV
          </button>
          <button
            onClick={fetchEnquiries}
            style={{ padding: "8px 14px", background: "#F3F4F6", border: "1px solid #D1D5DB", borderRadius: "6px", fontSize: "13px", cursor: "pointer" }}
          >
            ↻ Refresh
          </button>
        </div>
      </div>

      {/* Type Filter Tab Bar */}
      <div style={{ display: "flex", gap: "8px", borderBottom: "1px solid #E5E7EB", marginBottom: "18px", overflowX: "auto", paddingBottom: "2px" }}>
        {[
          { id: "ALL", label: `All Inbox (${counts.ALL || 0})` },
          { id: "QUOTATION", label: `Wall Quotations (${counts.QUOTATION || 0})` },
          { id: "SAMPLE_REQUEST", label: `Sample Requests (${counts.SAMPLE_REQUEST || 0})` },
          { id: "TRADE_APPLICATION", label: `Trade Programme (${counts.TRADE_APPLICATION || 0})` },
          { id: "STUDIO_VISIT", label: `Studio Visits (${counts.STUDIO_VISIT || 0})` },
          { id: "CONTACT", label: `Contact Form (${counts.CONTACT || 0})` },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => { setTypeFilter(tab.id); setPage(1) }}
            style={{
              background: "none",
              border: "none",
              padding: "8px 14px",
              fontSize: "13px",
              fontWeight: typeFilter === tab.id ? "600" : "400",
              color: typeFilter === tab.id ? "#0F4C5C" : "#6B7280",
              borderBottom: typeFilter === tab.id ? "2px solid #0F4C5C" : "2px solid transparent",
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Toolbar: Search & Status Filters */}
      <div style={{ background: "#FFFFFF", padding: "14px 18px", borderRadius: "8px", border: "1px solid #E5E7EB", marginBottom: "18px", display: "flex", gap: "12px", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
        <form onSubmit={handleSearch} style={{ display: "flex", gap: "10px", flex: 1, minWidth: "280px" }}>
          <input
            type="text"
            placeholder="Search by client name, email, phone, company, or wallpaper..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: 1, padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
          />
          <button type="submit" style={{ padding: "8px 16px", background: "#F3F4F6", border: "1px solid #D1D5DB", borderRadius: "6px", cursor: "pointer", fontSize: "13px" }}>
            Search
          </button>
        </form>

        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1) }}
          style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px", background: "#fff" }}
        >
          <option value="ALL">All Statuses</option>
          <option value="NEW">New Leads</option>
          <option value="CONTACTED">Contacted</option>
          <option value="SAMPLE_SENT">Sample Sent</option>
          <option value="WON">Won / Approved</option>
          <option value="CLOSED">Closed</option>
        </select>
      </div>

      {/* Enquiries Table */}
      <div style={{ background: "#FFFFFF", borderRadius: "8px", border: "1px solid #E5E7EB", overflow: "hidden" }}>
        {loading ? (
          <div style={{ textAlign: "center", padding: "40px 0", color: "#6B7280" }}>Loading concierge inbox...</div>
        ) : enquiries.length === 0 ? (
          <div style={{ textAlign: "center", padding: "48px 0", color: "#6B7280" }}>
            <p style={{ margin: "0 0 8px", fontSize: "14px" }}>No enquiries found in this category.</p>
            <small style={{ color: "#9CA3AF" }}>Visitor form submissions from the website will automatically arrive here.</small>
          </div>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "13.5px" }}>
            <thead>
              <tr style={{ background: "#F9FAFB", borderBottom: "1px solid #E5E7EB", color: "#4B5563" }}>
                <th style={{ padding: "12px 16px" }}>Ref & Date</th>
                <th style={{ padding: "12px 16px" }}>Client</th>
                <th style={{ padding: "12px 16px" }}>Channel / Type</th>
                <th style={{ padding: "12px 16px" }}>Summary / Request Details</th>
                <th style={{ padding: "12px 16px" }}>Status</th>
                <th style={{ padding: "12px 16px" }}>Assigned</th>
                <th style={{ padding: "12px 16px", textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {enquiries.map((e) => {
                const conf = STATUS_CONFIG[e.status] || STATUS_CONFIG.NEW
                const typeInfo = TYPE_CONFIG[e.type] || { label: e.type, icon: "✉️" }

                return (
                  <tr key={e.id} style={{ borderBottom: "1px solid #F3F4F6" }}>
                    <td style={{ padding: "14px 16px" }}>
                      <strong style={{ color: "#0F4C5C" }}>#{e.enquiryNumber}</strong>
                      <div style={{ fontSize: "11px", color: "#9CA3AF", marginTop: "2px" }}>
                        {new Date(e.createdAt).toLocaleDateString()}
                      </div>
                    </td>
                    <td style={{ padding: "14px 16px" }}>
                      <strong style={{ color: "#1F2937" }}>{e.name}</strong>
                      <div style={{ fontSize: "11.5px", color: "#6B7280" }}>
                        {e.phone} · {e.email}
                      </div>
                      {e.companyName && (
                        <div style={{ fontSize: "11px", color: "#0F4C5C", fontWeight: "600" }}>
                          {e.companyName}
                        </div>
                      )}
                    </td>
                    <td style={{ padding: "14px 16px" }}>
                      <span style={{ padding: "3px 8px", borderRadius: "4px", background: "#F3F4F6", fontSize: "12px", color: "#374151" }}>
                        {typeInfo.icon} {typeInfo.label}
                      </span>
                    </td>
                    <td style={{ padding: "14px 16px" }}>
                      {e.type === "QUOTATION" ? (
                        <div>
                          <strong style={{ color: "#0F4C5C" }}>{e.artworkName || "Wallpaper"}</strong> ({e.roomType || "Room"})
                          <div style={{ fontSize: "11.5px", color: "#6B7280" }}>
                            {e.wallWidth}ft x {e.wallHeight}ft ({e.wallArea} sq.ft.) · Est: <strong>₹{e.estimatedPrice?.toLocaleString()}</strong>
                          </div>
                        </div>
                      ) : e.type === "TRADE_APPLICATION" ? (
                        <div>
                          <span style={{ fontWeight: "600", color: "#1F2937" }}>{e.tradeRole || "Architect"}</span> · {e.city}
                          <div style={{ fontSize: "11px", color: "#6B7280" }}>GSTIN: {e.gstNumber || "Submitted"}</div>
                        </div>
                      ) : e.type === "STUDIO_VISIT" ? (
                        <div>
                          <span>Appointment: <strong>{e.preferredDate || "Requested"}</strong></span>
                          <div style={{ fontSize: "11.5px", color: "#6B7280" }}>{e.subject || e.message}</div>
                        </div>
                      ) : (
                        <div style={{ maxWidth: "240px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                          {e.subject || e.message || "Sample request"}
                        </div>
                      )}
                    </td>
                    <td style={{ padding: "14px 16px" }}>
                      <span style={{
                        padding: "3px 8px",
                        borderRadius: "20px",
                        fontSize: "11px",
                        fontWeight: "600",
                        background: conf.bg,
                        color: conf.color,
                        display: "inline-block",
                      }}>
                        {conf.label}
                      </span>
                    </td>
                    <td style={{ padding: "14px 16px", fontSize: "12.5px", color: "#6B7280" }}>
                      {e.assignedTo || "Unassigned"}
                    </td>
                    <td style={{ padding: "14px 16px", textAlign: "right" }}>
                      <button
                        onClick={() => openDrawer(e)}
                        style={{ padding: "4px 10px", fontSize: "12px", borderRadius: "4px", border: "1px solid #D1D5DB", background: "#FFFFFF", cursor: "pointer" }}
                      >
                        Open Lead →
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}

        {/* Pagination */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 18px", borderTop: "1px solid #E5E7EB", background: "#F9FAFB" }}>
          <span style={{ fontSize: "12px", color: "#6B7280" }}>Page {page} of {totalPages}</span>
          <div style={{ display: "flex", gap: "8px" }}>
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              style={{ padding: "5px 12px", borderRadius: "4px", border: "1px solid #D1D5DB", background: "#fff", cursor: page <= 1 ? "not-allowed" : "pointer" }}
            >
              Previous
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              style={{ padding: "5px 12px", borderRadius: "4px", border: "1px solid #D1D5DB", background: "#fff", cursor: page >= totalPages ? "not-allowed" : "pointer" }}
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* =======================================================================
          MODAL: ENQUIRY DETAILS & CONCIERGE DRAWER
          ======================================================================= */}
      {selectedEnquiry && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 1000, display: "flex", justifyContent: "flex-end" }}>
          <div style={{ background: "#FFFFFF", width: "100%", maxWidth: "720px", height: "100%", display: "flex", flexDirection: "column", boxShadow: "-4px 0 24px rgba(0,0,0,0.15)" }}>
            {/* Header */}
            <div style={{ padding: "18px 24px", borderBottom: "1px solid #E5E7EB", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <span style={{ fontSize: "11px", letterSpacing: "0.15em", textTransform: "uppercase", color: "#D48B38", fontWeight: "600" }}>
                  {TYPE_CONFIG[selectedEnquiry.type]?.label || selectedEnquiry.type}
                </span>
                <h2 style={{ fontSize: "20px", fontWeight: "500", color: "#0F4C5C", margin: "2px 0 0" }}>
                  Enquiry #{selectedEnquiry.enquiryNumber}
                </h2>
              </div>
              <button onClick={() => setSelectedEnquiry(null)} style={{ background: "none", border: "none", fontSize: "20px", cursor: "pointer", color: "#6B7280" }}>✕</button>
            </div>

            {/* Body */}
            <div style={{ flex: 1, overflowY: "auto", padding: "24px", display: "flex", flexDirection: "column", gap: "20px" }}>
              {/* Trade Application Special Action Bar */}
              {selectedEnquiry.type === "TRADE_APPLICATION" && userRole !== "STAFF" && (
                <div style={{ background: "#F0FDF4", border: "1px solid #BBF7D0", padding: "16px", borderRadius: "8px" }}>
                  <div style={{ fontSize: "13px", fontWeight: "600", color: "#166534" }}>Trade Partner Application Review</div>
                  <p style={{ fontSize: "12.5px", color: "#374151", margin: "4px 0 12px" }}>
                    Verified GST & Architecture credentials. Approving will send welcoming partner terms and 20% trade pricing.
                  </p>
                  <div style={{ display: "flex", gap: "10px" }}>
                    <button
                      onClick={() => handleTradeDecision("APPROVE")}
                      style={{ padding: "7px 16px", background: "#059669", color: "#fff", border: "none", borderRadius: "6px", fontSize: "13px", cursor: "pointer", fontWeight: "500" }}
                    >
                      ✓ Approve Trade Partner (20% Trade Terms)
                    </button>
                    <button
                      onClick={() => handleTradeDecision("REJECT")}
                      style={{ padding: "7px 14px", background: "#FEF2F2", color: "#DC2626", border: "1px solid #FCA5A5", borderRadius: "6px", fontSize: "13px", cursor: "pointer" }}
                    >
                      Decline Application
                    </button>
                  </div>
                </div>
              )}

              {/* Quotation Specs Box */}
              {selectedEnquiry.type === "QUOTATION" && (
                <div style={{ background: "#F0FDF4", border: "1px solid #BBF7D0", padding: "16px", borderRadius: "8px" }}>
                  <span style={{ fontSize: "11px", fontWeight: "700", color: "#166534", textTransform: "uppercase" }}>Wall Visualizer Estimate</span>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginTop: "8px", fontSize: "13px" }}>
                    <div>Artwork: <strong>{selectedEnquiry.artworkName || "Veil of Spring"}</strong></div>
                    <div>Room Type: <strong>{selectedEnquiry.roomType || "Living Room"}</strong></div>
                    <div>Width: <strong>{selectedEnquiry.wallWidth} ft</strong> · Height: <strong>{selectedEnquiry.wallHeight} ft</strong></div>
                    <div>Calculated Area: <strong>{selectedEnquiry.wallArea} sq.ft.</strong></div>
                    <div style={{ gridColumn: "span 2", fontSize: "15px", fontWeight: "700", color: "#0F4C5C", marginTop: "4px" }}>
                      Estimated Order Value: ₹{selectedEnquiry.estimatedPrice?.toLocaleString()}
                    </div>
                  </div>
                </div>
              )}

              {/* Client Contact Info */}
              <div style={{ background: "#FFFFFF", padding: "16px", borderRadius: "8px", border: "1px solid #E5E7EB" }}>
                <span style={{ fontSize: "11px", fontWeight: "700", color: "#6B7280", textTransform: "uppercase" }}>Client Details</span>
                <div style={{ fontSize: "15px", fontWeight: "600", color: "#1F2937", marginTop: "4px" }}>{selectedEnquiry.name}</div>
                <div style={{ display: "flex", gap: "16px", marginTop: "4px", fontSize: "13px", color: "#4B5563", flexWrap: "wrap" }}>
                  <span>Email: <strong>{selectedEnquiry.email}</strong></span>
                  <span>Phone: <strong>{selectedEnquiry.phone}</strong></span>
                  {selectedEnquiry.city && <span>City: <strong>{selectedEnquiry.city}</strong></span>}
                </div>
                {selectedEnquiry.companyName && (
                  <div style={{ marginTop: "8px", paddingTop: "8px", borderTop: "1px solid #F3F4F6", fontSize: "12.5px" }}>
                    <div>Firm: <strong>{selectedEnquiry.companyName}</strong> ({selectedEnquiry.tradeRole})</div>
                    {selectedEnquiry.gstNumber && <div>GSTIN: <code>{selectedEnquiry.gstNumber}</code></div>}
                    {selectedEnquiry.website && (
                      <div>
                        Portfolio: <a href={selectedEnquiry.website} target="_blank" rel="noreferrer" style={{ color: "#0F4C5C" }}>{selectedEnquiry.website} ↗</a>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Message / Subject */}
              <div style={{ background: "#F9FAFB", padding: "16px", borderRadius: "8px", border: "1px solid #E5E7EB" }}>
                <span style={{ fontSize: "11px", fontWeight: "700", color: "#6B7280", textTransform: "uppercase" }}>Subject & Message</span>
                <div style={{ fontSize: "14px", fontWeight: "600", color: "#1F2937", marginTop: "4px" }}>{selectedEnquiry.subject || "Message from Website"}</div>
                <p style={{ fontSize: "13px", color: "#4B5563", marginTop: "6px", lineHeight: "1.5", whiteSpace: "pre-wrap" }}>
                  {selectedEnquiry.message || "No additional message text."}
                </p>
              </div>

              {/* Status & Assignment Form */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Status Progression</label>
                  <select
                    value={statusDraft}
                    onChange={(e) => setStatusDraft(e.target.value)}
                    style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px", background: "#fff", boxSizing: "border-box" }}
                  >
                    <option value="NEW">New Lead</option>
                    <option value="CONTACTED">Contacted (Called / Emailed)</option>
                    <option value="SAMPLE_SENT">Sample Sent / Dispatched</option>
                    <option value="WON">Won / Converted to Sale</option>
                    <option value="CLOSED">Closed / Archived</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Assign To Team Member</label>
                  <input
                    value={assignedToDraft}
                    onChange={(e) => setAssignedToDraft(e.target.value)}
                    placeholder="e.g. Concierge Staff, Studio Owner"
                    style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px", boxSizing: "border-box" }}
                  />
                </div>
              </div>

              {/* Internal Notes */}
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Internal Studio Notes</label>
                <textarea
                  rows={3}
                  value={internalNotesDraft}
                  onChange={(e) => setInternalNotesDraft(e.target.value)}
                  placeholder="Record customer preferences, dispatch instructions, or architect details..."
                  style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px", boxSizing: "border-box" }}
                />
              </div>

              {/* Add to Timeline */}
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Log Activity Event (Follow-up Call, WhatsApp Note)</label>
                <div style={{ display: "flex", gap: "8px" }}>
                  <input
                    value={timelineNote}
                    onChange={(e) => setTimelineNote(e.target.value)}
                    placeholder="e.g. Called client. Sample box dispatched via Blue Dart."
                    style={{ flex: 1, padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                  />
                  <button
                    type="button"
                    onClick={handleSaveEnquiry}
                    disabled={savingEnquiry}
                    style={{ padding: "8px 16px", background: "#0F4C5C", color: "#fff", border: "none", borderRadius: "6px", fontSize: "12.5px", cursor: "pointer", whiteSpace: "nowrap" }}
                  >
                    Save & Record
                  </button>
                </div>
              </div>

              {/* Timeline Log */}
              <div>
                <span style={{ fontSize: "12px", fontWeight: "700", color: "#6B7280", textTransform: "uppercase" }}>Activity Timeline</span>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "8px" }}>
                  {Array.isArray(selectedEnquiry.timeline) && selectedEnquiry.timeline.length > 0 ? (
                    selectedEnquiry.timeline.map((event: any, i: number) => (
                      <div key={i} style={{ display: "flex", gap: "10px", fontSize: "12.5px", padding: "8px 12px", background: "#F9FAFB", borderRadius: "6px", border: "1px solid #F3F4F6" }}>
                        <span style={{ color: "#D48B38" }}>●</span>
                        <div style={{ flex: 1 }}>
                          <span style={{ color: "#1F2937" }}>{event.event}</span>
                          <div style={{ fontSize: "11px", color: "#9CA3AF", marginTop: "2px" }}>
                            {event.actor} · {new Date(event.timestamp).toLocaleString()}
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div style={{ fontSize: "12px", color: "#9CA3AF" }}>No timeline events recorded yet.</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
