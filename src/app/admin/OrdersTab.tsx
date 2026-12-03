import React, { useState, useEffect } from "react"
import { A } from "../site-data"

export interface OrderItem {
  id: string
  productId?: string | null
  productName: string
  unitPrice: number
  quantity: number
  isSample: boolean
  product?: {
    id: string
    name: string
    image: string
    stockQuantity: number
  } | null
}

export interface OrderRecord {
  id: string
  orderNumber: string
  customerName: string
  customerEmail: string
  customerPhone: string
  shippingAddress: any
  billingAddress?: any
  subtotal: number
  shippingFee: number
  total: number
  currency: string
  status: "PENDING" | "PAID" | "PACKED" | "SHIPPED" | "DELIVERED" | "CANCELLED" | "REFUNDED"
  courierName?: string | null
  trackingNumber?: string | null
  internalNotes?: string | null
  razorpayOrderId?: string | null
  razorpayPaymentId?: string | null
  items: OrderItem[]
  createdAt: string
  updatedAt: string
}

interface OrdersTabProps {
  token: string
  userRole: string
  showToast: (msg: string, type?: "success" | "error") => void
  confirmAction: (dialog: { title: string; message: string; onConfirm: () => void }) => void
}

const STATUS_CONFIG: Record<string, { label: string; bg: string; color: string; border: string }> = {
  PENDING: { label: "Payment Pending", bg: "#FEF3C7", color: "#92400E", border: "#FCD34D" },
  PAID: { label: "Paid & Confirmed", bg: "#E0F2FE", color: "#0369A1", border: "#BAE6FD" },
  PACKED: { label: "Packed in Studio", bg: "#EDE9FE", color: "#6D28D9", border: "#DDD6FE" },
  SHIPPED: { label: "In Transit (Shipped)", bg: "#DBEAFE", color: "#1D4ED8", border: "#BFDBFE" },
  DELIVERED: { label: "Delivered", bg: "#ECFDF5", color: "#065F46", border: "#A7F3D0" },
  CANCELLED: { label: "Cancelled", bg: "#FEE2E2", color: "#991B1B", border: "#FCA5A5" },
  REFUNDED: { label: "Refunded", bg: "#F3F4F6", color: "#374151", border: "#E5E7EB" },
}

