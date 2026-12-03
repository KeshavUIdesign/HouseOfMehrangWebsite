import React, { useState, useEffect } from "react"
import { A } from "../site-data"

export interface StockItem {
  id: string
  name: string
  slug: string
  sku?: string | null
  collection: string
  type: string
  image: string
  samplePrice: number
  rollPrice?: number | null
  stockQuantity: number
  lowStockThreshold: number
  allowBackorder: boolean
  inStock: boolean
  stockStatus: "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK"
  lastAdjustment?: any
}

export interface StockLogItem {
  id: string
  productId: string
  product?: { id: string; name: string; sku: string; image: string; stockQuantity: number }
  user?: { id: string; name: string; email: string; role: string }
  oldQuantity: number
  newQuantity: number
  changeAmount: number
  reason: string
  notes?: string | null
  createdAt: string
}

interface StockTabProps {
  token: string
  userRole: string
  showToast: (msg: string, type?: "success" | "error") => void
  confirmAction: (dialog: { title: string; message: string; onConfirm: () => void }) => void
}

const REASON_LABELS: Record<string, string> = {
  received_stock: "Received New Stock",
  damaged: "Damaged / Defective Stock Written Off",
  correction: "Inventory Count Correction",
  return: "Customer Return Restocked",
  order_placed: "Customer Order Deduction",
  order_cancelled: "Cancelled Order Restocked",
  manual: "Manual Adjustment",
}

