import React, { useState, useEffect, useRef } from "react"
import { A } from "../site-data"

export interface MediaItem {
  id: string
  filename: string
  url: string
  folder: string
  mimeType: string
  size: number
  altText?: string | null
  isSystem?: boolean
  createdAt: string
  updatedAt: string
}

interface MediaTabProps {
  token: string
  userRole: string
  showToast: (msg: string, type?: "success" | "error") => void
  confirmAction: (dialog: { title: string; message: string; onConfirm: () => void }) => void
}

export default function MediaTab({ token, userRole, showToast, confirmAction }: MediaTabProps) {
  const [media, setMedia] = useState<MediaItem[]>([])
  const [loading, setLoading] = useState(false)
  const [folders, setFolders] = useState<{ name: string; count: number }[]>([])
  const [selectedFolder, setSelectedFolder] = useState<string>("All")
  const [search, setSearch] = useState<string>("")
  const [typeFilter, setTypeFilter] = useState<"all" | "images" | "videos">("all")
  const [showSystemAssets, setShowSystemAssets] = useState<boolean>(false)
  const [page, setPage] = useState<number>(1)
  const [totalPages, setTotalPages] = useState<number>(1)

  // Uploading state
  const [isUploading, setIsUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Details Modal
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null)
  const [altTextDraft, setAltTextDraft] = useState<string>("")
  const [folderDraft, setFolderDraft] = useState<string>("")
  const [savingDetails, setSavingDetails] = useState<boolean>(false)
  const replaceFileInputRef = useRef<HTMLInputElement>(null)

  // Fetch Folders
  const fetchFolders = async () => {
    try {
      const res = await fetch("/api/admin/media/folders", {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const data = await res.json()
        setFolders(data)
      }
    } catch {}
  }

  // Fetch Media List
  const fetchMedia = async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: "32",
        folder: selectedFolder === "All" ? "ALL" : selectedFolder,
        type: typeFilter,
        showSystem: showSystemAssets ? "true" : "false",
        search,
      })

      const res = await fetch(`/api/admin/media?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      })

      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || "Failed to load media files")
      }

      const data = await res.json()
      setMedia(data.media || [])
      setTotalPages(data.pagination?.pages || 1)
    } catch (err: any) {
      showToast(err.message, "error")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchFolders()
  }, [])

  useEffect(() => {
    fetchMedia()
  }, [selectedFolder, typeFilter, page, showSystemAssets])

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    setPage(1)
    fetchMedia()
  }

  // File Upload Handler (Supports multiple files sequentially)
  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    setIsUploading(true)

    const folderTarget = selectedFolder === "All" ? "General" : selectedFolder
    let successCount = 0

    for (let i = 0; i < files.length; i++) {
      const file = files[i]
      setUploadProgress(`Uploading ${i + 1} of ${files.length}: ${file.name}...`)

      try {
        const base64 = await readFileAsBase64(file)
        const res = await fetch("/api/admin/media/upload", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            filename: file.name,
            data: base64,
            folder: folderTarget,
            altText: file.name.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " "),
          }),
        })

        if (!res.ok) {
          const d = await res.json()
          throw new Error(d.error || `Failed to upload ${file.name}`)
        }
        successCount++
      } catch (err: any) {
        showToast(err.message, "error")
      }
    }

    setIsUploading(false)
    setUploadProgress(null)
    if (fileInputRef.current) fileInputRef.current.value = ""

    if (successCount > 0) {
      showToast(`Successfully uploaded ${successCount} file(s)!`)
      fetchMedia()
      fetchFolders()
    }
  }

  // Helper: Read file to Base64
  const readFileAsBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result as string)
      reader.onerror = (error) => reject(error)
      reader.readAsDataURL(file)
    })
  }

  // Open Media Details
  const openDetails = (item: MediaItem) => {
    setSelectedMedia(item)
    setAltTextDraft(item.altText || "")
    setFolderDraft(item.folder || "General")
  }

  // Save Alt Text & Folder
  const handleSaveDetails = async () => {
    if (!selectedMedia) return
    setSavingDetails(true)
    try {
      const res = await fetch(`/api/admin/media/${selectedMedia.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          altText: altTextDraft,
          folder: folderDraft,
        }),
      })

      if (!res.ok) throw new Error("Failed to update media details")
      const updated = await res.json()
      setSelectedMedia(updated)
      showToast("Media details saved!")
      fetchMedia()
      fetchFolders()
    } catch (err: any) {
      showToast(err.message, "error")
    } finally {
      setSavingDetails(false)
    }
  }

  // Replace File Binary
  const handleReplaceFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !selectedMedia) return

    try {
      showToast(`Replacing ${selectedMedia.filename}...`)
      const base64 = await readFileAsBase64(file)
      const res = await fetch(`/api/admin/media/${selectedMedia.id}/replace`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ data: base64 }),
      })

      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || "Failed to replace file")
      }

      showToast("File binary replaced successfully!")
      fetchMedia()
      setSelectedMedia(null)
    } catch (err: any) {
      showToast(err.message, "error")
    }
  }

  // Delete Media File
  const handleDeleteMedia = async (item: MediaItem, force = false) => {
    try {
      const res = await fetch(`/api/admin/media/${item.id}?force=${force}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      })

      if (res.status === 409) {
        const data = await res.json()
        confirmAction({
          title: "Warning: File In Active Use!",
          message: `${data.warning}\n\nUsed in: ${data.products.map((p: any) => p.name).join(", ")}\n\nDo you want to force delete anyway?`,
          onConfirm: () => handleDeleteMedia(item, true),
        })
        return
      }

      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error || "Failed to delete file")
      }

      showToast("Media file deleted.")
      setSelectedMedia(null)
      fetchMedia()
      fetchFolders()
    } catch (err: any) {
      showToast(err.message, "error")
    }
  }

  // Copy Link Helper
  const copyLink = (url: string) => {
    const fullUrl = window.location.origin + url
    navigator.clipboard.writeText(fullUrl)
    showToast("Direct link copied to clipboard!")
  }

  // Format bytes
  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
  }

  return (
    <div>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "22px", flexWrap: "wrap", gap: "14px" }}>
        <div>
          <span style={{ fontSize: "12px", letterSpacing: "0.15em", textTransform: "uppercase", color: "#D48B38", fontWeight: "600" }}>
            Studio Assets
          </span>
          <h1 style={{ fontSize: "24px", fontWeight: "300", color: "#0F4C5C", margin: "4px 0 0" }}>
            Media & Asset Library
          </h1>
          <p style={{ color: "#6B7280", fontSize: "13px", margin: "4px 0 0" }}>
            Central repository for wallpaper artwork scans, room visualizer photos, videos, and icons with usage verification.
          </p>
        </div>

        {userRole !== "STAFF" && (
          <div style={{ display: "flex", gap: "10px" }}>
            <input
              type="file"
              ref={fileInputRef}
              multiple
              accept="image/png,image/jpeg,image/webp,image/svg+xml,video/mp4,video/webm"
              style={{ display: "none" }}
              onChange={(e) => handleFileUpload(e.target.files)}
            />
            <button
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              style={{
                padding: "9px 18px",
                background: "#0F4C5C",
                color: "#FFFFFF",
                border: "none",
                borderRadius: "6px",
                fontSize: "13.5px",
                fontWeight: "500",
                cursor: isUploading ? "not-allowed" : "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
              }}
            >
              {isUploading ? "Uploading Files..." : "☁ Upload Images / Videos"}
            </button>
          </div>
        )}
      </div>

      {/* Uploading Banner */}
      {isUploading && (
        <div style={{ background: "#E0F2FE", border: "1px solid #BAE6FD", color: "#0369A1", padding: "12px 18px", borderRadius: "8px", fontSize: "13.5px", marginBottom: "20px", display: "flex", alignItems: "center", gap: "12px" }}>
          <div style={{ width: "20px", height: "20px", border: "2px solid #0369A1", borderTopColor: "transparent", borderRadius: "50%", animation: "spin 1s linear infinite" }} />
          <span>{uploadProgress || "Uploading and processing assets..."}</span>
        </div>
      )}

      {/* Toolbar: Folders, Types, Search */}
      <div style={{ display: "flex", flexDirection: "column", gap: "14px", marginBottom: "20px" }}>
        {/* Folder Chips */}
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
          <span style={{ fontSize: "12px", fontWeight: "600", color: "#6B7280", marginRight: "4px" }}>Folders:</span>
          {folders.map((f) => (
            <button
              key={f.name}
              onClick={() => { setSelectedFolder(f.name); setPage(1) }}
              style={{
                padding: "6px 14px",
                borderRadius: "20px",
                border: "1px solid",
                borderColor: selectedFolder === f.name ? "#0F4C5C" : "#E5E7EB",
                background: selectedFolder === f.name ? "#0F4C5C" : "#FFFFFF",
                color: selectedFolder === f.name ? "#FFFFFF" : "#374151",
                fontSize: "12.5px",
                fontWeight: selectedFolder === f.name ? "600" : "400",
                cursor: "pointer",
              }}
            >
              {f.name} ({f.count})
            </button>
          ))}
        </div>

        {/* Filter bar */}
        <div style={{ background: "#FFFFFF", padding: "12px 16px", borderRadius: "8px", border: "1px solid #E5E7EB", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "12px" }}>
          <div style={{ display: "flex", gap: "8px" }}>
            {[
              { id: "all", label: "All Formats" },
              { id: "images", label: "Images (JPG, PNG, WebP)" },
              { id: "videos", label: "Videos (MP4, WebM)" },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => { setTypeFilter(t.id as any); setPage(1) }}
                style={{
                  padding: "5px 12px",
                  borderRadius: "4px",
                  border: "none",
                  background: typeFilter === t.id ? "#F3F4F6" : "transparent",
                  color: typeFilter === t.id ? "#0F4C5C" : "#6B7280",
                  fontWeight: typeFilter === t.id ? "600" : "400",
                  fontSize: "12.5px",
                  cursor: "pointer",
                }}
              >
                {t.label}
              </button>
            ))}
          </div>

          <label style={{ display: "flex", alignItems: "center", gap: "6px", cursor: "pointer", fontSize: "12.5px", color: "#4B5563", background: showSystemAssets ? "rgba(15, 76, 92, 0.08)" : "#F9FAFB", padding: "5px 10px", borderRadius: "4px", border: "1px solid #D1D5DB" }}>
            <input
              type="checkbox"
              checked={showSystemAssets}
              onChange={(e) => { setShowSystemAssets(e.target.checked); setPage(1) }}
              style={{ accentColor: "#0F4C5C", cursor: "pointer" }}
            />
            <span>Show system assets</span>
          </label>

          <form onSubmit={handleSearchSubmit} style={{ display: "flex", gap: "8px" }}>
            <input
              type="text"
              placeholder="Search filename or alt text..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ padding: "6px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px", minWidth: "220px" }}
            />
            <button type="submit" style={{ padding: "6px 14px", background: "#F3F4F6", border: "1px solid #D1D5DB", borderRadius: "6px", cursor: "pointer", fontSize: "12.5px" }}>
              Search
            </button>
          </form>
        </div>
      </div>

      {/* Media Grid */}
      {loading ? (
        <div style={{ textAlign: "center", padding: "60px 0", color: "#6B7280" }}>Loading media gallery...</div>
      ) : media.length === 0 ? (
        <div style={{ background: "#FFFFFF", padding: "48px 0", textAlign: "center", borderRadius: "8px", border: "1px solid #E5E7EB" }}>
          <p style={{ color: "#6B7280", fontSize: "14px", margin: "0 0 12px" }}>No media files found in this view.</p>
          {userRole !== "STAFF" && (
            <button
              onClick={() => fileInputRef.current?.click()}
              style={{ padding: "8px 16px", background: "#0F4C5C", color: "#fff", border: "none", borderRadius: "6px", cursor: "pointer", fontSize: "13px" }}
            >
              Upload New Media
            </button>
          )}
        </div>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: "16px" }}>
          {media.map((item) => {
            const isVideo = item.mimeType.startsWith("video/")
            const previewUrl = item.url.startsWith("/") ? item.url : `${A}/${item.url}`

            return (
              <div
                key={item.id}
                onClick={() => openDetails(item)}
                style={{
                  background: "#FFFFFF",
                  borderRadius: "8px",
                  border: "1px solid #E5E7EB",
                  overflow: "hidden",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  transition: "transform 0.15s, box-shadow 0.15s",
                }}
              >
                {/* Visual Thumbnail Container */}
                <div style={{ position: "relative", width: "100%", height: "140px", background: "#F9FAFB", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {isVideo ? (
                    <div style={{ textAlign: "center" }}>
                      <div style={{ fontSize: "32px" }}>🎬</div>
                      <span style={{ fontSize: "10.5px", background: "rgba(0,0,0,0.7)", color: "#fff", padding: "2px 6px", borderRadius: "4px" }}>
                        Video MP4
                      </span>
                    </div>
                  ) : (
                    <img
                      src={previewUrl}
                      alt={item.altText || ""}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      onError={(e: any) => { e.target.src = `${A}/88bb3.png` }}
                    />
                  )}
                  <span style={{ position: "absolute", bottom: "6px", right: "6px", background: "rgba(0,0,0,0.65)", color: "#fff", fontSize: "10px", padding: "2px 5px", borderRadius: "4px" }}>
                    {formatSize(item.size)}
                  </span>
                  {item.isSystem && (
                    <span style={{ position: "absolute", top: "6px", left: "6px", background: "#0F4C5C", color: "#FFFFFF", fontSize: "10px", padding: "2px 6px", borderRadius: "4px", fontWeight: "600" }}>
                      🔒 System Asset
                    </span>
                  )}
                </div>

                {/* Info */}
                <div style={{ padding: "10px" }}>
                  <div style={{ fontSize: "12px", fontWeight: "600", color: "#1F2937", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={item.filename}>
                    {item.filename}
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: "11px", color: "#6B7280", marginTop: "4px" }}>
                    <span>{item.folder}</span>
                    <span>{item.mimeType.split("/")[1]?.toUpperCase()}</span>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Pagination */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px 0", marginTop: "14px" }}>
        <span style={{ fontSize: "12px", color: "#6B7280" }}>Page {page} of {totalPages}</span>
        <div style={{ display: "flex", gap: "8px" }}>
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            style={{ padding: "6px 14px", borderRadius: "4px", border: "1px solid #D1D5DB", background: "#fff", cursor: page <= 1 ? "not-allowed" : "pointer" }}
          >
            Previous
          </button>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            style={{ padding: "6px 14px", borderRadius: "4px", border: "1px solid #D1D5DB", background: "#fff", cursor: page >= totalPages ? "not-allowed" : "pointer" }}
          >
            Next
          </button>
        </div>
      </div>

      {/* =======================================================================
          MODAL: MEDIA FILE DETAILS & ACTIONS
          ======================================================================= */}
      {selectedMedia && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", zIndex: 1000, display: "flex", alignItems: "center", justifyContent: "center", padding: "20px" }}>
          <div style={{ background: "#FFFFFF", borderRadius: "12px", maxWidth: "720px", width: "100%", maxHeight: "90vh", display: "flex", flexDirection: "column", boxShadow: "0 20px 25px -5px rgba(0,0,0,0.2)" }}>
            {/* Modal Header */}
            <div style={{ padding: "16px 20px", borderBottom: "1px solid #E5E7EB", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h3 style={{ margin: 0, fontSize: "17px", color: "#0F4C5C", fontWeight: "600" }}>Media Details</h3>
              <button onClick={() => setSelectedMedia(null)} style={{ background: "none", border: "none", fontSize: "20px", cursor: "pointer", color: "#6B7280" }}>✕</button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: "20px", overflowY: "auto", display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: "20px" }}>
              {/* Left Column: Preview */}
              <div style={{ background: "#F9FAFB", borderRadius: "8px", border: "1px solid #E5E7EB", overflow: "hidden", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: "260px", padding: "10px" }}>
                {selectedMedia.mimeType.startsWith("video/") ? (
                  <video
                    src={selectedMedia.url.startsWith("/") ? selectedMedia.url : `${A}/${selectedMedia.url}`}
                    controls
                    style={{ maxWidth: "100%", maxHeight: "280px", borderRadius: "6px" }}
                  />
                ) : (
                  <img
                    src={selectedMedia.url.startsWith("/") ? selectedMedia.url : `${A}/${selectedMedia.url}`}
                    alt={selectedMedia.altText || ""}
                    style={{ maxWidth: "100%", maxHeight: "280px", objectFit: "contain", borderRadius: "6px" }}
                  />
                )}
              </div>

              {/* Right Column: Properties & Editing */}
              <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "11.5px", color: "#6B7280", fontWeight: "600", textTransform: "uppercase" }}>File Name</label>
                  <div style={{ fontSize: "13.5px", fontWeight: "600", color: "#1F2937", wordBreak: "break-all" }}>
                    {selectedMedia.filename}
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                  <div>
                    <label style={{ display: "block", fontSize: "11px", color: "#6B7280", textTransform: "uppercase" }}>File Size</label>
                    <div style={{ fontSize: "13px", color: "#1F2937" }}>{formatSize(selectedMedia.size)}</div>
                  </div>
                  <div>
                    <label style={{ display: "block", fontSize: "11px", color: "#6B7280", textTransform: "uppercase" }}>Type</label>
                    <div style={{ fontSize: "13px", color: "#1F2937" }}>{selectedMedia.mimeType}</div>
                  </div>
                </div>

                {/* Direct Link */}
                <div>
                  <label style={{ display: "block", fontSize: "11.5px", color: "#6B7280", fontWeight: "600", textTransform: "uppercase", marginBottom: "4px" }}>Direct Public URL</label>
                  <div style={{ display: "flex", gap: "6px" }}>
                    <input
                      readOnly
                      value={selectedMedia.url}
                      style={{ flex: 1, padding: "7px 10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "12px", background: "#F9FAFB", color: "#4B5563" }}
                    />
                    <button
                      onClick={() => copyLink(selectedMedia.url)}
                      style={{ padding: "7px 12px", background: "#0F4C5C", color: "#fff", border: "none", borderRadius: "6px", fontSize: "12px", cursor: "pointer", whiteSpace: "nowrap" }}
                    >
                      Copy Link
                    </button>
                  </div>
                </div>

                {/* Alt Text */}
                <div>
                  <label style={{ display: "block", fontSize: "11.5px", color: "#6B7280", fontWeight: "600", textTransform: "uppercase", marginBottom: "4px" }}>
                    Alt Text (Accessibility & SEO)
                  </label>
                  <input
                    value={altTextDraft}
                    onChange={(e) => setAltTextDraft(e.target.value)}
                    placeholder="Describe image for screen readers and Google..."
                    style={{ width: "100%", padding: "7px 10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "12.5px", boxSizing: "border-box" }}
                  />
                </div>

                {/* Folder Selector */}
                <div>
                  <label style={{ display: "block", fontSize: "11.5px", color: "#6B7280", fontWeight: "600", textTransform: "uppercase", marginBottom: "4px" }}>
                    Folder Organization
                  </label>
                  <select
                    value={folderDraft}
                    onChange={(e) => setFolderDraft(e.target.value)}
                    style={{ width: "100%", padding: "7px 10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "12.5px", background: "#fff", boxSizing: "border-box" }}
                  >
                    <option value="Wallpapers">Wallpapers</option>
                    <option value="Videos">Videos</option>
                    <option value="General">General</option>
                    <option value="Homepage">Homepage</option>
                    <option value="Blog">Blog</option>
                  </select>
                </div>

                {/* Save metadata */}
                {userRole !== "STAFF" && (
                  <button
                    onClick={handleSaveDetails}
                    disabled={savingDetails}
                    style={{ padding: "8px 14px", background: "#F3F4F6", border: "1px solid #D1D5DB", borderRadius: "6px", fontSize: "12.5px", cursor: "pointer", fontWeight: "500" }}
                  >
                    {savingDetails ? "Saving..." : "Save Details"}
                  </button>
                )}
              </div>
            </div>

            {/* Modal Footer Actions */}
            <div style={{ padding: "16px 20px", borderTop: "1px solid #E5E7EB", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <input
                type="file"
                ref={replaceFileInputRef}
                style={{ display: "none" }}
                onChange={handleReplaceFile}
              />
              {userRole !== "STAFF" ? (
                <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
                  <button
                    onClick={() => replaceFileInputRef.current?.click()}
                    style={{ padding: "8px 14px", background: "#FFFFFF", border: "1px solid #D1D5DB", borderRadius: "6px", fontSize: "12.5px", cursor: "pointer" }}
                  >
                    🔄 Replace File Content
                  </button>
                  {selectedMedia.isSystem ? (
                    <span style={{ fontSize: "12px", color: "#6B7280", background: "#F3F4F6", padding: "6px 12px", borderRadius: "6px", fontWeight: "500" }}>
                      🔒 System asset: protected from deletion
                    </span>
                  ) : (
                    <button
                      onClick={() => handleDeleteMedia(selectedMedia)}
                      style={{ padding: "8px 14px", background: "#FEF2F2", color: "#DC2626", border: "1px solid #FCA5A5", borderRadius: "6px", fontSize: "12.5px", cursor: "pointer" }}
                    >
                      Delete File
                    </button>
                  )}
                </div>
              ) : <div />}

              <button
                onClick={() => setSelectedMedia(null)}
                style={{ padding: "8px 18px", background: "#0F4C5C", color: "#fff", border: "none", borderRadius: "6px", fontSize: "13px", cursor: "pointer" }}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
