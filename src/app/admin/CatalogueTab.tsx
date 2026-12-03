import React, { useState, useEffect, useRef } from "react"
import { A } from "../site-data"

export interface ProductItem {
  id: string
  name: string
  slug: string
  sku?: string | null
  collection: string
  type: string
  shortDescription?: string | null
  description: string
  samplePrice: number
  rollPrice?: number | null
  price: number
  pricePerSqFt?: number | null
  rollSize?: string | null
  patternRepeat?: string | null
  material?: string | null
  finish?: string | null
  careNotes?: string | null
  tags: string[]
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED"
  featured: boolean
  displayOrder: number
  image: string
  images?: any
  stockQuantity: number
  lowStockThreshold: number
  allowBackorder: boolean
  inStock: boolean
  deletedAt?: string | null
  createdAt: string
  updatedAt: string
}

export interface CollectionItem {
  id: string
  name: string
  slug: string
  description?: string | null
  image?: string | null
  displayOrder: number
  isHidden: boolean
  _count?: { products: number }
}

interface CatalogueTabProps {
  token: string
  userRole: string
  showToast: (msg: string, type?: "success" | "error") => void
  confirmAction: (dialog: { title: string; message: string; onConfirm: () => void }) => void
}

export default function CatalogueTab({ token, userRole, showToast, confirmAction }: CatalogueTabProps) {
  // Navigation: "products" or "collections"
  const [subView, setSubView] = useState<"products" | "collections">("products")

  // Products State
  const [products, setProducts] = useState<ProductItem[]>([])
  const [loading, setLoading] = useState(false)
  const [statusTab, setStatusTab] = useState<"ALL" | "PUBLISHED" | "DRAFT" | "ARCHIVED" | "TRASH">("ALL")
  const [collectionFilter, setCollectionFilter] = useState("ALL")
  const [searchQuery, setSearchQuery] = useState("")
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [counts, setCounts] = useState({ all: 0, published: 0, draft: 0, archived: 0, trash: 0 })
  const [selectedIds, setSelectedIds] = useState<string[]>([])

  // Collections State
  const [collections, setCollections] = useState<CollectionItem[]>([])
  const [collectionsLoading, setCollectionsLoading] = useState(false)
  const [collectionModalOpen, setCollectionModalOpen] = useState(false)
  const [editingCollection, setEditingCollection] = useState<CollectionItem | null>(null)
  const [collectionForm, setCollectionForm] = useState({
    name: "",
    slug: "",
    description: "",
    image: "88bb3.png",
    displayOrder: 0,
    isHidden: false,
  })

  // Product Editor Drawer / Modal
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<ProductItem | null>(null)
  const [savingProduct, setSavingProduct] = useState(false)
  const [isDirty, setIsDirty] = useState(false)

  // CSV Import Modal
  const [csvModalOpen, setCsvModalOpen] = useState(false)
  const [csvInput, setCsvInput] = useState("")
  const [csvImporting, setCsvImporting] = useState(false)

  // Media Picker inside Product Editor
  const [mediaPickerOpen, setMediaPickerOpen] = useState(false)
  const [mediaFiles, setMediaFiles] = useState<any[]>([])
  const [mediaTarget, setMediaTarget] = useState<"main" | "gallery">("main")

  // Form State
  const [formData, setFormData] = useState({
    name: "",
    slug: "",
    sku: "",
    collection: "Calm",
    type: "wallpaper",
    shortDescription: "",
    description: "",
    samplePrice: 250,
    rollPrice: 4500,
    pricePerSqFt: 85,
    rollSize: "0.53m x 10m / 57 sq.ft.",
    patternRepeat: "Straight repeat 64cm",
    material: "Non-woven luxury paper",
    finish: "Ultra-matte tactile",
    careNotes: "Gently wipeable with soft damp cloth",
    tags: "" as string,
    status: "PUBLISHED" as "DRAFT" | "PUBLISHED" | "ARCHIVED",
    featured: false,
    displayOrder: 0,
    image: "88bb3.png",
    gallery: [] as { url: string; alt: string }[],
    stockQuantity: 50,
    lowStockThreshold: 10,
    allowBackorder: false,
  })

  // Fetch collections
  const fetchCollections = async () => {
    setCollectionsLoading(true)
    try {
      const res = await fetch("/api/admin/catalogue/collections")
      if (res.ok) {
        const data = await res.json()
        setCollections(data)
      }
    } catch (err: any) {
      showToast(err.message, "error")
    } finally {
      setCollectionsLoading(false)
    }
  }

  // Fetch products
  const fetchProducts = async () => {
    setLoading(true)
    try {
      const isTrash = statusTab === "TRASH"
      const statusParam = !isTrash && statusTab !== "ALL" ? statusTab : "ALL"
      const params = new URLSearchParams({
        page: String(page),
        limit: "15",
        trash: String(isTrash),
        status: statusParam,
        collection: collectionFilter,
        search: searchQuery,
      })

      const res = await fetch(`/api/admin/catalogue/products?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || "Failed to load products")
      }
      const data = await res.json()
      setProducts(data.products || [])
      setTotalPages(data.pagination?.pages || 1)
      if (data.counts) setCounts(data.counts)
    } catch (err: any) {
      showToast(err.message, "error")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchCollections()
  }, [])

  useEffect(() => {
    fetchProducts()
  }, [page, statusTab, collectionFilter])

  // Reset page when filtering
  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault()
    setPage(1)
    fetchProducts()
  }

  // Open Add Product
  const openAddProduct = () => {
    setEditingProduct(null)
    setFormData({
      name: "",
      slug: "",
      sku: `HOM-${Date.now().toString().slice(-6)}`,
      collection: collections[0]?.name || "Calm",
      type: "wallpaper",
      shortDescription: "",
      description: "",
      samplePrice: 250,
      rollPrice: 4500,
      pricePerSqFt: 85,
      rollSize: "0.53m x 10m / 57 sq.ft.",
      patternRepeat: "Straight repeat 64cm",
      material: "Non-woven luxury paper",
      finish: "Ultra-matte tactile",
      careNotes: "Gently wipeable with soft damp cloth",
      tags: "botanical, luxury, wallpaper",
      status: "PUBLISHED",
      featured: false,
      displayOrder: 0,
      image: "88bb3.png",
      gallery: [{ url: "88bb3.png", alt: "Main wallpaper detail" }],
      stockQuantity: 50,
      lowStockThreshold: 10,
      allowBackorder: false,
    })
    setIsDirty(false)
    setEditorOpen(true)
  }

  // Open Edit Product
  const openEditProduct = (p: ProductItem) => {
    setEditingProduct(p)
    let galleryArr = []
    if (Array.isArray(p.images)) {
      galleryArr = p.images.map((img: any) =>
        typeof img === "string" ? { url: img, alt: p.name } : { url: img.url || p.image, alt: img.alt || p.name }
      )
    } else {
      galleryArr = [{ url: p.image, alt: p.name }]
    }

    setFormData({
      name: p.name,
      slug: p.slug,
      sku: p.sku || "",
      collection: p.collection,
      type: p.type,
      shortDescription: p.shortDescription || "",
      description: p.description || "",
      samplePrice: p.samplePrice,
      rollPrice: p.rollPrice || 0,
      pricePerSqFt: p.pricePerSqFt || 0,
      rollSize: p.rollSize || "",
      patternRepeat: p.patternRepeat || "",
      material: p.material || "",
      finish: p.finish || "",
      careNotes: p.careNotes || "",
      tags: p.tags ? p.tags.join(", ") : "",
      status: p.status,
      featured: p.featured,
      displayOrder: p.displayOrder,
      image: p.image,
      gallery: galleryArr,
      stockQuantity: p.stockQuantity,
      lowStockThreshold: p.lowStockThreshold,
      allowBackorder: p.allowBackorder,
    })
    setIsDirty(false)
    setEditorOpen(true)
  }

  // Save Product (Add or Edit)
  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault()
    setSavingProduct(true)

    const payload = {
      name: formData.name,
      slug: formData.slug,
      sku: formData.sku,
      collection: formData.collection,
      type: formData.type,
      shortDescription: formData.shortDescription,
      description: formData.description,
      samplePrice: Number(formData.samplePrice),
      rollPrice: formData.rollPrice ? Number(formData.rollPrice) : null,
      price: Number(formData.samplePrice),
      pricePerSqFt: formData.pricePerSqFt ? Number(formData.pricePerSqFt) : null,
      rollSize: formData.rollSize,
      patternRepeat: formData.patternRepeat,
      material: formData.material,
      finish: formData.finish,
      careNotes: formData.careNotes,
      tags: formData.tags.split(",").map((t) => t.trim()).filter(Boolean),
      status: formData.status,
      featured: formData.featured,
      displayOrder: Number(formData.displayOrder),
      image: formData.image,
      images: formData.gallery,
      stockQuantity: Number(formData.stockQuantity),
      lowStockThreshold: Number(formData.lowStockThreshold),
      allowBackorder: formData.allowBackorder,
    }

    try {
      const url = editingProduct
        ? `/api/admin/catalogue/products/${editingProduct.id}`
        : "/api/admin/catalogue/products"
      const method = editingProduct ? "PATCH" : "POST"

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      })

      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || "Failed to save product")
      }

      showToast(editingProduct ? "Product updated successfully!" : "Product created successfully!")
      setEditorOpen(false)
      setIsDirty(false)
      fetchProducts()
    } catch (err: any) {
      showToast(err.message, "error")
    } finally {
      setSavingProduct(false)
    }
  }

  // Duplicate Product
  const handleDuplicate = async (p: ProductItem) => {
    try {
      const res = await fetch(`/api/admin/catalogue/products/${p.id}/duplicate`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) throw new Error("Failed to duplicate product")
      showToast(`Duplicated "${p.name}". Set to Draft.`)
      fetchProducts()
    } catch (err: any) {
      showToast(err.message, "error")
    }
  }

  // Soft Delete Product
  const handleDelete = (p: ProductItem) => {
    confirmAction({
      title: "Move Product to Trash?",
      message: `"${p.name}" will be hidden from the website. You can restore it from Trash within 30 days.`,
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/admin/catalogue/products/${p.id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
          })
          if (!res.ok) throw new Error("Failed to delete product")
          showToast(`"${p.name}" moved to Trash.`)
          fetchProducts()
        } catch (err: any) {
          showToast(err.message, "error")
        }
      },
    })
  }

  // Restore Product
  const handleRestore = async (p: ProductItem) => {
    try {
      const res = await fetch(`/api/admin/catalogue/products/${p.id}/restore`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      })
      if (!res.ok) throw new Error("Failed to restore product")
      showToast(`Restored "${p.name}" to Catalogue.`)
      fetchProducts()
    } catch (err: any) {
      showToast(err.message, "error")
    }
  }

  // Permanent Delete (Owner only)
  const handlePermanentDelete = (p: ProductItem) => {
    confirmAction({
      title: "Permanently Delete Product?",
      message: `This will irrevocably delete "${p.name}" from Supabase PostgreSQL. This action cannot be undone.`,
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/admin/catalogue/products/${p.id}/permanent`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
          })
          if (!res.ok) throw new Error("Failed to delete permanently")
          showToast(`"${p.name}" permanently deleted.`)
          fetchProducts()
        } catch (err: any) {
          showToast(err.message, "error")
        }
      },
    })
  }

  // Bulk Actions
  const handleBulkAction = (action: string) => {
    if (selectedIds.length === 0) return
    confirmAction({
      title: `Apply ${action.toUpperCase()} to ${selectedIds.length} Products?`,
      message: `Are you sure you want to perform "${action}" on all ${selectedIds.length} selected items?`,
      onConfirm: async () => {
        try {
          const res = await fetch("/api/admin/catalogue/products/bulk", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({ action, ids: selectedIds }),
          })
          if (!res.ok) throw new Error("Bulk action failed")
          showToast(`Successfully updated ${selectedIds.length} products.`)
          setSelectedIds([])
          fetchProducts()
        } catch (err: any) {
          showToast(err.message, "error")
        }
      },
    })
  }

  // CSV Export
  const handleExportCsv = () => {
    window.open("/api/admin/catalogue/products/export-csv", "_blank")
  }

  // CSV Import
  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault()
    setCsvImporting(true)
    try {
      const res = await fetch("/api/admin/catalogue/products/import-csv", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ csvData: csvInput }),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error || "Import failed")
      }
      const data = await res.json()
      showToast(data.message)
      setCsvModalOpen(false)
      setCsvInput("")
      fetchProducts()
    } catch (err: any) {
      showToast(err.message, "error")
    } finally {
      setCsvImporting(false)
    }
  }

  // Collection CRUD handlers
  const handleSaveCollection = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const url = editingCollection
        ? `/api/admin/catalogue/collections/${editingCollection.id}`
        : "/api/admin/catalogue/collections"
      const method = editingCollection ? "PATCH" : "POST"

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(collectionForm),
      })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || "Failed to save collection")
      }
      showToast(editingCollection ? "Collection updated!" : "Collection created!")
      setCollectionModalOpen(false)
      fetchCollections()
    } catch (err: any) {
      showToast(err.message, "error")
    }
  }

  const handleDeleteCollection = (c: CollectionItem) => {
    confirmAction({
      title: `Delete Collection "${c.name}"?`,
      message: `Ensure no active products are assigned to this collection first.`,
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/admin/catalogue/collections/${c.id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
          })
          if (!res.ok) {
            const d = await res.json()
            throw new Error(d.error || "Failed to delete collection")
          }
          showToast(`Collection "${c.name}" deleted.`)
          fetchCollections()
        } catch (err: any) {
          showToast(err.message, "error")
        }
      },
    })
  }

  // Open Media Picker
  const openMediaPicker = async (target: "main" | "gallery") => {
    setMediaTarget(target)
    try {
      const res = await fetch("/api/admin/media?limit=40", {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const data = await res.json()
        setMediaFiles(data.media || [])
      }
    } catch {}
    setMediaPickerOpen(true)
  }

  // Select Media from Picker
  const selectMediaItem = (item: any) => {
    const filename = item.filename
    if (mediaTarget === "main") {
      setFormData((prev) => ({ ...prev, image: filename }))
    } else {
      setFormData((prev) => ({
        ...prev,
        gallery: [...prev.gallery, { url: filename, alt: prev.name || "Product image" }],
      }))
    }
    setIsDirty(true)
    setMediaPickerOpen(false)
  }

  return (
    <div>
      {/* Header & Sub-Navigation */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px", flexWrap: "wrap", gap: "16px" }}>
        <div>
          <span style={{ fontSize: "12px", letterSpacing: "0.15em", textTransform: "uppercase", color: "#D48B38", fontWeight: "600" }}>
            Catalogue Management
          </span>
          <h1 style={{ fontSize: "24px", fontWeight: "300", color: "#0F4C5C", margin: "4px 0 0" }}>
            Products & Collections
          </h1>
          <p style={{ color: "#6B7280", fontSize: "13px", margin: "4px 0 0" }}>
            Manage artwork listings, descriptions, multiple photos, collections, and pricing without touching code.
          </p>
        </div>

        {/* Action Controls */}
        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <div style={{ background: "#E5E7EB", borderRadius: "6px", padding: "3px", display: "inline-flex" }}>
            <button
              onClick={() => setSubView("products")}
              style={{
                padding: "6px 14px",
                borderRadius: "4px",
                border: "none",
                background: subView === "products" ? "#0F4C5C" : "transparent",
                color: subView === "products" ? "#FFFFFF" : "#4B5563",
                fontSize: "13px",
                fontWeight: "500",
                cursor: "pointer",
              }}
            >
              Wallpapers & Products ({counts.all})
            </button>
            <button
              onClick={() => setSubView("collections")}
              style={{
                padding: "6px 14px",
                borderRadius: "4px",
                border: "none",
                background: subView === "collections" ? "#0F4C5C" : "transparent",
                color: subView === "collections" ? "#FFFFFF" : "#4B5563",
                fontSize: "13px",
                fontWeight: "500",
                cursor: "pointer",
              }}
            >
              Collections ({collections.length})
            </button>
          </div>

          {subView === "products" && userRole !== "STAFF" && (
            <>
              <button
                onClick={handleExportCsv}
                style={{ padding: "8px 14px", background: "#FFFFFF", border: "1px solid #D1D5DB", borderRadius: "6px", fontSize: "13px", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "6px" }}
              >
                📥 Export CSV
              </button>
              <button
                onClick={() => setCsvModalOpen(true)}
                style={{ padding: "8px 14px", background: "#FFFFFF", border: "1px solid #D1D5DB", borderRadius: "6px", fontSize: "13px", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "6px" }}
              >
                📤 Import CSV
              </button>
              <button
                onClick={openAddProduct}
                style={{ padding: "8px 18px", background: "#0F4C5C", color: "#FFFFFF", border: "none", borderRadius: "6px", fontSize: "13.5px", fontWeight: "500", cursor: "pointer" }}
              >
                + Add New Product
              </button>
            </>
          )}

          {subView === "collections" && userRole !== "STAFF" && (
            <button
              onClick={() => {
                setEditingCollection(null)
                setCollectionForm({ name: "", slug: "", description: "", image: "88bb3.png", displayOrder: collections.length + 1, isHidden: false })
                setCollectionModalOpen(true)
              }}
              style={{ padding: "8px 18px", background: "#0F4C5C", color: "#FFFFFF", border: "none", borderRadius: "6px", fontSize: "13.5px", fontWeight: "500", cursor: "pointer" }}
            >
              + Create Collection
            </button>
          )}
        </div>
      </div>

      {/* =======================================================================
          VIEW 1: PRODUCTS TABLE & FILTERS
          ======================================================================= */}
      {subView === "products" && (
        <div>
          {/* Status Tab Bar */}
          <div style={{ display: "flex", gap: "8px", borderBottom: "1px solid #E5E7EB", marginBottom: "18px", paddingBottom: "2px" }}>
            {[
              { id: "ALL", label: `All Products (${counts.all})` },
              { id: "PUBLISHED", label: `Published (${counts.published})` },
              { id: "DRAFT", label: `Drafts (${counts.draft})` },
              { id: "ARCHIVED", label: `Archived (${counts.archived})` },
              { id: "TRASH", label: `Trash (${counts.trash})` },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => { setStatusTab(tab.id as any); setPage(1) }}
                style={{
                  background: "none",
                  border: "none",
                  padding: "8px 14px",
                  fontSize: "13px",
                  fontWeight: statusTab === tab.id ? "600" : "400",
                  color: statusTab === tab.id ? "#0F4C5C" : "#6B7280",
                  borderBottom: statusTab === tab.id ? "2px solid #0F4C5C" : "2px solid transparent",
                  cursor: "pointer",
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search & Filter Toolbar */}
          <div style={{ background: "#FFFFFF", padding: "14px 18px", borderRadius: "8px", border: "1px solid #E5E7EB", marginBottom: "18px", display: "flex", gap: "14px", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between" }}>
            <form onSubmit={handleSearch} style={{ display: "flex", gap: "10px", flex: 1, minWidth: "260px" }}>
              <input
                type="text"
                placeholder="Search products by title, SKU, or slug..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ flex: 1, padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13.5px" }}
              />
              <select
                value={collectionFilter}
                onChange={(e) => { setCollectionFilter(e.target.value); setPage(1) }}
                style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13.5px", background: "#fff" }}
              >
                <option value="ALL">All Collections</option>
                {collections.map((c) => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
              <button type="submit" style={{ padding: "8px 16px", background: "#F3F4F6", border: "1px solid #D1D5DB", borderRadius: "6px", cursor: "pointer", fontSize: "13px" }}>
                Filter
              </button>
            </form>

            {/* Bulk Actions when selected */}
            {selectedIds.length > 0 && userRole !== "STAFF" && (
              <div style={{ display: "flex", alignItems: "center", gap: "8px", background: "#FEF3C7", padding: "6px 12px", borderRadius: "6px" }}>
                <span style={{ fontSize: "12px", fontWeight: "600", color: "#92400E" }}>{selectedIds.length} selected:</span>
                <button onClick={() => handleBulkAction("publish")} style={{ padding: "4px 8px", fontSize: "12px", borderRadius: "4px", background: "#fff", border: "1px solid #D1D5DB", cursor: "pointer" }}>
                  Publish
                </button>
                <button onClick={() => handleBulkAction("unpublish")} style={{ padding: "4px 8px", fontSize: "12px", borderRadius: "4px", background: "#fff", border: "1px solid #D1D5DB", cursor: "pointer" }}>
                  Draft
                </button>
                <button onClick={() => handleBulkAction("archive")} style={{ padding: "4px 8px", fontSize: "12px", borderRadius: "4px", background: "#fff", border: "1px solid #D1D5DB", cursor: "pointer" }}>
                  Archive
                </button>
                <button onClick={() => handleBulkAction("delete")} style={{ padding: "4px 8px", fontSize: "12px", borderRadius: "4px", background: "#FEE2E2", color: "#DC2626", border: "1px solid #FCA5A5", cursor: "pointer" }}>
                  Trash
                </button>
                <button onClick={() => setSelectedIds([])} style={{ background: "none", border: "none", color: "#6B7280", fontSize: "11px", cursor: "pointer", textDecoration: "underline" }}>
                  Clear
                </button>
              </div>
            )}
          </div>

          {/* Products Table */}
          <div style={{ background: "#FFFFFF", borderRadius: "8px", border: "1px solid #E5E7EB", overflow: "hidden" }}>
            {loading ? (
              <div style={{ textAlign: "center", padding: "40px 0", color: "#6B7280" }}>Loading catalogue items...</div>
            ) : products.length === 0 ? (
              <div style={{ textAlign: "center", padding: "48px 0" }}>
                <p style={{ color: "#6B7280", fontSize: "14px", margin: "0 0 12px" }}>No products found matching your current filter.</p>
                {statusTab === "TRASH" ? (
                  <p style={{ fontSize: "12px", color: "#9CA3AF" }}>Trash is empty.</p>
                ) : (
                  <button onClick={openAddProduct} style={{ padding: "8px 16px", background: "#0F4C5C", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "13px" }}>
                    + Create First Product
                  </button>
                )}
              </div>
            ) : (
              <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left", fontSize: "13.5px" }}>
                <thead>
                  <tr style={{ background: "#F9FAFB", borderBottom: "1px solid #E5E7EB", color: "#4B5563" }}>
                    <th style={{ padding: "12px 14px", width: "36px" }}>
                      <input
                        type="checkbox"
                        checked={selectedIds.length === products.length && products.length > 0}
                        onChange={(e) => setSelectedIds(e.target.checked ? products.map((p) => p.id) : [])}
                      />
                    </th>
                    <th style={{ padding: "12px 14px" }}>Product Artwork</th>
                    <th style={{ padding: "12px 14px" }}>Collection</th>
                    <th style={{ padding: "12px 14px" }}>Pricing</th>
                    <th style={{ padding: "12px 14px" }}>Stock Units</th>
                    <th style={{ padding: "12px 14px" }}>Status</th>
                    <th style={{ padding: "12px 14px", textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p) => {
                    const isSelected = selectedIds.includes(p.id)
                    const imageSrc = p.image.startsWith("/") ? p.image : `${A}/${p.image}`

                    let stockBadge = { text: "In Stock", bg: "#ECFDF5", color: "#065F46" }
                    if (p.stockQuantity <= 0) {
                      stockBadge = { text: "Out of Stock", bg: "#FEE2E2", color: "#991B1B" }
                    } else if (p.stockQuantity <= p.lowStockThreshold) {
                      stockBadge = { text: `Low (${p.stockQuantity})`, bg: "#FEF3C7", color: "#92400E" }
                    }

                    return (
                      <tr key={p.id} style={{ borderBottom: "1px solid #F3F4F6", background: isSelected ? "#F0FDF4" : "transparent" }}>
                        <td style={{ padding: "14px" }}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={(e) => {
                              setSelectedIds((prev) =>
                                e.target.checked ? [...prev, p.id] : prev.filter((id) => id !== p.id)
                              )
                            }}
                          />
                        </td>
                        <td style={{ padding: "14px" }}>
                          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                            <img
                              src={imageSrc}
                              alt={p.name}
                              style={{ width: "44px", height: "44px", borderRadius: "6px", objectFit: "cover", border: "1px solid #E5E7EB" }}
                              onError={(e: any) => { e.target.src = `${A}/88bb3.png` }}
                            />
                            <div>
                              <div style={{ fontWeight: "600", color: "#1F2937" }}>{p.name}</div>
                              <div style={{ fontSize: "11.5px", color: "#6B7280", marginTop: "2px" }}>
                                <code>/{p.slug}</code> {p.sku ? `· SKU: ${p.sku}` : ""}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td style={{ padding: "14px" }}>
                          <span style={{ padding: "3px 8px", borderRadius: "4px", background: "#F3F4F6", fontSize: "12px", color: "#374151", fontWeight: "500" }}>
                            {p.collection}
                          </span>
                        </td>
                        <td style={{ padding: "14px" }}>
                          <div>₹{p.samplePrice} <small style={{ color: "#6B7280" }}>/ sample</small></div>
                          {p.rollPrice && <div style={{ fontSize: "11.5px", color: "#6B7280" }}>₹{p.rollPrice} / roll</div>}
                        </td>
                        <td style={{ padding: "14px" }}>
                          <span style={{ padding: "3px 8px", borderRadius: "4px", fontSize: "11.5px", fontWeight: "600", background: stockBadge.bg, color: stockBadge.color }}>
                            {p.stockQuantity} rolls · {stockBadge.text}
                          </span>
                        </td>
                        <td style={{ padding: "14px" }}>
                          <span style={{
                            padding: "3px 8px",
                            borderRadius: "4px",
                            fontSize: "11px",
                            fontWeight: "600",
                            background: p.status === "PUBLISHED" ? "#E0F2FE" : p.status === "DRAFT" ? "#FEF3C7" : "#F3F4F6",
                            color: p.status === "PUBLISHED" ? "#0369A1" : p.status === "DRAFT" ? "#92400E" : "#4B5563",
                          }}>
                            {p.status}
                          </span>
                          {p.featured && (
                            <span style={{ marginLeft: "6px", fontSize: "11px", color: "#D48B38", fontWeight: "600" }}>
                              ★ Featured
                            </span>
                          )}
                        </td>
                        <td style={{ padding: "14px", textAlign: "right" }}>
                          <div style={{ display: "inline-flex", gap: "6px" }}>
                            {statusTab === "TRASH" ? (
                              <>
                                <button
                                  onClick={() => handleRestore(p)}
                                  style={{ padding: "4px 8px", fontSize: "12px", borderRadius: "4px", border: "1px solid #10B981", background: "#ECFDF5", color: "#065F46", cursor: "pointer" }}
                                >
                                  Restore
                                </button>
                                {userRole === "OWNER" && (
                                  <button
                                    onClick={() => handlePermanentDelete(p)}
                                    style={{ padding: "4px 8px", fontSize: "12px", borderRadius: "4px", border: "1px solid #FCA5A5", background: "#FEF2F2", color: "#DC2626", cursor: "pointer" }}
                                  >
                                    Delete Permanently
                                  </button>
                                )}
                              </>
                            ) : (
                              <>
                                <button
                                  onClick={() => openEditProduct(p)}
                                  style={{ padding: "4px 10px", fontSize: "12px", borderRadius: "4px", border: "1px solid #D1D5DB", background: "#FFFFFF", cursor: "pointer" }}
                                >
                                  Edit
                                </button>
                                {userRole !== "STAFF" && (
                                  <>
                                    <button
                                      onClick={() => handleDuplicate(p)}
                                      title="Duplicate product"
                                      style={{ padding: "4px 8px", fontSize: "12px", borderRadius: "4px", border: "1px solid #D1D5DB", background: "#FFFFFF", cursor: "pointer" }}
                                    >
                                      Duplicate
                                    </button>
                                    <button
                                      onClick={() => handleDelete(p)}
                                      title="Move to trash"
                                      style={{ padding: "4px 8px", fontSize: "12px", borderRadius: "4px", border: "1px solid #FCA5A5", background: "#FEF2F2", color: "#DC2626", cursor: "pointer" }}
                                    >
                                      Trash
                                    </button>
                                  </>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}

            {/* Pagination Controls */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 18px", borderTop: "1px solid #E5E7EB", background: "#F9FAFB" }}>
              <span style={{ fontSize: "12px", color: "#6B7280" }}>
                Page {page} of {totalPages}
              </span>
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
          VIEW 2: COLLECTIONS MANAGER
          ======================================================================= */}
      {subView === "collections" && (
        <div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: "20px" }}>
            {collections.map((c) => (
              <div key={c.id} style={{ background: "#FFFFFF", borderRadius: "10px", border: "1px solid #E5E7EB", padding: "20px", display: "flex", flexDirection: "column", justifyContent: "space-between" }}>
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "12px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <img
                        src={c.image ? (c.image.startsWith("/") ? c.image : `${A}/${c.image}`) : `${A}/88bb3.png`}
                        alt=""
                        style={{ width: "40px", height: "40px", borderRadius: "6px", objectFit: "cover" }}
                      />
                      <div>
                        <h3 style={{ margin: "0", fontSize: "16px", fontWeight: "600", color: "#1F2937" }}>{c.name}</h3>
                        <code style={{ fontSize: "11px", color: "#6B7280" }}>/{c.slug}</code>
                      </div>
                    </div>
                    {c.isHidden && (
                      <span style={{ fontSize: "11px", background: "#FEE2E2", color: "#991B1B", padding: "2px 6px", borderRadius: "4px" }}>
                        Hidden
                      </span>
                    )}
                  </div>
                  <p style={{ fontSize: "13px", color: "#6B7280", margin: "0 0 16px", lineHeight: "1.5" }}>
                    {c.description || "No description provided for this collection."}
                  </p>
                </div>

                <div style={{ borderTop: "1px solid #F3F4F6", paddingTop: "14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: "12.5px", fontWeight: "600", color: "#0F4C5C" }}>
                    {c._count?.products || 0} Products
                  </span>
                  {userRole !== "STAFF" && (
                    <div style={{ display: "flex", gap: "6px" }}>
                      <button
                        onClick={() => {
                          setEditingCollection(c)
                          setCollectionForm({
                            name: c.name,
                            slug: c.slug,
                            description: c.description || "",
                            image: c.image || "88bb3.png",
                            displayOrder: c.displayOrder,
                            isHidden: c.isHidden,
                          })
                          setCollectionModalOpen(true)
                        }}
                        style={{ padding: "4px 8px", fontSize: "12px", borderRadius: "4px", border: "1px solid #D1D5DB", background: "#fff", cursor: "pointer" }}
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDeleteCollection(c)}
                        style={{ padding: "4px 8px", fontSize: "12px", borderRadius: "4px", border: "1px solid #FCA5A5", background: "#FEF2F2", color: "#DC2626", cursor: "pointer" }}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* =======================================================================
          MODAL: PRODUCT EDITOR DRAWER
          ======================================================================= */}
      {editorOpen && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 1000, display: "flex", justifyContent: "flex-end" }}>
          <div style={{ background: "#FFFFFF", width: "100%", maxWidth: "800px", height: "100%", display: "flex", flexDirection: "column", boxShadow: "-4px 0 24px rgba(0,0,0,0.15)" }}>
            {/* Drawer Header */}
            <div style={{ padding: "20px 24px", borderBottom: "1px solid #E5E7EB", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div>
                <span style={{ fontSize: "11px", letterSpacing: "0.15em", textTransform: "uppercase", color: "#D48B38", fontWeight: "600" }}>
                  {editingProduct ? "Edit Artwork Listing" : "New Artwork Listing"}
                </span>
                <h2 style={{ fontSize: "20px", fontWeight: "500", color: "#0F4C5C", margin: "2px 0 0" }}>
                  {editingProduct ? formData.name || "Edit Product" : "Add Wallpaper Product"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (isDirty) {
                    confirmAction({
                      title: "Discard Unsaved Changes?",
                      message: "You have unsaved changes in this product form. Are you sure you want to close without saving?",
                      onConfirm: () => setEditorOpen(false),
                    })
                  } else {
                    setEditorOpen(false)
                  }
                }}
                style={{ background: "none", border: "none", fontSize: "20px", cursor: "pointer", color: "#6B7280" }}
              >
                ✕
              </button>
            </div>

            {/* Drawer Form Body */}
            <form onSubmit={handleSaveProduct} style={{ flex: 1, overflowY: "auto", padding: "24px", display: "flex", flexDirection: "column", gap: "22px" }}>
              {/* Section 1: Basic Info */}
              <div style={{ background: "#F9FAFB", padding: "18px", borderRadius: "8px", border: "1px solid #E5E7EB" }}>
                <h3 style={{ fontSize: "14px", fontWeight: "600", color: "#1F2937", margin: "0 0 14px" }}>1. Identity & Classification</h3>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Product Name *</label>
                    <input
                      required
                      value={formData.name}
                      onChange={(e) => {
                        setFormData({
                          ...formData,
                          name: e.target.value,
                          slug: editingProduct ? formData.slug : e.target.value.toLowerCase().replace(/\s+/g, "-").replace(/[^\w\-]+/g, ""),
                        })
                        setIsDirty(true)
                      }}
                      placeholder="e.g. Veil of Spring"
                      style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13.5px", boxSizing: "border-box" }}
                    />
                    <small style={{ color: "#6B7280", fontSize: "11px" }}>Customer-facing title shown in shop and search.</small>
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>URL Slug *</label>
                    <input
                      required
                      value={formData.slug}
                      onChange={(e) => { setFormData({ ...formData, slug: e.target.value }); setIsDirty(true) }}
                      placeholder="veil-of-spring"
                      style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13.5px", boxSizing: "border-box" }}
                    />
                    <small style={{ color: "#6B7280", fontSize: "11px" }}>Public website link: /wallpapers/{formData.slug || "slug"}</small>
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Collection *</label>
                    <select
                      value={formData.collection}
                      onChange={(e) => { setFormData({ ...formData, collection: e.target.value }); setIsDirty(true) }}
                      style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13.5px", background: "#fff", boxSizing: "border-box" }}
                    >
                      {collections.map((c) => (
                        <option key={c.id} value={c.name}>{c.name}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Product SKU</label>
                    <input
                      value={formData.sku}
                      onChange={(e) => { setFormData({ ...formData, sku: e.target.value }); setIsDirty(true) }}
                      placeholder="HOM-VOS-001"
                      style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13.5px", boxSizing: "border-box" }}
                    />
                  </div>
                </div>

                <div style={{ marginTop: "14px" }}>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Short Description (1-2 sentences)</label>
                  <textarea
                    rows={2}
                    value={formData.shortDescription}
                    onChange={(e) => { setFormData({ ...formData, shortDescription: e.target.value }); setIsDirty(true) }}
                    placeholder="Nature brings calm through a field of soft botanicals, rendered in powdery blush, sage and warm ivory."
                    style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px", boxSizing: "border-box" }}
                  />
                </div>

                <div style={{ marginTop: "14px" }}>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Full Artistic Story & Description</label>
                  <textarea
                    rows={4}
                    value={formData.description}
                    onChange={(e) => { setFormData({ ...formData, description: e.target.value }); setIsDirty(true) }}
                    placeholder="Provide full styling notes, atmosphere description, and artisan details..."
                    style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px", boxSizing: "border-box" }}
                  />
                </div>
              </div>

              {/* Section 2: Image Gallery */}
              <div style={{ background: "#F9FAFB", padding: "18px", borderRadius: "8px", border: "1px solid #E5E7EB" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
                  <h3 style={{ fontSize: "14px", fontWeight: "600", color: "#1F2937", margin: 0 }}>2. Product Artwork & Imagery</h3>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      type="button"
                      onClick={() => openMediaPicker("main")}
                      style={{ padding: "5px 12px", fontSize: "12px", borderRadius: "4px", background: "#0F4C5C", color: "#fff", border: "none", cursor: "pointer" }}
                    >
                      Choose Main Artwork
                    </button>
                    <button
                      type="button"
                      onClick={() => openMediaPicker("gallery")}
                      style={{ padding: "5px 12px", fontSize: "12px", borderRadius: "4px", background: "#F3F4F6", border: "1px solid #D1D5DB", cursor: "pointer" }}
                    >
                      + Add Gallery Slide
                    </button>
                  </div>
                </div>

                {/* Main image display */}
                <div style={{ display: "flex", alignItems: "center", gap: "16px", marginBottom: "16px", background: "#FFFFFF", padding: "12px", borderRadius: "6px", border: "1px solid #E5E7EB" }}>
                  <img
                    src={formData.image.startsWith("/") ? formData.image : `${A}/${formData.image}`}
                    alt="Main"
                    style={{ width: "64px", height: "64px", borderRadius: "6px", objectFit: "cover" }}
                    onError={(e: any) => { e.target.src = `${A}/88bb3.png` }}
                  />
                  <div>
                    <span style={{ fontSize: "11px", fontWeight: "700", color: "#0F4C5C", textTransform: "uppercase" }}>Primary Carousel Artwork</span>
                    <div style={{ fontSize: "13px", color: "#1F2937", marginTop: "2px" }}>{formData.image}</div>
                    <small style={{ color: "#6B7280" }}>Visible on homepage, search results, and initial room visualizer.</small>
                  </div>
                </div>

                {/* Additional Slides List */}
                <span style={{ fontSize: "12px", fontWeight: "600", color: "#4B5563" }}>Gallery Slides ({formData.gallery.length}):</span>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px", marginTop: "8px" }}>
                  {formData.gallery.map((item, idx) => (
                    <div key={idx} style={{ display: "flex", alignItems: "center", gap: "10px", background: "#FFFFFF", padding: "8px 12px", borderRadius: "6px", border: "1px solid #E5E7EB" }}>
                      <span style={{ fontSize: "12px", fontWeight: "600", color: "#9CA3AF" }}>#{idx + 1}</span>
                      <img
                        src={item.url.startsWith("/") ? item.url : `${A}/${item.url}`}
                        alt=""
                        style={{ width: "36px", height: "36px", borderRadius: "4px", objectFit: "cover" }}
                      />
                      <input
                        type="text"
                        placeholder="Alt text for screen readers..."
                        value={item.alt}
                        onChange={(e) => {
                          const next = [...formData.gallery]
                          next[idx].alt = e.target.value
                          setFormData({ ...formData, gallery: next })
                          setIsDirty(true)
                        }}
                        style={{ flex: 1, padding: "6px 10px", borderRadius: "4px", border: "1px solid #D1D5DB", fontSize: "12px" }}
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (idx > 0) {
                            const next = [...formData.gallery]
                            const tmp = next[idx - 1]
                            next[idx - 1] = next[idx]
                            next[idx] = tmp
                            setFormData({ ...formData, gallery: next })
                          }
                        }}
                        style={{ padding: "4px 8px", fontSize: "11px", cursor: "pointer", border: "1px solid #D1D5DB", borderRadius: "4px", background: "#fff" }}
                      >
                        ▲
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (idx < formData.gallery.length - 1) {
                            const next = [...formData.gallery]
                            const tmp = next[idx + 1]
                            next[idx + 1] = next[idx]
                            next[idx] = tmp
                            setFormData({ ...formData, gallery: next })
                          }
                        }}
                        style={{ padding: "4px 8px", fontSize: "11px", cursor: "pointer", border: "1px solid #D1D5DB", borderRadius: "4px", background: "#fff" }}
                      >
                        ▼
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = formData.gallery.filter((_, i) => i !== idx)
                          setFormData({ ...formData, gallery: next })
                          setIsDirty(true)
                        }}
                        style={{ padding: "4px 8px", fontSize: "11px", color: "#DC2626", cursor: "pointer", border: "1px solid #FCA5A5", borderRadius: "4px", background: "#FEF2F2" }}
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Section 3: Pricing & Inventory */}
              <div style={{ background: "#F9FAFB", padding: "18px", borderRadius: "8px", border: "1px solid #E5E7EB" }}>
                <h3 style={{ fontSize: "14px", fontWeight: "600", color: "#1F2937", margin: "0 0 14px" }}>3. Pricing, Specs & Inventory</h3>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px" }}>
                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Sample Price (₹) *</label>
                    <input
                      type="number"
                      required
                      value={formData.samplePrice}
                      onChange={(e) => { setFormData({ ...formData, samplePrice: Number(e.target.value) }); setIsDirty(true) }}
                      style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13.5px", boxSizing: "border-box" }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Full Roll Price (₹)</label>
                    <input
                      type="number"
                      value={formData.rollPrice}
                      onChange={(e) => { setFormData({ ...formData, rollPrice: Number(e.target.value) }); setIsDirty(true) }}
                      placeholder="e.g. 4500"
                      style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13.5px", boxSizing: "border-box" }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Price Per Sq Ft (₹)</label>
                    <input
                      type="number"
                      value={formData.pricePerSqFt}
                      onChange={(e) => { setFormData({ ...formData, pricePerSqFt: Number(e.target.value) }); setIsDirty(true) }}
                      placeholder="e.g. 85"
                      style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13.5px", boxSizing: "border-box" }}
                    />
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginTop: "12px" }}>
                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Stock Quantity (Rolls) *</label>
                    <input
                      type="number"
                      required
                      value={formData.stockQuantity}
                      onChange={(e) => { setFormData({ ...formData, stockQuantity: Number(e.target.value) }); setIsDirty(true) }}
                      style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13.5px", boxSizing: "border-box" }}
                    />
                    <small style={{ color: "#6B7280", fontSize: "11px" }}>Auto-marked out-of-stock when reaching 0.</small>
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Low Stock Alert Threshold</label>
                    <input
                      type="number"
                      value={formData.lowStockThreshold}
                      onChange={(e) => { setFormData({ ...formData, lowStockThreshold: Number(e.target.value) }); setIsDirty(true) }}
                      style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13.5px", boxSizing: "border-box" }}
                    />
                    <small style={{ color: "#6B7280", fontSize: "11px" }}>Triggers warning pill when inventory is ≤ threshold.</small>
                  </div>
                </div>

                <div style={{ marginTop: "14px", display: "flex", alignItems: "center", gap: "10px" }}>
                  <input
                    type="checkbox"
                    id="allowBackorder"
                    checked={formData.allowBackorder}
                    onChange={(e) => { setFormData({ ...formData, allowBackorder: e.target.checked }); setIsDirty(true) }}
                  />
                  <label htmlFor="allowBackorder" style={{ fontSize: "13px", fontWeight: "500", color: "#374151" }}>
                    Allow customer back-orders when out of stock (shows "Available on Made-to-Order backorder")
                  </label>
                </div>
              </div>

              {/* Section 4: Specifications & Status */}
              <div style={{ background: "#F9FAFB", padding: "18px", borderRadius: "8px", border: "1px solid #E5E7EB" }}>
                <h3 style={{ fontSize: "14px", fontWeight: "600", color: "#1F2937", margin: "0 0 14px" }}>4. Specifications & Publishing Status</h3>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Roll Size</label>
                    <input
                      value={formData.rollSize}
                      onChange={(e) => { setFormData({ ...formData, rollSize: e.target.value }); setIsDirty(true) }}
                      placeholder="0.53m x 10m / 57 sq.ft."
                      style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px", boxSizing: "border-box" }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Pattern Repeat</label>
                    <input
                      value={formData.patternRepeat}
                      onChange={(e) => { setFormData({ ...formData, patternRepeat: e.target.value }); setIsDirty(true) }}
                      placeholder="Straight repeat 64cm"
                      style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px", boxSizing: "border-box" }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Material / Substrate</label>
                    <input
                      value={formData.material}
                      onChange={(e) => { setFormData({ ...formData, material: e.target.value }); setIsDirty(true) }}
                      placeholder="Non-woven luxury paper"
                      style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px", boxSizing: "border-box" }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Finish</label>
                    <input
                      value={formData.finish}
                      onChange={(e) => { setFormData({ ...formData, finish: e.target.value }); setIsDirty(true) }}
                      placeholder="Ultra-matte tactile"
                      style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px", boxSizing: "border-box" }}
                    />
                  </div>
                </div>

                <div style={{ marginTop: "12px" }}>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Search Tags (comma-separated)</label>
                  <input
                    value={formData.tags}
                    onChange={(e) => { setFormData({ ...formData, tags: e.target.value }); setIsDirty(true) }}
                    placeholder="botanical, nursery, calm, sage, pastel"
                    style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px", boxSizing: "border-box" }}
                  />
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px", marginTop: "14px" }}>
                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Publishing State *</label>
                    <select
                      value={formData.status}
                      onChange={(e) => { setFormData({ ...formData, status: e.target.value as any }); setIsDirty(true) }}
                      style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13.5px", background: "#fff", boxSizing: "border-box" }}
                    >
                      <option value="PUBLISHED">Published (Visible on public site)</option>
                      <option value="DRAFT">Draft (Hidden in studio administration)</option>
                      <option value="ARCHIVED">Archived (Archived catalogue record)</option>
                    </select>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "10px", marginTop: "22px" }}>
                    <input
                      type="checkbox"
                      id="featured"
                      checked={formData.featured}
                      onChange={(e) => { setFormData({ ...formData, featured: e.target.checked }); setIsDirty(true) }}
                    />
                    <label htmlFor="featured" style={{ fontSize: "13px", fontWeight: "600", color: "#D48B38" }}>
                      ★ Feature in Homepage Carousel
                    </label>
                  </div>
                </div>
              </div>

              {/* Drawer Footer Actions */}
              <div style={{ borderTop: "1px solid #E5E7EB", paddingTop: "18px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  style={{ padding: "10px 18px", background: "#F3F4F6", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "13.5px" }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  style={{
                    padding: "10px 24px",
                    background: "#0F4C5C",
                    color: "#FFFFFF",
                    border: "none",
                    borderRadius: "6px",
                    cursor: savingProduct ? "not-allowed" : "pointer",
                    fontSize: "14px",
                    fontWeight: "500",
                    opacity: savingProduct ? 0.7 : 1,
                  }}
                >
                  {savingProduct ? "Saving to Supabase..." : editingProduct ? "Save Changes" : "Create Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =======================================================================
          MODAL: MEDIA PICKER
          ======================================================================= */}
      {mediaPickerOpen && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 1100, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
          <div style={{ background: "#FFFFFF", borderRadius: "12px", width: "100%", maxWidth: "700px", maxHeight: "80vh", display: "flex", flexDirection: "column", boxShadow: "0 20px 25px -5px rgba(0,0,0,0.15)" }}>
            <div style={{ padding: "16px 20px", borderBottom: "1px solid #E5E7EB", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0, fontSize: "16px", color: "#0F4C5C" }}>Select Artwork from Media Library</h3>
              <button onClick={() => setMediaPickerOpen(false)} style={{ background: "none", border: "none", fontSize: "18px", cursor: "pointer" }}>✕</button>
            </div>
            <div style={{ flex: 1, overflowY: "auto", padding: "16px", display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(110px, 1fr))", gap: "12px" }}>
              {mediaFiles.map((m) => (
                <div
                  key={m.id}
                  onClick={() => selectMediaItem(m)}
                  style={{
                    cursor: "pointer",
                    border: "1px solid #E5E7EB",
                    borderRadius: "6px",
                    overflow: "hidden",
                    textAlign: "center",
                    background: "#F9FAFB",
                    transition: "border-color 0.2s",
                  }}
                >
                  <img
                    src={m.url.startsWith("/") ? m.url : `${A}/${m.url}`}
                    alt={m.altText || ""}
                    style={{ width: "100%", height: "80px", objectFit: "cover" }}
                    onError={(e: any) => { e.target.src = `${A}/88bb3.png` }}
                  />
                  <div style={{ padding: "4px", fontSize: "10.5px", color: "#4B5563", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {m.filename}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* =======================================================================
          MODAL: COLLECTION FORM
          ======================================================================= */}
      {collectionModalOpen && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
          <div style={{ background: "#FFFFFF", borderRadius: "10px", padding: "24px", maxWidth: "480px", width: "100%", boxShadow: "0 20px 25px -5px rgba(0,0,0,0.15)" }}>
            <h3 style={{ margin: "0 0 4px", fontSize: "18px", color: "#0F4C5C" }}>
              {editingCollection ? "Edit Collection" : "Create New Collection"}
            </h3>
            <p style={{ margin: "0 0 18px", fontSize: "13px", color: "#6B7280" }}>
              Collections organize artworks into mood groupings (e.g. Calm, Playful, Heritage).
            </p>
            <form onSubmit={handleSaveCollection} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Collection Name *</label>
                <input
                  required
                  value={collectionForm.name}
                  onChange={(e) => setCollectionForm({ ...collectionForm, name: e.target.value })}
                  placeholder="e.g. Heritage Botanical"
                  style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13.5px", boxSizing: "border-box" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Description</label>
                <textarea
                  rows={3}
                  value={collectionForm.description}
                  onChange={(e) => setCollectionForm({ ...collectionForm, description: e.target.value })}
                  placeholder="Atmosphere and curated palette notes..."
                  style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px", boxSizing: "border-box" }}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>Display Order</label>
                  <input
                    type="number"
                    value={collectionForm.displayOrder}
                    onChange={(e) => setCollectionForm({ ...collectionForm, displayOrder: Number(e.target.value) })}
                    style={{ width: "100%", padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px", boxSizing: "border-box" }}
                  />
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "22px" }}>
                  <input
                    type="checkbox"
                    id="hideCollection"
                    checked={collectionForm.isHidden}
                    onChange={(e) => setCollectionForm({ ...collectionForm, isHidden: e.target.checked })}
                  />
                  <label htmlFor="hideCollection" style={{ fontSize: "12.5px" }}>Hide from Public Navigation</label>
                </div>
              </div>

              <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end", marginTop: "12px" }}>
                <button type="button" onClick={() => setCollectionModalOpen(false)} style={{ padding: "8px 16px", background: "#F3F4F6", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "13px" }}>
                  Cancel
                </button>
                <button type="submit" style={{ padding: "8px 18px", background: "#0F4C5C", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "13px", fontWeight: "500" }}>
                  Save Collection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =======================================================================
          MODAL: CSV IMPORT
          ======================================================================= */}
      {csvModalOpen && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
          <div style={{ background: "#FFFFFF", borderRadius: "10px", padding: "24px", maxWidth: "600px", width: "100%", boxShadow: "0 20px 25px -5px rgba(0,0,0,0.15)" }}>
            <h3 style={{ margin: "0 0 4px", fontSize: "18px", color: "#0F4C5C" }}>Import Products from CSV</h3>
            <p style={{ margin: "0 0 16px", fontSize: "13px", color: "#6B7280" }}>
              Upload or paste standard CSV rows. Matches existing products by SKU or Slug to update them, or creates new listings.
            </p>

            <form onSubmit={handleImportCsv} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", marginBottom: "4px" }}>CSV Data (with headers)</label>
                <textarea
                  required
                  rows={8}
                  value={csvInput}
                  onChange={(e) => setCsvInput(e.target.value)}
                  placeholder={`Name,Slug,SKU,Collection,Sample Price,Roll Price,Stock,Image,Short Description\n"Emerald Canopy","emerald-canopy","HOM-EM-01","Calm",250,4500,50,"88bb3.png","Deep forest canopy illustration"`}
                  style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "12px", fontFamily: "monospace", boxSizing: "border-box" }}
                />
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <a
                  href="/api/admin/catalogue/products/export-csv"
                  target="_blank"
                  rel="noreferrer"
                  style={{ fontSize: "12px", color: "#0F4C5C", textDecoration: "none" }}
                >
                  📥 Download CSV Template
                </a>
                <div style={{ display: "flex", gap: "10px" }}>
                  <button type="button" onClick={() => setCsvModalOpen(false)} style={{ padding: "8px 16px", background: "#F3F4F6", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "13px" }}>
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={csvImporting}
                    style={{ padding: "8px 20px", background: "#0F4C5C", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "13px", fontWeight: "500" }}
                  >
                    {csvImporting ? "Importing to Database..." : "Import CSV"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