export default function OrdersTab({ token, userRole, showToast, confirmAction }: OrdersTabProps) {
  const [orders, setOrders] = useState<OrderRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [statusFilter, setStatusFilter] = useState<string>("ALL")
  const [search, setSearch] = useState<string>("")
  const [dateFrom, setDateFrom] = useState<string>("")
  const [dateTo, setDateTo] = useState<string>("")
  const [page, setPage] = useState<number>(1)
  const [totalPages, setTotalPages] = useState<number>(1)
  const [counts, setCounts] = useState<Record<string, number>>({})

  // Order Details Drawer
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null)
  const [updatingStatus, setUpdatingStatus] = useState<boolean>(false)
  const [internalNotesDraft, setInternalNotesDraft] = useState<string>("")

  // Shipping Modal
  const [shippingModalOpen, setShippingModalOpen] = useState<boolean>(false)
  const [courierName, setCourierName] = useState<string>("Blue Dart Apex")
  const [trackingNumber, setTrackingNumber] = useState<string>("")

  // GST Invoice Modal
  const [invoiceModalOpen, setInvoiceModalOpen] = useState<boolean>(false)
  const [invoiceData, setInvoiceData] = useState<any>(null)
  const [invoiceLoading, setInvoiceLoading] = useState<boolean>(false)

  // Fetch Orders
  const fetchOrders = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "15",
        status: statusFilter,
        search,
      })
      if (dateFrom) params.append("dateFrom", dateFrom)
      if (dateTo) params.append("dateTo", dateTo)

      const res = await fetch(`/api/admin/orders?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || "Failed to load orders")
      }
      const data = await res.json()
      setOrders(data.orders || [])
      setTotalPages(data.pagination?.pages || 1)
      if (data.counts) setCounts(data.counts)
    } catch (err: any) {
      showToast(err.message, "error")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchOrders()
  }, [page, statusFilter])

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setPage(1)
    fetchOrders()
  }

  // Update Status
  const handleUpdateStatus = async (newStatus: string, courier?: string, tracking?: string) => {
    if (!selectedOrder) return
    setUpdatingStatus(true)
    try {
      const res = await fetch(`/api/admin/orders/${selectedOrder.id}/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status: newStatus,
          courierName: courier,
          trackingNumber: tracking,
        }),
      })

      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || "Failed to update order status")
      }

      const result = await res.json()
      setSelectedOrder(result.order)
      showToast(result.message)
      setShippingModalOpen(false)
      fetchOrders()
    } catch (err: any) {
      showToast(err.message, "error")
    } finally {
      setUpdatingStatus(false)
    }
  }

  // Save Internal Notes
  const handleSaveNotes = async () => {
    if (!selectedOrder) return
    try {
      const res = await fetch(`/api/admin/orders/${selectedOrder.id}/notes`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ internalNotes: internalNotesDraft }),
      })
      if (!res.ok) throw new Error("Failed to save notes")
      showToast("Order notes saved.")
      setSelectedOrder((prev) => (prev ? { ...prev, internalNotes: internalNotesDraft } : null))
      fetchOrders()
    } catch (err: any) {
      showToast(err.message, "error")
    }
  }

  // Fetch and show GST Invoice
  const openInvoice = async (orderId: string) => {
    setInvoiceLoading(true)
    setInvoiceModalOpen(true)
    try {
      const res = await fetch(`/api/admin/orders/${orderId}/invoice`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) throw new Error("Failed to load invoice data")
      const data = await res.json()
      setInvoiceData(data)
    } catch (err: any) {
      showToast(err.message, "error")
      setInvoiceModalOpen(false)
    } finally {
      setInvoiceLoading(false)
    }
  }

  // Export CSV
  const handleExportCsv = () => {
    window.open("/api/admin/orders/export-csv", "_blank")
  }

  return (
    <div>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "22px", flexWrap: "wrap", gap: "14px" }}>
        <div>
          <span style={{ fontSize: "12px", letterSpacing: "0.15em", textTransform: "uppercase", color: "#D48B38", fontWeight: "600" }}>
            Sales & Fulfillment
          </span>
          <h1 style={{ fontSize: "24px", fontWeight: "300", color: "#0F4C5C", margin: "4px 0 0" }}>
            Orders & Shipments
          </h1>
          <p style={{ color: "#6B7280", fontSize: "13px", margin: "4px 0 0" }}>
            Order dispatch workflows, courier tracking numbers, GST tax invoices, and automatic inventory adjustments.
          </p>
        </div>

        <div style={{ display: "flex", gap: "10px" }}>
          <button
            onClick={handleExportCsv}
            style={{ padding: "8px 14px", background: "#FFFFFF", border: "1px solid #D1D5DB", borderRadius: "6px", fontSize: "13px", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "6px" }}
          >
            📥 Export Orders CSV
          </button>
          <button
            onClick={fetchOrders}
            style={{ padding: "8px 14px", background: "#F3F4F6", border: "1px solid #D1D5DB", borderRadius: "6px", fontSize: "13px", cursor: "pointer" }}
          >
            ↻ Refresh
          </button>
        </div>
      </div>

      {/* Status Tab Bar */}
      <div style={{ display: "flex", gap: "8px", borderBottom: "1px solid #E5E7EB", marginBottom: "18px", overflowX: "auto", paddingBottom: "2px" }}>
        {[
          { id: "ALL", label: `All Orders (${counts.ALL || 0})` },
          { id: "PAID", label: `Paid (${counts.PAID || 0})` },
          { id: "PACKED", label: `Packed (${counts.PACKED || 0})` },
          { id: "SHIPPED", label: `Shipped (${counts.SHIPPED || 0})` },
          { id: "DELIVERED", label: `Delivered (${counts.DELIVERED || 0})` },
          { id: "PENDING", label: `Pending (${counts.PENDING || 0})` },
          { id: "CANCELLED", label: `Cancelled (${counts.CANCELLED || 0})` },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => { setStatusFilter(tab.id); setPage(1) }}
            style={{
              background: "none",
              border: "none",
              padding: "8px 14px",
              fontSize: "13px",
              fontWeight: statusFilter === tab.id ? "600" : "400",
              color: statusFilter === tab.id ? "#0F4C5C" : "#6B7280",
              borderBottom: statusFilter === tab.id ? "2px solid #0F4C5C" : "2px solid transparent",
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Search & Filter Toolbar */}
      <div style={{ background: "#FFFFFF", padding: "14px 18px", borderRadius: "8px", border: "1px solid #E5E7EB", marginBottom: "18px", display: "flex", gap: "12px", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
        <form onSubmit={handleSearch} style={{ display: "flex", gap: "10px", flex: 1, minWidth: "280px" }}>
          <input
            type="text"
            placeholder="Search by order #, customer name, phone, or courier tracking..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: 1, padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
          />
          <button type="submit" style={{ padding: "8px 16px", background: "#F3F4F6", border: "1px solid #D1D5DB", borderRadius: "6px", cursor: "pointer", fontSize: "13px" }}>
            Search
          </button>
        </form>

        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <span style={{ fontSize: "12px", color: "#6B7280" }}>From:</span>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => { setDateFrom(e.target.value); setPage(1) }}
            style={{ padding: "6px 8px", borderRadius: "4px", border: "1px solid #D1D5DB", fontSize: "12px" }}
          />
          <span style={{ fontSize: "12px", color: "#6B7280" }}>To:</span>
          <input
            type="date"
            value={dateTo}
            onChange={(e) => { setDateTo(e.target.value); setPage(1) }}
            style={{ padding: "6px 8px", borderRadius: "4px", border: "1px solid #D1D5DB", fontSize: "12px" }}
          />
        </div>
      </div>

      {/* Orders Table */}
      <div style={{ background: "#FFFFFF", borderRadius: "8px", border: "1px solid #E5E7EB", overflow: "hidden" }}>
        {loading ? (
          <div style={{ textAlign: "center", padding: "40px 0", color: "#6B7280" }}>Loading studio orders...</div>
        ) : orders.length === 0 ? (
          <div style={{ textAlign: "center", padding: "48px 0", color: "#6B7280" }}>
            <p style={{ margin: "0 0 8px", fontSize: "14px" }}>No orders matching current filter.</p>
            <small style={{ color: "#9CA3AF" }}>Orders placed on the website or samples requested will appear here automatically.</small>
          </div>
        ) : (
          <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "13.5px" }}>
            <thead>
              <tr style={{ background: "#F9FAFB", borderBottom: "1px solid #E5E7EB", color: "#4B5563" }}>
                <th style={{ padding: "12px 16px" }}>Order Ref</th>
                <th style={{ padding: "12px 16px" }}>Customer</th>
                <th style={{ padding: "12px 16px" }}>Items Ordered</th>
                <th style={{ padding: "12px 16px" }}>Total (INR)</th>
                <th style={{ padding: "12px 16px" }}>Order Status</th>
                <th style={{ padding: "12px 16px" }}>Fulfillment / Tracking</th>
                <th style={{ padding: "12px 16px", textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => {
                const conf = STATUS_CONFIG[o.status] || STATUS_CONFIG.PENDING
                const addr = (o.shippingAddress as any) || {}

                return (
                  <tr key={o.id} style={{ borderBottom: "1px solid #F3F4F6" }}>
                    <td style={{ padding: "14px 16px" }}>
                      <strong style={{ color: "#0F4C5C" }}>#{o.orderNumber}</strong>
                      <div style={{ fontSize: "11px", color: "#9CA3AF", marginTop: "2px" }}>
                        {new Date(o.createdAt).toLocaleDateString()}
                      </div>
                    </td>
                    <td style={{ padding: "14px 16px" }}>
                      <strong style={{ color: "#1F2937" }}>{o.customerName}</strong>
                      <div style={{ fontSize: "11.5px", color: "#6B7280" }}>
                        {o.customerPhone} · {addr.city || "Mumbai"}
                      </div>
                    </td>
                    <td style={{ padding: "14px 16px" }}>
                      <div style={{ maxWidth: "220px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {o.items.map((i) => `${i.productName} (x${i.quantity})`).join(", ")}
                      </div>
                      <small style={{ color: "#6B7280", fontSize: "11px" }}>{o.items.length} item(s)</small>
                    </td>
                    <td style={{ padding: "14px 16px" }}>
                      <strong style={{ fontSize: "14px", color: "#1F2937" }}>₹{o.total.toLocaleString()}</strong>
                      <div style={{ fontSize: "11px", color: "#10B981" }}>Razorpay Online</div>
                    </td>
                    <td style={{ padding: "14px 16px" }}>
                      <span style={{
                        padding: "4px 10px",
                        borderRadius: "20px",
                        fontSize: "11px",
                        fontWeight: "600",
                        background: conf.bg,
                        color: conf.color,
                        border: `1px solid ${conf.border}`,
                        display: "inline-block",
                      }}>
                        {conf.label}
                      </span>
                    </td>
                    <td style={{ padding: "14px 16px" }}>
                      {o.courierName && o.trackingNumber ? (
                        <div>
                          <span style={{ fontSize: "12px", fontWeight: "600", color: "#1F2937" }}>{o.courierName}</span>
                          <div style={{ fontSize: "11px", color: "#0369A1", fontFamily: "monospace" }}>{o.trackingNumber}</div>
                        </div>
                      ) : o.status === "PACKED" ? (
                        <span style={{ fontSize: "12px", color: "#6D28D9", fontStyle: "italic" }}>Ready to dispatch</span>
                      ) : (
                        <span style={{ fontSize: "12px", color: "#9CA3AF" }}>—</span>
                      )}
                    </td>
                    <td style={{ padding: "14px 16px", textAlign: "right" }}>
                      <div style={{ display: "inline-flex", gap: "6px" }}>
                        <button
                          onClick={() => {
                            setSelectedOrder(o)
                            setInternalNotesDraft(o.internalNotes || "")
                          }}
                          style={{ padding: "4px 10px", fontSize: "12px", borderRadius: "4px", border: "1px solid #D1D5DB", background: "#FFFFFF", cursor: "pointer" }}
                        >
                          View Details
                        </button>
                        <button
                          onClick={() => openInvoice(o.id)}
                          title="Print GST Tax Invoice"
                          style={{ padding: "4px 8px", fontSize: "12px", borderRadius: "4px", border: "1px solid #0F4C5C", background: "#F0FDF4", color: "#0F4C5C", cursor: "pointer" }}
                        >
                          Invoice 🖨️
                        </button>
                      </div>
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
          MODAL: ORDER DETAILS DRAWER
          ======================================================================= */}
      {selectedOrder && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 1000, display: "flex", justifyContent: "flex-end" }}>
          <div style={{ background: "#FFFFFF", width: "100%", maxWidth: "760px", height: "100%", display: "flex", flexDirection: "column", boxShadow: "-4px 0 24px rgba(0,0,0,0.15)" }}>
            {/* Header */}
            <div style={{ padding: "18px 24px", borderBottom: "1px solid #E5E7EB", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <span style={{ fontSize: "11px", letterSpacing: "0.15em", textTransform: "uppercase", color: "#D48B38", fontWeight: "600" }}>Order Record</span>
                <h2 style={{ fontSize: "20px", fontWeight: "500", color: "#0F4C5C", margin: "2px 0 0" }}>
                  Order #{selectedOrder.orderNumber}
                </h2>
              </div>
              <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                <button
                  onClick={() => openInvoice(selectedOrder.id)}
                  style={{ padding: "6px 12px", background: "#F0FDF4", border: "1px solid #0F4C5C", color: "#0F4C5C", borderRadius: "6px", fontSize: "12.5px", cursor: "pointer", fontWeight: "500" }}
                >
                  Print GST Invoice 🖨️
                </button>
                <button onClick={() => setSelectedOrder(null)} style={{ background: "none", border: "none", fontSize: "20px", cursor: "pointer", color: "#6B7280" }}>✕</button>
              </div>
            </div>

            {/* Body */}
            <div style={{ flex: 1, overflowY: "auto", padding: "24px", display: "flex", flexDirection: "column", gap: "20px" }}>
              {/* Status Workflow Ribbon */}
              <div style={{ background: "#F9FAFB", padding: "16px", borderRadius: "8px", border: "1px solid #E5E7EB" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
                  <span style={{ fontSize: "12px", fontWeight: "600", color: "#6B7280", textTransform: "uppercase" }}>Workflow Status</span>
                  <span style={{
                    padding: "3px 10px",
                    borderRadius: "20px",
                    fontSize: "11.5px",
                    fontWeight: "600",
                    background: STATUS_CONFIG[selectedOrder.status]?.bg,
                    color: STATUS_CONFIG[selectedOrder.status]?.color,
                  }}>
                    {STATUS_CONFIG[selectedOrder.status]?.label}
                  </span>
                </div>

                {/* Status action buttons */}
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                  {selectedOrder.status === "PENDING" && (
                    <button
                      disabled={updatingStatus}
                      onClick={() => handleUpdateStatus("PAID")}
                      style={{ padding: "7px 14px", background: "#0F4C5C", color: "#fff", border: "none", borderRadius: "6px", fontSize: "12.5px", cursor: "pointer", fontWeight: "500" }}
                    >
                      ✓ Confirm Payment (Mark Paid & Deduct Stock)
                    </button>
                  )}
                  {selectedOrder.status === "PAID" && (
                    <button
                      disabled={updatingStatus}
                      onClick={() => handleUpdateStatus("PACKED")}
                      style={{ padding: "7px 14px", background: "#6D28D9", color: "#fff", border: "none", borderRadius: "6px", fontSize: "12.5px", cursor: "pointer", fontWeight: "500" }}
                    >
                      📦 Mark as Packed
                    </button>
                  )}
                  {selectedOrder.status === "PACKED" && (
                    <button
                      disabled={updatingStatus}
                      onClick={() => setShippingModalOpen(true)}
                      style={{ padding: "7px 14px", background: "#1D4ED8", color: "#fff", border: "none", borderRadius: "6px", fontSize: "12.5px", cursor: "pointer", fontWeight: "500" }}
                    >
                      🚚 Enter Courier & Dispatch (Ship Order)
                    </button>
                  )}
                  {selectedOrder.status === "SHIPPED" && (
                    <button
                      disabled={updatingStatus}
                      onClick={() => handleUpdateStatus("DELIVERED")}
                      style={{ padding: "7px 14px", background: "#065F46", color: "#fff", border: "none", borderRadius: "6px", fontSize: "12.5px", cursor: "pointer", fontWeight: "500" }}
                    >
                      ✓ Mark as Delivered
                    </button>
                  )}
                  {selectedOrder.status !== "CANCELLED" && selectedOrder.status !== "REFUNDED" && (
                    <button
                      disabled={updatingStatus}
                      onClick={() => {
                        confirmAction({
                          title: "Cancel Order and Restore Stock?",
                          message: `Cancelling order #${selectedOrder.orderNumber} will restore all reserved rolls back to warehouse stock.`,
                          onConfirm: () => handleUpdateStatus("CANCELLED"),
                        })
                      }}
                      style={{ padding: "7px 14px", background: "#FEF2F2", color: "#DC2626", border: "1px solid #FCA5A5", borderRadius: "6px", fontSize: "12.5px", cursor: "pointer" }}
                    >
                      Cancel Order
                    </button>
                  )}
                </div>
              </div>

              {/* Courier Tracking Info if shipped */}
              {selectedOrder.courierName && (
                <div style={{ background: "#EFF6FF", border: "1px solid #BFDBFE", padding: "14px", borderRadius: "8px" }}>
                  <div style={{ fontSize: "12px", fontWeight: "600", color: "#1E40AF" }}>DISPATCHED WITH COURIER</div>
                  <div style={{ fontSize: "14px", fontWeight: "700", color: "#1F2937", marginTop: "2px" }}>
                    {selectedOrder.courierName} · Tracking: <span style={{ fontFamily: "monospace" }}>{selectedOrder.trackingNumber || "N/A"}</span>
                  </div>
                </div>
              )}

              {/* Customer & Address Details */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                <div style={{ background: "#FFFFFF", padding: "16px", borderRadius: "8px", border: "1px solid #E5E7EB" }}>
                  <span style={{ fontSize: "11px", fontWeight: "700", color: "#6B7280", textTransform: "uppercase" }}>Customer Contact</span>
                  <div style={{ fontSize: "14px", fontWeight: "600", color: "#1F2937", marginTop: "4px" }}>{selectedOrder.customerName}</div>
                  <div style={{ fontSize: "13px", color: "#4B5563", marginTop: "2px" }}>{selectedOrder.customerEmail}</div>
                  <div style={{ fontSize: "13px", color: "#4B5563" }}>{selectedOrder.customerPhone}</div>
                </div>

                <div style={{ background: "#FFFFFF", padding: "16px", borderRadius: "8px", border: "1px solid #E5E7EB" }}>
                  <span style={{ fontSize: "11px", fontWeight: "700", color: "#6B7280", textTransform: "uppercase" }}>Shipping Destination</span>
                  <div style={{ fontSize: "13px", color: "#374151", marginTop: "4px", lineHeight: "1.5" }}>
                    {(selectedOrder.shippingAddress as any)?.street || (selectedOrder.shippingAddress as any)?.street1}
                    <br />
                    {(selectedOrder.shippingAddress as any)?.city}, {(selectedOrder.shippingAddress as any)?.state} {(selectedOrder.shippingAddress as any)?.pinCode}
                    <br />
                    {(selectedOrder.shippingAddress as any)?.country || "India"}
                  </div>
                </div>
              </div>

              {/* Items Table */}
              <div style={{ background: "#FFFFFF", borderRadius: "8px", border: "1px solid #E5E7EB", overflow: "hidden" }}>
                <div style={{ padding: "12px 16px", background: "#F9FAFB", borderBottom: "1px solid #E5E7EB", fontSize: "12px", fontWeight: "700", color: "#4B5563" }}>
                  ORDER ITEMS ({selectedOrder.items.length})
                </div>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "13px" }}>
                  <tbody>
                    {selectedOrder.items.map((item) => (
                      <tr key={item.id} style={{ borderBottom: "1px solid #F3F4F6" }}>
                        <td style={{ padding: "12px 16px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                            {item.product?.image && (
                              <img src={`${A}/${item.product.image}`} alt="" style={{ width: "36px", height: "36px", borderRadius: "4px", objectFit: "cover" }} />
                            )}
                            <div>
                              <strong>{item.productName}</strong>
                              <br />
                              <small style={{ color: "#6B7280" }}>{item.isSample ? "Standard A4 Sample Swatch" : "Full Wallpaper Roll"}</small>
                            </div>
                          </div>
                        </td>
                        <td style={{ padding: "12px 16px", textAlign: "center" }}>
                          Qty: <strong>{item.quantity}</strong>
                        </td>
                        <td style={{ padding: "12px 16px", textAlign: "right" }}>
                          ₹{item.unitPrice} each
                        </td>
                        <td style={{ padding: "12px 16px", textAlign: "right", fontWeight: "600" }}>
                          ₹{item.unitPrice * item.quantity}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div style={{ padding: "14px 16px", background: "#F9FAFB", borderTop: "1px solid #E5E7EB", display: "flex", flexDirection: "column", gap: "6px", alignItems: "flex-end" }}>
                  <div style={{ fontSize: "12.5px", color: "#6B7280" }}>Subtotal: ₹{selectedOrder.subtotal.toLocaleString()}</div>
                  <div style={{ fontSize: "12.5px", color: "#6B7280" }}>Delivery / Shipping: ₹{selectedOrder.shippingFee}</div>
                  <div style={{ fontSize: "16px", fontWeight: "700", color: "#0F4C5C" }}>Grand Total: ₹{selectedOrder.total.toLocaleString()}</div>
                </div>
              </div>

              {/* Payment Receipt Info */}
              <div style={{ background: "#F9FAFB", padding: "14px 16px", borderRadius: "8px", border: "1px solid #E5E7EB", fontSize: "12.5px", color: "#4B5563" }}>
                <div><strong>Razorpay Payment ID:</strong> <code>{selectedOrder.razorpayPaymentId || "Demo/Mock Verified"}</code></div>
                <div style={{ marginTop: "4px" }}><strong>Razorpay Order ID:</strong> <code>{selectedOrder.razorpayOrderId || "N/A"}</code></div>
              </div>

              {/* Internal Notes */}
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "6px", color: "#374151" }}>
                  Internal Studio Notes & Log
                </label>
                <textarea
                  rows={3}
                  value={internalNotesDraft}
                  onChange={(e) => setInternalNotesDraft(e.target.value)}
                  placeholder="Record customer preferences, dispatch instructions, or architect details..."
                  style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px", boxSizing: "border-box" }}
                />
                <button
                  type="button"
                  onClick={handleSaveNotes}
                  style={{ marginTop: "6px", padding: "6px 14px", background: "#0F4C5C", color: "#fff", border: "none", borderRadius: "4px", fontSize: "12px", cursor: "pointer" }}
                >
                  Save Internal Notes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =======================================================================
          MODAL: ENTER SHIPPING / COURIER DETAILS
          ======================================================================= */}
      {shippingModalOpen && selectedOrder && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 1100, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
          <div style={{ background: "#FFFFFF", borderRadius: "10px", padding: "24px", maxWidth: "460px", width: "100%", boxShadow: "0 20px 25px -5px rgba(0,0,0,0.2)" }}>
            <h3 style={{ margin: "0 0 4px", fontSize: "18px", color: "#0F4C5C" }}>Dispatch Order #{selectedOrder.orderNumber}</h3>
            <p style={{ margin: "0 0 16px", fontSize: "13px", color: "#6B7280" }}>
              Provide the tracking number and courier details. Customer will be notified of dispatch.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Courier Partner *</label>
                <select
                  value={courierName}
                  onChange={(e) => setCourierName(e.target.value)}
                  style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13.5px", background: "#fff", boxSizing: "border-box" }}
                >
                  <option value="Blue Dart Apex">Blue Dart Apex (Air Priority)</option>
                  <option value="Delhivery Surface">Delhivery Surface / Express</option>
                  <option value="DTDC Air">DTDC Express Air</option>
                  <option value="Mumbai Studio Courier">Mumbai Studio Local Van Delivery</option>
                </select>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Tracking / Consignment Number *</label>
                <input
                  required
                  value={trackingNumber}
                  onChange={(e) => setTrackingNumber(e.target.value)}
                  placeholder="e.g. BD882910442IN"
                  style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13.5px", boxSizing: "border-box" }}
                />
              </div>

              <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end", marginTop: "10px" }}>
                <button type="button" onClick={() => setShippingModalOpen(false)} style={{ padding: "8px 16px", background: "#F3F4F6", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "13px" }}>
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => handleUpdateStatus("SHIPPED", courierName, trackingNumber)}
                  style={{ padding: "8px 20px", background: "#1D4ED8", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "13px", fontWeight: "500" }}
                >
                  Confirm Shipment
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =======================================================================
          MODAL: GST TAX INVOICE & PACKING SLIP (PRINTABLE)
          ======================================================================= */}
      {invoiceModalOpen && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 1200, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
          <div style={{ background: "#FFFFFF", borderRadius: "10px", maxWidth: "800px", width: "100%", maxHeight: "92vh", display: "flex", flexDirection: "column", boxShadow: "0 20px 25px -5px rgba(0,0,0,0.2)" }}>
            <div style={{ padding: "14px 20px", borderBottom: "1px solid #E5E7EB", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "14px", fontWeight: "600", color: "#0F4C5C" }}>GST Tax Invoice & Packing Slip</span>
              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  onClick={() => window.print()}
                  style={{ padding: "6px 14px", background: "#0F4C5C", color: "#fff", border: "none", borderRadius: "6px", fontSize: "12.5px", cursor: "pointer", fontWeight: "500" }}
                >
                  Print / Save PDF 🖨️
                </button>
                <button onClick={() => setInvoiceModalOpen(false)} style={{ background: "none", border: "none", fontSize: "18px", cursor: "pointer" }}>✕</button>
              </div>
            </div>

            <div style={{ padding: "32px", overflowY: "auto", fontFamily: "Georgia, serif" }}>
              {invoiceLoading || !invoiceData ? (
                <div style={{ textAlign: "center", padding: "40px" }}>Preparing tax invoice document...</div>
              ) : (
                <div style={{ border: "2px solid #0F4C5C", padding: "28px", borderRadius: "4px" }}>
                  {/* Studio Header */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", borderBottom: "2px solid #0F4C5C", paddingBottom: "16px", marginBottom: "20px" }}>
                    <div>
                      <h1 style={{ margin: 0, fontSize: "24px", color: "#0F4C5C", letterSpacing: "0.05em", fontFamily: "'Hanken Grotesk', sans-serif" }}>
                        HOUSE OF MEHRANG
                      </h1>
                      <div style={{ fontSize: "11px", color: "#D48B38", textTransform: "uppercase", letterSpacing: "0.2em", fontWeight: "600", marginTop: "2px" }}>
                        Luxury Wall Coverings & Studio Design
                      </div>
                      <div style={{ fontSize: "11px", color: "#4B5563", marginTop: "6px", lineHeight: "1.4" }}>
                        {invoiceData.studio.legalEntity}
                        <br />
                        {invoiceData.studio.address}
                        <br />
                        <strong>GSTIN:</strong> {invoiceData.studio.gstin} · <strong>PAN:</strong> {invoiceData.studio.pan}
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: "18px", fontWeight: "700", color: "#0F4C5C" }}>TAX INVOICE</div>
                      <div style={{ fontSize: "12px", marginTop: "4px" }}>Invoice #: <strong>{invoiceData.invoiceNumber}</strong></div>
                      <div style={{ fontSize: "12px" }}>Date: {new Date(invoiceData.invoiceDate).toLocaleDateString()}</div>
                      <div style={{ fontSize: "12px" }}>Place of Supply: {invoiceData.taxBreakdown.type}</div>
                    </div>
                  </div>

                  {/* Customer Info */}
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px", marginBottom: "24px", fontSize: "12px" }}>
                    <div style={{ background: "#F9FAFB", padding: "12px", borderRadius: "4px" }}>
                      <strong>Billed To:</strong>
                      <div>{invoiceData.order.customerName}</div>
                      <div>{invoiceData.order.customerPhone}</div>
                      <div>{invoiceData.order.customerEmail}</div>
                      <div style={{ marginTop: "4px", color: "#6B7280" }}>
                        {(invoiceData.order.shippingAddress as any)?.street || ""}, {(invoiceData.order.shippingAddress as any)?.city || ""} {(invoiceData.order.shippingAddress as any)?.pinCode || ""}
                      </div>
                    </div>
                    <div style={{ background: "#F9FAFB", padding: "12px", borderRadius: "4px" }}>
                      <strong>Shipment / Logistics:</strong>
                      <div>Payment Status: <strong>PAID (Razorpay)</strong></div>
                      <div>Payment ID: {invoiceData.order.razorpayPaymentId || "Verified"}</div>
                      <div>Courier: {invoiceData.order.courierName || "Direct Dispatch"}</div>
                      <div>AWB / Tracking: {invoiceData.order.trackingNumber || "—"}</div>
                    </div>
                  </div>

                  {/* Line Items Table */}
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px", marginBottom: "20px" }}>
                    <thead>
                      <tr style={{ background: "#0F4C5C", color: "#FFFFFF" }}>
                        <th style={{ padding: "8px 10px", textAlign: "left" }}>#</th>
                        <th style={{ padding: "8px 10px", textAlign: "left" }}>Item & Description</th>
                        <th style={{ padding: "8px 10px", textAlign: "center" }}>HSN Code</th>
                        <th style={{ padding: "8px 10px", textAlign: "center" }}>Qty</th>
                        <th style={{ padding: "8px 10px", textAlign: "right" }}>Rate (INR)</th>
                        <th style={{ padding: "8px 10px", textAlign: "right" }}>Amount (INR)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoiceData.order.items.map((it: any, i: number) => (
                        <tr key={it.id} style={{ borderBottom: "1px solid #E5E7EB" }}>
                          <td style={{ padding: "8px 10px" }}>{i + 1}</td>
                          <td style={{ padding: "8px 10px" }}><strong>{it.productName}</strong></td>
                          <td style={{ padding: "8px 10px", textAlign: "center", fontFamily: "monospace" }}>{invoiceData.hsnCode}</td>
                          <td style={{ padding: "8px 10px", textAlign: "center" }}>{it.quantity}</td>
                          <td style={{ padding: "8px 10px", textAlign: "right" }}>₹{it.unitPrice}</td>
                          <td style={{ padding: "8px 10px", textAlign: "right" }}>₹{it.unitPrice * it.quantity}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Tax summary */}
                  <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: "24px" }}>
                    <div style={{ width: "260px", fontSize: "12px", lineHeight: "1.6" }}>
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span>Subtotal (incl. tax):</span>
                        <span>₹{invoiceData.order.subtotal.toLocaleString()}</span>
                      </div>
                      {invoiceData.taxBreakdown.type === "INTRASTATE" ? (
                        <>
                          <div style={{ display: "flex", justifyContent: "space-between", color: "#6B7280" }}>
                            <span>CGST (9%):</span>
                            <span>₹{invoiceData.taxBreakdown.cgstAmount}</span>
                          </div>
                          <div style={{ display: "flex", justifyContent: "space-between", color: "#6B7280" }}>
                            <span>SGST (9%):</span>
                            <span>₹{invoiceData.taxBreakdown.sgstAmount}</span>
                          </div>
                        </>
                      ) : (
                        <div style={{ display: "flex", justifyContent: "space-between", color: "#6B7280" }}>
                          <span>IGST (18%):</span>
                          <span>₹{invoiceData.taxBreakdown.igstAmount}</span>
                        </div>
                      )}
                      <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid #0F4C5C", paddingTop: "4px", fontWeight: "700", fontSize: "14px", color: "#0F4C5C", marginTop: "4px" }}>
                        <span>Total Paid:</span>
                        <span>₹{invoiceData.order.total.toLocaleString()}</span>
                      </div>
                    </div>
                  </div>

                  {/* Footer declaration */}
                  <div style={{ borderTop: "1px solid #E5E7EB", paddingTop: "14px", display: "flex", justifyContent: "space-between", fontSize: "10.5px", color: "#6B7280" }}>
                    <div>
                      This is a computer-generated invoice issued by House of Mehrang.
                      <br />
                      Goods once sold can be returned within 14 days in original unopened packaging.
                    </div>
                    <div style={{ textAlign: "right" }}>
                      For Mehrang Luxury Design Studios LLP
                      <br /><br />
                      <strong>Authorized Signatory</strong>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