export default function StockTab({ token, userRole, showToast }: StockTabProps) {
  // Navigation: "inventory" or "history"
  const [viewMode, setViewMode] = useState<"inventory" | "history">("inventory")

  // Inventory State
  const [items, setItems] = useState<StockItem[]>([])
  const [loading, setLoading] = useState(false)
  const [statusFilter, setStatusFilter] = useState<"ALL" | "LOW_STOCK" | "OUT_OF_STOCK" | "IN_STOCK">("ALL")
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [metrics, setMetrics] = useState({
    totalProducts: 0,
    totalInventoryUnits: 0,
    inStockCount: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
  })

  // Quick Adjust Modal State
  const [adjustModalOpen, setAdjustModalOpen] = useState(false)
  const [selectedProduct, setSelectedProduct] = useState<StockItem | null>(null)
  const [adjustType, setAdjustType] = useState<"ADJUST" | "SET">("ADJUST")
  const [adjustAmount, setAdjustAmount] = useState<number>(10)
  const [adjustReason, setAdjustReason] = useState<string>("received_stock")
  const [adjustNotes, setAdjustNotes] = useState<string>("")
  const [savingAdjust, setSavingAdjust] = useState(false)

  // Stock History Logs State
  const [logs, setLogs] = useState<StockLogItem[]>([])
  const [logsLoading, setLogsLoading] = useState(false)
  const [logsPage, setLogsPage] = useState(1)
  const [logsTotalPages, setLogsTotalPages] = useState(1)
  const [logsReasonFilter, setLogsReasonFilter] = useState("ALL")
  const [logsProductFilter, setLogsProductFilter] = useState<string | null>(null)

  // Fetch Inventory List
  const fetchInventory = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "20",
        status: statusFilter,
        search,
      })
      const res = await fetch(`/api/admin/stock?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || "Failed to load stock data")
      }
      const data = await res.json()
      setItems(data.items || [])
      setTotalPages(data.pagination?.pages || 1)
      if (data.metrics) setMetrics(data.metrics)
    } catch (err: any) {
      showToast(err.message, "error")
    } finally {
      setLoading(false)
    }
  }

  // Fetch Stock Logs
  const fetchLogs = async () => {
    setLogsLoading(true)
    try {
      const params = new URLSearchParams({
        page: String(logsPage),
        limit: "25",
        reason: logsReasonFilter,
      })
      if (logsProductFilter) params.append("productId", logsProductFilter)

      const res = await fetch(`/api/admin/stock/logs?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || "Failed to load stock logs")
      }
      const data = await res.json()
      setLogs(data.logs || [])
      setLogsTotalPages(data.pagination?.pages || 1)
    } catch (err: any) {
      showToast(err.message, "error")
    } finally {
      setLogsLoading(false)
    }
  }

  useEffect(() => {
    if (viewMode === "inventory") {
      fetchInventory()
    } else {
      fetchLogs()
    }
  }, [viewMode, page, statusFilter, logsPage, logsReasonFilter, logsProductFilter])

  // Open Quick Adjust
  const openAdjust = (item: StockItem, defaultAmount = 10, defaultType: "ADJUST" | "SET" = "ADJUST") => {
    setSelectedProduct(item)
    setAdjustType(defaultType)
    setAdjustAmount(defaultAmount)
    setAdjustReason(defaultAmount < 0 ? "damaged" : "received_stock")
    setAdjustNotes("")
    setAdjustModalOpen(true)
  }

  // Save Stock Adjustment
  const handleSaveAdjustment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedProduct) return
    setSavingAdjust(true)

    try {
      const res = await fetch(`/api/admin/stock/${selectedProduct.id}/adjust`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          type: adjustType,
          amount: Number(adjustAmount),
          reason: adjustReason,
          notes: adjustNotes,
        }),
      })

      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || "Failed to adjust stock")
      }

      showToast(`Stock updated for "${selectedProduct.name}".`)
      setAdjustModalOpen(false)
      fetchInventory()
    } catch (err: any) {
      showToast(err.message, "error")
    } finally {
      setSavingAdjust(false)
    }
  }

  // Export Stock CSV
  const handleExportStockCsv = () => {
    window.open("/api/admin/stock/export-csv", "_blank")
  }

  // Calculate resulting stock preview in adjust modal
  const previewNewStock = () => {
    if (!selectedProduct) return 0
    if (adjustType === "ADJUST") {
      return Math.max(0, selectedProduct.stockQuantity + Number(adjustAmount || 0))
    }
    return Math.max(0, Number(adjustAmount || 0))
  }

  return (
    <div>
      {/* Header & Sub-Nav */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "22px", flexWrap: "wrap", gap: "14px" }}>
        <div>
          <span style={{ fontSize: "12px", letterSpacing: "0.15em", textTransform: "uppercase", color: "#D48B38", fontWeight: "600" }}>
            Warehouse & Inventory
          </span>
          <h1 style={{ fontSize: "24px", fontWeight: "300", color: "#0F4C5C", margin: "4px 0 0" }}>
            Stock Levels & Audit History
          </h1>
          <p style={{ color: "#6B7280", fontSize: "13px", margin: "4px 0 0" }}>
            Real-time physical stock counts, low-stock threshold triggers, and mandatory reason logging for every roll adjustment.
          </p>
        </div>

        <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
          <div style={{ background: "#E5E7EB", borderRadius: "6px", padding: "3px", display: "inline-flex" }}>
            <button
              onClick={() => { setViewMode("inventory"); setLogsProductFilter(null) }}
              style={{
                padding: "6px 14px",
                borderRadius: "4px",
                border: "none",
                background: viewMode === "inventory" ? "#0F4C5C" : "transparent",
                color: viewMode === "inventory" ? "#FFFFFF" : "#4B5563",
                fontSize: "13px",
                fontWeight: "500",
                cursor: "pointer",
              }}
            >
              Inventory Levels
            </button>
            <button
              onClick={() => setViewMode("history")}
              style={{
                padding: "6px 14px",
                borderRadius: "4px",
                border: "none",
                background: viewMode === "history" ? "#0F4C5C" : "transparent",
                color: viewMode === "history" ? "#FFFFFF" : "#4B5563",
                fontSize: "13px",
                fontWeight: "500",
                cursor: "pointer",
              }}
            >
              Stock Audit Logs
            </button>
          </div>

          <button
            onClick={handleExportStockCsv}
            style={{ padding: "8px 14px", background: "#FFFFFF", border: "1px solid #D1D5DB", borderRadius: "6px", fontSize: "13px", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "6px" }}
          >
            📥 Export Stock CSV
          </button>
        </div>
      </div>

      {/* Overview Metric Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "14px", marginBottom: "22px" }}>
        <div style={{ background: "#FFFFFF", padding: "18px", borderRadius: "8px", border: "1px solid #E5E7EB" }}>
          <span style={{ fontSize: "12px", color: "#6B7280", fontWeight: "500" }}>Total Tracked Artworks</span>
          <div style={{ fontSize: "24px", fontWeight: "600", color: "#0F4C5C", marginTop: "4px" }}>{metrics.totalProducts}</div>
          <small style={{ color: "#6B7280", fontSize: "11px" }}>Across all collections</small>
        </div>

        <div style={{ background: "#FFFFFF", padding: "18px", borderRadius: "8px", border: "1px solid #E5E7EB" }}>
          <span style={{ fontSize: "12px", color: "#6B7280", fontWeight: "500" }}>Total Warehouse Rolls</span>
          <div style={{ fontSize: "24px", fontWeight: "600", color: "#1F2937", marginTop: "4px" }}>{metrics.totalInventoryUnits}</div>
          <small style={{ color: "#10B981", fontSize: "11px" }}>{metrics.inStockCount} items healthy</small>
        </div>

        <div style={{ background: "#FFFFFF", padding: "18px", borderRadius: "8px", border: "1px solid #E5E7EB" }}>
          <span style={{ fontSize: "12px", color: "#D97706", fontWeight: "600" }}>Low Stock Alert</span>
          <div style={{ fontSize: "24px", fontWeight: "600", color: "#D97706", marginTop: "4px" }}>{metrics.lowStockCount}</div>
          <small style={{ color: "#D97706", fontSize: "11px" }}>≤ threshold rolls remaining</small>
        </div>

        <div style={{ background: "#FFFFFF", padding: "18px", borderRadius: "8px", border: "1px solid #E5E7EB" }}>
          <span style={{ fontSize: "12px", color: "#DC2626", fontWeight: "600" }}>Out of Stock</span>
          <div style={{ fontSize: "24px", fontWeight: "600", color: "#DC2626", marginTop: "4px" }}>{metrics.outOfStockCount}</div>
          <small style={{ color: "#DC2626", fontSize: "11px" }}>Hidden on live website (0 rolls)</small>
        </div>
      </div>

      {/* =======================================================================
          VIEW 1: INVENTORY LEVELS TABLE
          ======================================================================= */}
      {viewMode === "inventory" && (
        <div>
          {/* Status Tabs & Search Toolbar */}
          <div style={{ background: "#FFFFFF", padding: "14px 18px", borderRadius: "8px", border: "1px solid #E5E7EB", marginBottom: "18px", display: "flex", gap: "14px", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", gap: "8px" }}>
              {[
                { id: "ALL", label: `All Artworks (${metrics.totalProducts})` },
                { id: "LOW_STOCK", label: `Low Stock (${metrics.lowStockCount})` },
                { id: "OUT_OF_STOCK", label: `Out of Stock (${metrics.outOfStockCount})` },
                { id: "IN_STOCK", label: `In Stock (${metrics.inStockCount})` },
              ].map((t) => (
                <button
                  key={t.id}
                  onClick={() => { setStatusFilter(t.id as any); setPage(1) }}
                  style={{
                    padding: "6px 12px",
                    borderRadius: "4px",
                    border: "1px solid",
                    borderColor: statusFilter === t.id ? "#0F4C5C" : "#D1D5DB",
                    background: statusFilter === t.id ? "#0F4C5C" : "#FFFFFF",
                    color: statusFilter === t.id ? "#FFFFFF" : "#4B5563",
                    fontSize: "12.5px",
                    fontWeight: statusFilter === t.id ? "600" : "400",
                    cursor: "pointer",
                  }}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => { e.preventDefault(); setPage(1); fetchInventory() }}
              style={{ display: "flex", gap: "8px" }}
            >
              <input
                type="text"
                placeholder="Search by title or SKU..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{ padding: "7px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px", minWidth: "200px" }}
              />
              <button type="submit" style={{ padding: "7px 14px", background: "#F3F4F6", border: "1px solid #D1D5DB", borderRadius: "6px", cursor: "pointer", fontSize: "13px" }}>
                Search
              </button>
            </form>
          </div>

          {/* Table */}
          <div style={{ background: "#FFFFFF", borderRadius: "8px", border: "1px solid #E5E7EB", overflow: "hidden" }}>
            {loading ? (
              <div style={{ textAlign: "center", padding: "40px 0", color: "#6B7280" }}>Loading inventory rolls...</div>
            ) : items.length === 0 ? (
              <div style={{ textAlign: "center", padding: "40px 0", color: "#6B7280" }}>No products found matching inventory filter.</div>
            ) : (
              <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "13.5px" }}>
                <thead>
                  <tr style={{ background: "#F9FAFB", borderBottom: "1px solid #E5E7EB", color: "#4B5563" }}>
                    <th style={{ padding: "12px 16px" }}>Artwork & SKU</th>
                    <th style={{ padding: "12px 16px" }}>Collection</th>
                    <th style={{ padding: "12px 16px" }}>Stock Status</th>
                    <th style={{ padding: "12px 16px" }}>Current Balance</th>
                    <th style={{ padding: "12px 16px" }}>Threshold</th>
                    <th style={{ padding: "12px 16px" }}>Last Reason</th>
                    <th style={{ padding: "12px 16px", textAlign: "right" }}>Quick Adjust</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const imgUrl = item.image.startsWith("/") ? item.image : `${A}/${item.image}`

                    let statusPill = { label: "In Stock", bg: "#ECFDF5", color: "#065F46" }
                    if (item.stockStatus === "OUT_OF_STOCK") {
                      statusPill = { label: "Out of Stock", bg: "#FEE2E2", color: "#991B1B" }
                    } else if (item.stockStatus === "LOW_STOCK") {
                      statusPill = { label: "Low Stock", bg: "#FEF3C7", color: "#92400E" }
                    }

                    return (
                      <tr key={item.id} style={{ borderBottom: "1px solid #F3F4F6" }}>
                        <td style={{ padding: "14px 16px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                            <img
                              src={imgUrl}
                              alt=""
                              style={{ width: "40px", height: "40px", borderRadius: "6px", objectFit: "cover" }}
                              onError={(e: any) => { e.target.src = `${A}/88bb3.png` }}
                            />
                            <div>
                              <strong style={{ color: "#1F2937" }}>{item.name}</strong>
                              <div style={{ fontSize: "11.5px", color: "#6B7280" }}>
                                {item.sku ? `SKU: ${item.sku}` : `/${item.slug}`}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td style={{ padding: "14px 16px" }}>
                          <span style={{ padding: "3px 8px", borderRadius: "4px", background: "#F3F4F6", fontSize: "12px", color: "#374151" }}>
                            {item.collection}
                          </span>
                        </td>
                        <td style={{ padding: "14px 16px" }}>
                          <span style={{ padding: "3px 8px", borderRadius: "4px", fontSize: "11.5px", fontWeight: "600", background: statusPill.bg, color: statusPill.color }}>
                            {statusPill.label}
                          </span>
                          {item.allowBackorder && (
                            <div style={{ fontSize: "10.5px", color: "#6B7280", marginTop: "2px" }}>Backorders allowed</div>
                          )}
                        </td>
                        <td style={{ padding: "14px 16px" }}>
                          <div style={{ fontSize: "15px", fontWeight: "700", color: item.stockQuantity <= item.lowStockThreshold ? "#DC2626" : "#1F2937" }}>
                            {item.stockQuantity} <small style={{ fontWeight: "400", color: "#6B7280" }}>rolls</small>
                          </div>
                        </td>
                        <td style={{ padding: "14px 16px", color: "#6B7280" }}>
                          ≤ {item.lowStockThreshold} rolls
                        </td>
                        <td style={{ padding: "14px 16px", fontSize: "12px", color: "#6B7280" }}>
                          {item.lastAdjustment ? (
                            <div>
                              <span>{REASON_LABELS[item.lastAdjustment.reason] || item.lastAdjustment.reason}</span>
                              <br />
                              <small style={{ color: "#9CA3AF" }}>{new Date(item.lastAdjustment.createdAt).toLocaleDateString()}</small>
                            </div>
                          ) : (
                            "—"
                          )}
                        </td>
                        <td style={{ padding: "14px 16px", textAlign: "right" }}>
                          {userRole !== "STAFF" ? (
                            <div style={{ display: "inline-flex", gap: "6px", alignItems: "center" }}>
                              <button
                                onClick={() => openAdjust(item, 5, "ADJUST")}
                                title="Add 5 rolls"
                                style={{ padding: "4px 8px", fontSize: "12px", borderRadius: "4px", border: "1px solid #10B981", background: "#ECFDF5", color: "#065F46", cursor: "pointer", fontWeight: "600" }}
                              >
                                +5
                              </button>
                              <button
                                onClick={() => openAdjust(item, -1, "ADJUST")}
                                title="Deduct 1 roll (damaged / test)"
                                style={{ padding: "4px 8px", fontSize: "12px", borderRadius: "4px", border: "1px solid #FCA5A5", background: "#FEF2F2", color: "#DC2626", cursor: "pointer", fontWeight: "600" }}
                              >
                                -1
                              </button>
                              <button
                                onClick={() => openAdjust(item, item.stockQuantity, "SET")}
                                style={{ padding: "4px 10px", fontSize: "12px", borderRadius: "4px", border: "1px solid #D1D5DB", background: "#FFFFFF", cursor: "pointer" }}
                              >
                                Exact Adjust
                              </button>
                              <button
                                onClick={() => {
                                  setLogsProductFilter(item.id)
                                  setViewMode("history")
                                }}
                                title="View product stock history"
                                style={{ padding: "4px 8px", fontSize: "12px", borderRadius: "4px", border: "1px solid #D1D5DB", background: "#F3F4F6", cursor: "pointer" }}
                              >
                                History
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => {
                                setLogsProductFilter(item.id)
                                setViewMode("history")
                              }}
                              style={{ padding: "4px 8px", fontSize: "12px", borderRadius: "4px", border: "1px solid #D1D5DB", background: "#F3F4F6", cursor: "pointer" }}
                            >
                              View History
                            </button>
                          )}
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
        </div>
      )}

      {/* =======================================================================
          VIEW 2: STOCK AUDIT LOGS
          ======================================================================= */}
      {viewMode === "history" && (
        <div>
          {/* Filters Bar */}
          <div style={{ background: "#FFFFFF", padding: "14px 18px", borderRadius: "8px", border: "1px solid #E5E7EB", marginBottom: "18px", display: "flex", gap: "14px", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
              <select
                value={logsReasonFilter}
                onChange={(e) => { setLogsReasonFilter(e.target.value); setLogsPage(1) }}
                style={{ padding: "7px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
              >
                <option value="ALL">All Adjustment Reasons</option>
                {Object.entries(REASON_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>

              {logsProductFilter && (
                <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", background: "#E0F2FE", color: "#0369A1", padding: "4px 10px", borderRadius: "4px", fontSize: "12px" }}>
                  <span>Filtered to 1 Product</span>
                  <button onClick={() => setLogsProductFilter(null)} style={{ background: "none", border: "none", color: "#0369A1", cursor: "pointer", fontWeight: "bold" }}>✕</button>
                </div>
              )}
            </div>

            <button
              onClick={() => { setLogsPage(1); fetchLogs() }}
              style={{ padding: "7px 14px", background: "#F3F4F6", border: "1px solid #D1D5DB", borderRadius: "6px", cursor: "pointer", fontSize: "13px" }}
            >
              Refresh Audit Log
            </button>
          </div>

          {/* Logs Table */}
          <div style={{ background: "#FFFFFF", borderRadius: "8px", border: "1px solid #E5E7EB", overflow: "hidden" }}>
            {logsLoading ? (
              <div style={{ textAlign: "center", padding: "40px 0", color: "#6B7280" }}>Loading stock audit trail...</div>
            ) : logs.length === 0 ? (
              <div style={{ textAlign: "center", padding: "40px 0", color: "#6B7280" }}>No stock adjustment records found.</div>
            ) : (
              <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "13px" }}>
                <thead>
                  <tr style={{ background: "#F9FAFB", borderBottom: "1px solid #E5E7EB", color: "#4B5563" }}>
                    <th style={{ padding: "12px 16px" }}>Timestamp</th>
                    <th style={{ padding: "12px 16px" }}>Artwork Target</th>
                    <th style={{ padding: "12px 16px" }}>Adjustment Reason</th>
                    <th style={{ padding: "12px 16px" }}>Balance Delta</th>
                    <th style={{ padding: "12px 16px" }}>Operator</th>
                    <th style={{ padding: "12px 16px" }}>Notes / Invoice Ref</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map((l) => (
                    <tr key={l.id} style={{ borderBottom: "1px solid #F3F4F6" }}>
                      <td style={{ padding: "12px 16px", color: "#4B5563", whiteSpace: "nowrap" }}>
                        {new Date(l.createdAt).toLocaleString()}
                      </td>
                      <td style={{ padding: "12px 16px" }}>
                        <strong>{l.product?.name || "Product"}</strong>
                        <br />
                        <small style={{ color: "#6B7280" }}>{l.product?.sku || "SKU"}</small>
                      </td>
                      <td style={{ padding: "12px 16px" }}>
                        <span style={{ padding: "3px 8px", borderRadius: "4px", background: "#F3F4F6", fontSize: "11.5px", fontWeight: "600", color: "#374151" }}>
                          {REASON_LABELS[l.reason] || l.reason}
                        </span>
                      </td>
                      <td style={{ padding: "12px 16px" }}>
                        <span style={{
                          fontWeight: "700",
                          color: l.changeAmount > 0 ? "#10B981" : l.changeAmount < 0 ? "#DC2626" : "#6B7280",
                        }}>
                          {l.changeAmount > 0 ? `+${l.changeAmount}` : l.changeAmount} rolls
                        </span>
                        <div style={{ fontSize: "11px", color: "#9CA3AF" }}>
                          ({l.oldQuantity} → {l.newQuantity})
                        </div>
                      </td>
                      <td style={{ padding: "12px 16px" }}>
                        <strong>{l.user?.name || "System"}</strong>
                        <br />
                        <small style={{ color: "#6B7280" }}>{l.user?.role || "AUTOMATION"}</small>
                      </td>
                      <td style={{ padding: "12px 16px", color: "#6B7280", maxWidth: "260px" }}>
                        {l.notes || "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {/* Pagination */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 18px", borderTop: "1px solid #E5E7EB", background: "#F9FAFB" }}>
              <span style={{ fontSize: "12px", color: "#6B7280" }}>Page {logsPage} of {logsTotalPages}</span>
              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  disabled={logsPage <= 1}
                  onClick={() => setLogsPage((p) => Math.max(1, p - 1))}
                  style={{ padding: "5px 12px", borderRadius: "4px", border: "1px solid #D1D5DB", background: "#fff", cursor: logsPage <= 1 ? "not-allowed" : "pointer" }}
                >
                  Previous
                </button>
                <button
                  disabled={logsPage >= logsTotalPages}
                  onClick={() => setLogsPage((p) => p + 1)}
                  style={{ padding: "5px 12px", borderRadius: "4px", border: "1px solid #D1D5DB", background: "#fff", cursor: logsPage >= logsTotalPages ? "not-allowed" : "pointer" }}
                >
                  Next
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =======================================================================
          MODAL: QUICK ADJUST INVENTORY
          ======================================================================= */}
      {adjustModalOpen && selectedProduct && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
          <div style={{ background: "#FFFFFF", borderRadius: "10px", padding: "24px", maxWidth: "500px", width: "100%", boxShadow: "0 20px 25px -5px rgba(0,0,0,0.15)" }}>
            <h3 style={{ margin: "0 0 4px", fontSize: "18px", color: "#0F4C5C" }}>
              Adjust Inventory: {selectedProduct.name}
            </h3>
            <p style={{ margin: "0 0 16px", fontSize: "13px", color: "#6B7280" }}>
              Current Physical Balance: <strong>{selectedProduct.stockQuantity} rolls</strong>. Every change requires an audit reason.
            </p>

            <form onSubmit={handleSaveAdjustment} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              {/* Type toggle */}
              <div style={{ display: "flex", gap: "8px", background: "#F3F4F6", padding: "4px", borderRadius: "6px" }}>
                <button
                  type="button"
                  onClick={() => setAdjustType("ADJUST")}
                  style={{
                    flex: 1,
                    padding: "8px",
                    borderRadius: "4px",
                    border: "none",
                    background: adjustType === "ADJUST" ? "#FFFFFF" : "transparent",
                    color: adjustType === "ADJUST" ? "#0F4C5C" : "#6B7280",
                    fontWeight: "600",
                    fontSize: "13px",
                    cursor: "pointer",
                    boxShadow: adjustType === "ADJUST" ? "0 1px 3px rgba(0,0,0,0.1)" : "none",
                  }}
                >
                  + / - Add or Deduct
                </button>
                <button
                  type="button"
                  onClick={() => { setAdjustType("SET"); setAdjustAmount(selectedProduct.stockQuantity) }}
                  style={{
                    flex: 1,
                    padding: "8px",
                    borderRadius: "4px",
                    border: "none",
                    background: adjustType === "SET" ? "#FFFFFF" : "transparent",
                    color: adjustType === "SET" ? "#0F4C5C" : "#6B7280",
                    fontWeight: "600",
                    fontSize: "13px",
                    cursor: "pointer",
                    boxShadow: adjustType === "SET" ? "0 1px 3px rgba(0,0,0,0.1)" : "none",
                  }}
                >
                  Set Exact Count
                </button>
              </div>

              {/* Amount input */}
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>
                  {adjustType === "ADJUST" ? "Quantity to Add (+) or Deduct (-)" : "New Exact Physical Balance"} *
                </label>
                <input
                  type="number"
                  required
                  value={adjustAmount}
                  onChange={(e) => setAdjustAmount(Number(e.target.value))}
                  placeholder={adjustType === "ADJUST" ? "e.g. 20 or -5" : "e.g. 50"}
                  style={{ width: "100%", padding: "9px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px", boxSizing: "border-box" }}
                />
                <small style={{ color: "#6B7280", fontSize: "11px" }}>
                  Resulting Balance: <strong>{previewNewStock()} rolls</strong>
                </small>
              </div>

              {/* Reason selector (mandatory) */}
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>
                  Mandatory Adjustment Reason *
                </label>
                <select
                  required
                  value={adjustReason}
                  onChange={(e) => setAdjustReason(e.target.value)}
                  style={{ width: "100%", padding: "9px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13.5px", background: "#fff", boxSizing: "border-box" }}
                >
                  <option value="received_stock">Received New Stock (Factory / Workshop Delivery)</option>
                  <option value="damaged">Damaged / Defective Stock Written Off</option>
                  <option value="correction">Inventory Physical Count Correction</option>
                  <option value="return">Customer Return Restocked</option>
                  <option value="manual">Manual Adjustment / Sampling Draw</option>
                </select>
              </div>

              {/* Notes */}
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>
                  Internal Reference / Notes (Optional)
                </label>
                <input
                  value={adjustNotes}
                  onChange={(e) => setAdjustNotes(e.target.value)}
                  placeholder="e.g. Batch #401 arrived from Ahmedabad printer"
                  style={{ width: "100%", padding: "9px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px", boxSizing: "border-box" }}
                />
              </div>

              {/* Action Buttons */}
              <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end", marginTop: "10px" }}>
                <button
                  type="button"
                  onClick={() => setAdjustModalOpen(false)}
                  style={{ padding: "8px 16px", background: "#F3F4F6", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "13px" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAdjust}
                  style={{
                    padding: "8px 20px",
                    background: "#0F4C5C",
                    color: "#FFFFFF",
                    border: "none",
                    borderRadius: "6px",
                    cursor: savingAdjust ? "not-allowed" : "pointer",
                    fontSize: "13px",
                    fontWeight: "500",
                    opacity: savingAdjust ? 0.7 : 1,
                  }}
                >
                  {savingAdjust ? "Updating Supabase..." : "Confirm & Record Log"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
