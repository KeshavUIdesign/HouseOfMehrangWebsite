import React, { useState, useEffect } from "react"

export interface CustomerProfile {
  name: string
  email: string
  phone: string
  city: string
  state: string
  ordersCount: number
  totalSpend: number
  enquiriesCount: number
  firstSeen: string
  lastActive: string
  isRegisteredUser: boolean
  notes: string
  orders?: any[]
  enquiries?: any[]
  address?: any
}

interface CustomersTabProps {
  token: string
  userRole: string
  showToast: (msg: string, type?: "success" | "error") => void
  confirmAction: (dialog: { title: string; message: string; onConfirm: () => void }) => void
}

export default function CustomersTab({ token, userRole, showToast, confirmAction }: CustomersTabProps) {
  const [customers, setCustomers] = useState<CustomerProfile[]>([])
  const [loading, setLoading] = useState(false)
  const [search, setSearch] = useState("")
  const [sortBy, setSortBy] = useState("recent")
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [metrics, setMetrics] = useState({
    totalCustomers: 0,
    repeatBuyersCount: 0,
    totalRevenueFromCustomers: 0,
  })

  // Customer 360 Drawer
  const [selectedCustomer, setSelectedCustomer] = useState<CustomerProfile | null>(null)
  const [customerDetailLoading, setCustomerDetailLoading] = useState(false)
  const [notesDraft, setNotesDraft] = useState("")
  const [savingNotes, setSavingNotes] = useState(false)

  // Fetch Customers
  const fetchCustomers = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "15",
        sortBy,
        search,
      })

      const res = await fetch(`/api/admin/customers?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || "Failed to load customers")
      }
      const data = await res.json()
      setCustomers(data.customers || [])
      setTotalPages(data.pagination?.pages || 1)
      if (data.metrics) setMetrics(data.metrics)
    } catch (err: any) {
      showToast(err.message, "error")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCustomers()
  }, [page, sortBy])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setPage(1)
    fetchCustomers()
  }

  // Open 360 Drawer
  const openCustomer360 = async (cust: CustomerProfile) => {
    setCustomerDetailLoading(true)
    setSelectedCustomer(cust)
    setNotesDraft(cust.notes || "")
    try {
      const res = await fetch(`/api/admin/customers/${encodeURIComponent(cust.email)}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const fullProfile = await res.json()
        setSelectedCustomer((prev) => ({ ...prev, ...fullProfile }))
        setNotesDraft(fullProfile.notes || "")
      }
    } catch {}
    setCustomerDetailLoading(false)
  }

  // Save Notes
  const handleSaveNotes = async () => {
    if (!selectedCustomer) return
    setSavingNotes(true)
    try {
      const res = await fetch(`/api/admin/customers/${encodeURIComponent(selectedCustomer.email)}/notes`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ notes: notesDraft }),
      })
      if (!res.ok) throw new Error("Failed to save notes")
      showToast("Customer notes saved.")
      setSelectedCustomer((prev) => (prev ? { ...prev, notes: notesDraft } : null))
      fetchCustomers()
    } catch (err: any) {
      showToast(err.message, "error")
    } finally {
      setSavingNotes(false)
    }
  }

  // DPDP Privacy Erasure
  const handlePrivacyDelete = (cust: CustomerProfile) => {
    confirmAction({
      title: "Erase Personal Data (India DPDP Act)?",
      message: `Are you sure you want to process a privacy erasure request for ${cust.name} (${cust.email})?\n\nThis will redact personal details from past orders while preserving accounting totals, delete non-financial enquiries, and deactivate accounts in accordance with India's Digital Personal Data Protection Act.`,
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/admin/customers/${encodeURIComponent(cust.email)}/privacy-delete`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
          })
          if (!res.ok) {
            const d = await res.json()
            throw new Error(d.error || "Erasure failed")
          }
          const d = await res.json()
          showToast(d.message)
          setSelectedCustomer(null)
          fetchCustomers()
        } catch (err: any) {
          showToast(err.message, "error")
        }
      },
    })
  }

  // Export CSV
  const handleExportCsv = () => {
    window.open("/api/admin/customers/export-csv", "_blank")
  }

  return (
    <div>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "22px", flexWrap: "wrap", gap: "14px" }}>
        <div>
          <span style={{ fontSize: "12px", letterSpacing: "0.15em", textTransform: "uppercase", color: "#D48B38", fontWeight: "600" }}>
            Client Relationships
          </span>
          <h1 style={{ fontSize: "24px", fontWeight: "300", color: "#0F4C5C", margin: "4px 0 0" }}>
            Customers & Client 360
          </h1>
          <p style={{ color: "#6B7280", fontSize: "13px", margin: "4px 0 0" }}>
            Consolidated profiles across registered accounts, guest orders, sample requests, and privacy compliance actions.
          </p>
        </div>

        <div style={{ display: "flex", gap: "10px" }}>
          <button
            onClick={handleExportCsv}
            style={{ padding: "8px 14px", background: "#FFFFFF", border: "1px solid #D1D5DB", borderRadius: "6px", fontSize: "13px", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "6px" }}
          >
            📥 Export Customers CSV
          </button>
          <button
            onClick={fetchCustomers}
            style={{ padding: "8px 14px", background: "#F3F4F6", border: "1px solid #D1D5DB", borderRadius: "6px", fontSize: "13px", cursor: "pointer" }}
          >
            ↻ Refresh
          </button>
        </div>
      </div>

      {/* Summary Metrics */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "14px", marginBottom: "22px" }}>
        <div style={{ background: "#FFFFFF", padding: "18px", borderRadius: "8px", border: "1px solid #E5E7EB" }}>
          <span style={{ fontSize: "12px", color: "#6B7280", fontWeight: "500" }}>Total Client Profiles</span>
          <div style={{ fontSize: "24px", fontWeight: "600", color: "#0F4C5C", marginTop: "4px" }}>{metrics.totalCustomers}</div>
          <small style={{ color: "#6B7280", fontSize: "11px" }}>Registered & Guest checkouts</small>
        </div>

        <div style={{ background: "#FFFFFF", padding: "18px", borderRadius: "8px", border: "1px solid #E5E7EB" }}>
          <span style={{ fontSize: "12px", color: "#6B7280", fontWeight: "500" }}>Repeat Art Buyers</span>
          <div style={{ fontSize: "24px", fontWeight: "600", color: "#1F2937", marginTop: "4px" }}>{metrics.repeatBuyersCount}</div>
          <small style={{ color: "#10B981", fontSize: "11px" }}>Clients with multiple purchases</small>
        </div>

        <div style={{ background: "#FFFFFF", padding: "18px", borderRadius: "8px", border: "1px solid #E5E7EB" }}>
          <span style={{ fontSize: "12px", color: "#6B7280", fontWeight: "500" }}>Cumulative Client Value</span>
          <div style={{ fontSize: "24px", fontWeight: "600", color: "#D48B38", marginTop: "4px" }}>₹{metrics.totalRevenueFromCustomers.toLocaleString()}</div>
          <small style={{ color: "#D48B38", fontSize: "11px" }}>Confirmed order revenue</small>
        </div>
      </div>

      {/* Search & Sort Toolbar */}
      <div style={{ background: "#FFFFFF", padding: "14px 18px", borderRadius: "8px", border: "1px solid #E5E7EB", marginBottom: "18px", display: "flex", gap: "12px", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
        <form onSubmit={handleSearch} style={{ display: "flex", gap: "10px", flex: 1, minWidth: "280px" }}>
          <input
            type="text"
            placeholder="Search by customer name, email, phone, or city..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: 1, padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
          />
          <button type="submit" style={{ padding: "8px 16px", background: "#F3F4F6", border: "1px solid #D1D5DB", borderRadius: "6px", cursor: "pointer", fontSize: "13px" }}>
            Search
          </button>
        </form>

        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <span style={{ fontSize: "12px", color: "#6B7280" }}>Sort By:</span>
          <select
            value={sortBy}
            onChange={(e) => { setSortBy(e.target.value); setPage(1) }}
            style={{ padding: "7px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px", background: "#fff" }}
          >
            <option value="recent">Recently Active</option>
            <option value="spend">Highest Total Spend (INR)</option>
            <option value="orders">Most Orders Placed</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div style={{ background: "#FFFFFF", borderRadius: "8px", border: "1px solid #E5E7EB", overflow: "hidden" }}>
        {loading ? (
          <div style={{ textAlign: "center", padding: "40px 0", color: "#6B7280" }}>Loading client directory...</div>
        ) : customers.length === 0 ? (
          <div style={{ textAlign: "center", padding: "48px 0", color: "#6B7280" }}>
            No customer profiles found.
          </div>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "13.5px" }}>
            <thead>
              <tr style={{ background: "#F9FAFB", borderBottom: "1px solid #E5E7EB", color: "#4B5563" }}>
                <th style={{ padding: "12px 16px" }}>Client</th>
                <th style={{ padding: "12px 16px" }}>Location</th>
                <th style={{ padding: "12px 16px" }}>Orders Placed</th>
                <th style={{ padding: "12px 16px" }}>Total Spend</th>
                <th style={{ padding: "12px 16px" }}>Enquiries</th>
                <th style={{ padding: "12px 16px" }}>Last Activity</th>
                <th style={{ padding: "12px 16px", textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.email} style={{ borderBottom: "1px solid #F3F4F6" }}>
                  <td style={{ padding: "14px 16px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <strong style={{ color: "#1F2937" }}>{c.name}</strong>
                      <span style={{
                        padding: "2px 6px",
                        borderRadius: "4px",
                        fontSize: "10px",
                        fontWeight: "600",
                        background: c.isRegisteredUser ? "#E0F2FE" : "#F3F4F6",
                        color: c.isRegisteredUser ? "#0369A1" : "#6B7280",
                      }}>
                        {c.isRegisteredUser ? "Member" : "Guest"}
                      </span>
                    </div>
                    <div style={{ fontSize: "11.5px", color: "#6B7280", marginTop: "2px" }}>
                      {c.email} {c.phone ? `· ${c.phone}` : ""}
                    </div>
                  </td>
                  <td style={{ padding: "14px 16px", color: "#4B5563" }}>
                    {c.city || "Mumbai"}, {c.state || "MH"}
                  </td>
                  <td style={{ padding: "14px 16px" }}>
                    <strong>{c.ordersCount}</strong> <span style={{ color: "#6B7280", fontSize: "12px" }}>order(s)</span>
                  </td>
                  <td style={{ padding: "14px 16px" }}>
                    <strong style={{ color: "#0F4C5C" }}>₹{c.totalSpend.toLocaleString()}</strong>
                  </td>
                  <td style={{ padding: "14px 16px", color: "#4B5563" }}>
                    {c.enquiriesCount}
                  </td>
                  <td style={{ padding: "14px 16px", color: "#6B7280", fontSize: "12.5px" }}>
                    {new Date(c.lastActive).toLocaleDateString()}
                  </td>
                  <td style={{ padding: "14px 16px", textAlign: "right" }}>
                    <div style={{ display: "inline-flex", gap: "6px" }}>
                      <button
                        onClick={() => openCustomer360(c)}
                        style={{ padding: "4px 10px", fontSize: "12px", borderRadius: "4px", border: "1px solid #D1D5DB", background: "#FFFFFF", cursor: "pointer" }}
                      >
                        Client 360 →
                      </button>
                      {userRole === "OWNER" && (
                        <button
                          onClick={() => handlePrivacyDelete(c)}
                          title="Erase personal data under India DPDP Act"
                          style={{ padding: "4px 8px", fontSize: "11px", borderRadius: "4px", border: "1px solid #FCA5A5", background: "#FEF2F2", color: "#DC2626", cursor: "pointer" }}
                        >
                          DPDP Erase
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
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
          MODAL: CUSTOMER 360 DRAWER
          ======================================================================= */}
      {selectedCustomer && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 1000, display: "flex", justifyContent: "flex-end" }}>
          <div style={{ background: "#FFFFFF", width: "100%", maxWidth: "740px", height: "100%", display: "flex", flexDirection: "column", boxShadow: "-4px 0 24px rgba(0,0,0,0.15)" }}>
            {/* Header */}
            <div style={{ padding: "18px 24px", borderBottom: "1px solid #E5E7EB", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <span style={{ fontSize: "11px", letterSpacing: "0.15em", textTransform: "uppercase", color: "#D48B38", fontWeight: "600" }}>Client Profile 360</span>
                <h2 style={{ fontSize: "20px", fontWeight: "500", color: "#0F4C5C", margin: "2px 0 0" }}>
                  {selectedCustomer.name}
                </h2>
              </div>
              <button onClick={() => setSelectedCustomer(null)} style={{ background: "none", border: "none", fontSize: "20px", cursor: "pointer", color: "#6B7280" }}>✕</button>
            </div>

            {/* Body */}
            <div style={{ flex: 1, overflowY: "auto", padding: "24px", display: "flex", flexDirection: "column", gap: "20px" }}>
              {/* Overview Cards */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px" }}>
                <div style={{ background: "#F9FAFB", padding: "12px", borderRadius: "6px", border: "1px solid #E5E7EB" }}>
                  <span style={{ fontSize: "11px", color: "#6B7280" }}>Total Spend</span>
                  <div style={{ fontSize: "18px", fontWeight: "700", color: "#0F4C5C" }}>₹{selectedCustomer.totalSpend.toLocaleString()}</div>
                </div>
                <div style={{ background: "#F9FAFB", padding: "12px", borderRadius: "6px", border: "1px solid #E5E7EB" }}>
                  <span style={{ fontSize: "11px", color: "#6B7280" }}>Orders</span>
                  <div style={{ fontSize: "18px", fontWeight: "700", color: "#1F2937" }}>{selectedCustomer.ordersCount}</div>
                </div>
                <div style={{ background: "#F9FAFB", padding: "12px", borderRadius: "6px", border: "1px solid #E5E7EB" }}>
                  <span style={{ fontSize: "11px", color: "#6B7280" }}>Enquiries</span>
                  <div style={{ fontSize: "18px", fontWeight: "700", color: "#1F2937" }}>{selectedCustomer.enquiriesCount}</div>
                </div>
              </div>

              {/* Contact Info */}
              <div style={{ background: "#FFFFFF", padding: "16px", borderRadius: "8px", border: "1px solid #E5E7EB" }}>
                <span style={{ fontSize: "11px", fontWeight: "700", color: "#6B7280", textTransform: "uppercase" }}>Contact & Address Details</span>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", marginTop: "8px", fontSize: "13px" }}>
                  <div>Email: <strong>{selectedCustomer.email}</strong></div>
                  <div>Phone: <strong>{selectedCustomer.phone || "Not provided"}</strong></div>
                  <div>City: <strong>{selectedCustomer.city || "Mumbai"}</strong></div>
                  <div>State: <strong>{selectedCustomer.state || "Maharashtra"}</strong></div>
                </div>
              </div>

              {/* Order History */}
              <div>
                <span style={{ fontSize: "12px", fontWeight: "700", color: "#6B7280", textTransform: "uppercase" }}>Purchase History</span>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "8px" }}>
                  {selectedCustomer.orders && selectedCustomer.orders.length > 0 ? (
                    selectedCustomer.orders.map((o) => (
                      <div key={o.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 14px", background: "#F9FAFB", borderRadius: "6px", border: "1px solid #E5E7EB", fontSize: "13px" }}>
                        <div>
                          <strong>#{o.orderNumber}</strong> · <span style={{ color: "#6B7280" }}>{new Date(o.createdAt).toLocaleDateString()}</span>
                          <div style={{ fontSize: "11.5px", color: "#4B5563", marginTop: "2px" }}>
                            {o.items?.map((it: any) => `${it.productName} (x${it.quantity})`).join(", ")}
                          </div>
                        </div>
                        <div style={{ textAlign: "right" }}>
                          <strong style={{ color: "#0F4C5C" }}>₹{o.total.toLocaleString()}</strong>
                          <div style={{ fontSize: "11px", color: "#0369A1" }}>{o.status}</div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div style={{ fontSize: "12.5px", color: "#9CA3AF" }}>No orders placed yet.</div>
                  )}
                </div>
              </div>

              {/* Enquiry History */}
              <div>
                <span style={{ fontSize: "12px", fontWeight: "700", color: "#6B7280", textTransform: "uppercase" }}>Concierge Enquiries</span>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "8px" }}>
                  {selectedCustomer.enquiries && selectedCustomer.enquiries.length > 0 ? (
                    selectedCustomer.enquiries.map((e) => (
                      <div key={e.id} style={{ padding: "10px 14px", background: "#F9FAFB", borderRadius: "6px", border: "1px solid #E5E7EB", fontSize: "13px" }}>
                        <div style={{ display: "flex", justifyContent: "space-between" }}>
                          <strong>#{e.enquiryNumber} ({e.type})</strong>
                          <span style={{ fontSize: "11px", color: "#6B7280" }}>{new Date(e.createdAt).toLocaleDateString()}</span>
                        </div>
                        <div style={{ fontSize: "12px", color: "#4B5563", marginTop: "2px" }}>
                          {e.subject || e.message || "Sample / consultation discussion"}
                        </div>
                      </div>
                    ))
                  ) : (
                    <div style={{ fontSize: "12.5px", color: "#9CA3AF" }}>No recorded enquiries.</div>
                  )}
                </div>
              </div>

              {/* Internal Notes */}
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>
                  Internal Client Notes (Design Preferences & VIP status)
                </label>
                <textarea
                  rows={3}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  placeholder="e.g. Prefers botanical textured paper. Client is designing a 4BHK apartment in South Mumbai."
                  style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px", boxSizing: "border-box" }}
                />
                <button
                  type="button"
                  onClick={handleSaveNotes}
                  disabled={savingNotes}
                  style={{ marginTop: "6px", padding: "6px 14px", background: "#0F4C5C", color: "#fff", border: "none", borderRadius: "4px", fontSize: "12px", cursor: "pointer" }}
                >
                  Save Client Notes
                </button>
              </div>

              {/* DPDP Act Privacy Notice & Action */}
              {userRole === "OWNER" && (
                <div style={{ marginTop: "14px", padding: "16px", background: "#FEF2F2", border: "1px solid #FECACA", borderRadius: "8px" }}>
                  <div style={{ fontSize: "12px", fontWeight: "700", color: "#991B1B", textTransform: "uppercase" }}>
                    DPDP Act Compliance: Right to Erasure
                  </div>
                  <p style={{ fontSize: "12px", color: "#7F1D1D", margin: "4px 0 10px", lineHeight: "1.5" }}>
                    Under India's Digital Personal Data Protection Act, a customer can request the erasure of their personal identity data.
                  </p>
                  <button
                    onClick={() => handlePrivacyDelete(selectedCustomer)}
                    style={{ padding: "6px 14px", background: "#DC2626", color: "#fff", border: "none", borderRadius: "4px", fontSize: "12px", cursor: "pointer", fontWeight: "500" }}
                  >
                    Process Data Erasure for this Customer
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
