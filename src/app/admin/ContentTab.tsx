import React, { useState, useEffect } from "react"
import { A } from "../site-data"

interface ContentTabProps {
  token: string
  userRole: "OWNER" | "MANAGER" | "STAFF"
  showToast: (msg: string, type?: "success" | "error") => void
  confirmAction: (dialog: any) => void
}

interface PageVersion {
  id: string
  version: number
  title: string
  content: any
  authorName?: string
  changeNote?: string
  createdAt: string
}

interface PageItem {
  id: string
  slug: string
  title: string
  content: any
  metaTitle?: string
  metaDesc?: string
  isPublished: boolean
  updatedAt: string
  versions?: PageVersion[]
}

interface BlogPost {
  id: string
  title: string
  slug: string
  excerpt: string
  content: string
  coverImage: string
  category: string
  tags: string[]
  author: string
  status: "DRAFT" | "PUBLISHED" | "SCHEDULED"
  publishedAt?: string | null
  views: number
  metaTitle?: string
  metaDesc?: string
  createdAt: string
}

interface FAQItem {
  id: string
  question: string
  answer: string
  category: string
  order: number
  isActive: boolean
}

interface TestimonialItem {
  id: string
  quote: string
  author: string
  role?: string
  city?: string
  rating: number
  isFeatured: boolean
}

export function ContentTab({ token, userRole, showToast, confirmAction }: ContentTabProps) {
  const [subTab, setSubTab] = useState<"homepage" | "pages" | "blog" | "faqs">("homepage")
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)

  // -------------------------------------------------------------
  // 1. Homepage Content State
  // -------------------------------------------------------------
  const [homepageContent, setHomepageContent] = useState<any>({
    announcementBar: {
      enabled: true,
      text: "Complimentary design guidance for your first wall",
      link: "/contact",
    },
    hero: {
      eyebrow: "MUMBAI STUDIO / BESPOKE COVERINGS",
      headline: "Walls that breathe calm, character and timeless Indian craft.",
      subtext:
        "Hand-painted botanicals, quiet textured papers and made-to-measure murals created for architects, interior designers and considered homes.",
      video: "home-hero.mp4",
      poster: "88bb3.png",
      primaryButtonText: "Explore Collections",
      primaryButtonLink: "/wallpapers",
      secondaryButtonText: "Visualize on Your Wall",
      secondaryButtonLink: "/imagine",
    },
    marquee: [
      "Handcrafted Botanical Murals",
      "Architectural Textures",
      "Bespoke Made to Measure",
      "Kala Ghoda Mumbai Studio",
      "Non-Woven Sustainable Substrates",
    ],
    aboutStrip: {
      heading: "A studio built on composition, patience and touch.",
      body:
        "From our Mumbai studio, House of Mehrang develops wall coverings and fabrics that treat every surface as an atmospheric canvas. We work closely with homeowners and design studios across India to scale, proof and tailor each repeat to the exact light and proportion of the room.",
    },
    howItWorks: [
      {
        step: "01",
        title: "Share your wall",
        desc: "Tell us about the room, light and feeling you want.",
      },
      {
        step: "02",
        title: "Review samples",
        desc: "Compare colour and texture in the space itself.",
      },
      {
        step: "03",
        title: "Confirm quantities",
        desc: "Plan the final material and application.",
      },
      {
        step: "04",
        title: "Install",
        desc: "Bring the finished wall home.",
      },
    ],
  })

  // -------------------------------------------------------------
  // 2. Core Pages State
  // -------------------------------------------------------------
  const [pages, setPages] = useState<PageItem[]>([])
  const [selectedPageSlug, setSelectedPageSlug] = useState<string>("about")
  const [activePage, setActivePage] = useState<PageItem | null>(null)
  const [versionHistoryOpen, setVersionHistoryOpen] = useState(false)

  // -------------------------------------------------------------
  // 3. Blog CMS State
  // -------------------------------------------------------------
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>([])
  const [blogSearch, setBlogSearch] = useState("")
  const [blogCategoryFilter, setBlogCategoryFilter] = useState("all")
  const [isBlogModalOpen, setIsBlogModalOpen] = useState(false)
  const [editingPost, setEditingPost] = useState<BlogPost | null>(null)
  const [postFormData, setPostFormData] = useState<any>({
    title: "",
    slug: "",
    excerpt: "",
    content: "",
    coverImage: "45774.png",
    category: "Design Notes",
    tags: "Wallpapers, Styling",
    author: "House of Mehrang Editorial",
    status: "PUBLISHED",
    metaTitle: "",
    metaDesc: "",
  })

  // -------------------------------------------------------------
  // 4. FAQs & Testimonials State
  // -------------------------------------------------------------
  const [faqs, setFaqs] = useState<FAQItem[]>([])
  const [testimonials, setTestimonials] = useState<TestimonialItem[]>([])
  const [isFaqModalOpen, setIsFaqModalOpen] = useState(false)
  const [editingFaq, setEditingFaq] = useState<FAQItem | null>(null)
  const [faqForm, setFaqForm] = useState({
    question: "",
    answer: "",
    category: "General",
    order: 0,
    isActive: true,
  })

  const [isTestimonialModalOpen, setIsTestimonialModalOpen] = useState(false)
  const [editingTestimonial, setEditingTestimonial] = useState<TestimonialItem | null>(null)
  const [testimonialForm, setTestimonialForm] = useState({
    quote: "",
    author: "",
    role: "",
    city: "Mumbai",
    rating: 5,
    isFeatured: true,
  })

  // Available media assets for image pickers
  const availableImages = [
    "88bb3.png",
    "45774.png",
    "f8d45.png",
    "c4c45.png",
    "503c4.png",
    "f8f65.png",
    "47b74.png",
    "736ef.png",
    "29699.png",
    "fec6b.png",
  ]

  // -------------------------------------------------------------
  // Initial Data Fetching
  // -------------------------------------------------------------
  useEffect(() => {
    fetchHomepageContent()
    fetchPages()
    fetchBlogPosts()
    fetchFaqsAndTestimonials()
  }, [])

  // Prompt if leaving with unsaved changes
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (hasUnsavedChanges) {
        e.preventDefault()
        e.returnValue = ""
      }
    }
    window.addEventListener("beforeunload", handleBeforeUnload)
    return () => window.removeEventListener("beforeunload", handleBeforeUnload)
  }, [hasUnsavedChanges])

  const fetchHomepageContent = async () => {
    try {
      const res = await fetch("/api/admin/content/pages/homepage", {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const data = await res.json()
        if (data.page && data.page.content) {
          setHomepageContent(data.page.content)
        }
      }
    } catch (err) {
      console.warn("Using default homepage content:", err)
    }
  }

  const fetchPages = async () => {
    try {
      const res = await fetch("/api/admin/content/pages", {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const data = await res.json()
        const corePages = data.pages.filter((p: PageItem) => p.slug !== "homepage")
        setPages(corePages)
        if (corePages.length > 0) {
          fetchSinglePage(corePages[0].slug)
        }
      }
    } catch (err) {
      console.error("Failed to load pages:", err)
    }
  }

  const fetchSinglePage = async (slug: string) => {
    setLoading(true)
    try {
      const res = await fetch(`/api/admin/content/pages/${slug}`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const data = await res.json()
        setActivePage(data.page)
        setSelectedPageSlug(slug)
      }
    } catch (err) {
      showToast("Failed to load page content", "error")
    } finally {
      setLoading(false)
    }
  }

  const fetchBlogPosts = async () => {
    try {
      const res = await fetch("/api/admin/content/blog", {
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        const data = await res.json()
        setBlogPosts(data.posts || [])
      }
    } catch (err) {
      console.error("Failed to fetch blog posts:", err)
    }
  }

  const fetchFaqsAndTestimonials = async () => {
    try {
      const [faqRes, testRes] = await Promise.all([
        fetch("/api/admin/content/faqs", { credentials: "omit" }),
        fetch("/api/admin/content/testimonials", { credentials: "omit" }),
      ])
      if (faqRes.ok) {
        const data = await faqRes.json()
        setFaqs(data.faqs || [])
      }
      if (testRes.ok) {
        const data = await testRes.json()
        setTestimonials(data.testimonials || [])
      }
    } catch (err) {
      console.error("Failed to fetch FAQs or Testimonials:", err)
    }
  }

  // -------------------------------------------------------------
  // Save Homepage Form
  // -------------------------------------------------------------
  const handleSaveHomepage = async () => {
    setSaving(true)
    try {
      const res = await fetch("/api/admin/content/pages/homepage", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: "Home",
          content: homepageContent,
          isPublished: true,
          changeNote: "Updated homepage hero, announcement and sections via Studio CMS",
        }),
      })

      if (!res.ok) throw new Error("Save failed")
      showToast("Homepage updated successfully! Live site reflects changes.", "success")
      setHasUnsavedChanges(false)
    } catch (err: any) {
      showToast(err.message || "Failed to save homepage", "error")
    } finally {
      setSaving(false)
    }
  }

  // -------------------------------------------------------------
  // Save Core Page
  // -------------------------------------------------------------
  const handleSavePage = async (publish: boolean = true) => {
    if (!activePage) return
    setSaving(true)
    try {
      const res = await fetch(`/api/admin/content/pages/${activePage.slug}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: activePage.title,
          content: activePage.content,
          metaTitle: activePage.metaTitle,
          metaDesc: activePage.metaDesc,
          isPublished: publish,
          changeNote: `Edited ${activePage.title} content`,
        }),
      })

      if (!res.ok) throw new Error("Save failed")
      const updated = await res.json()
      setActivePage(updated.page)
      showToast(`Page '${activePage.title}' saved successfully!`, "success")
      setHasUnsavedChanges(false)
      fetchPages()
    } catch (err: any) {
      showToast(err.message || "Failed to save page", "error")
    } finally {
      setSaving(false)
    }
  }

  // Restore previous version
  const handleRestoreVersion = async (versionId: string, versionNumber: number) => {
    confirmAction({
      title: `Restore Version #${versionNumber}?`,
      message: `Are you sure you want to restore Version #${versionNumber} for "${activePage?.title}"? Current edits will be replaced and a new version will be created.`,
      confirmLabel: "Restore Version",
      isDestructive: false,
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/admin/content/pages/${activePage?.slug}/restore/${versionId}`, {
            method: "POST",
            headers: { Authorization: `Bearer ${token}` },
          })
          if (!res.ok) throw new Error("Failed to restore version")
          const data = await res.json()
          setActivePage(data.page)
          showToast(`Successfully restored version #${versionNumber}!`, "success")
          setVersionHistoryOpen(false)
          fetchPages()
        } catch (err: any) {
          showToast(err.message || "Restore failed", "error")
        }
      },
    })
  }

  // -------------------------------------------------------------
  // Blog Post Actions
  // -------------------------------------------------------------
  const handleOpenNewPost = () => {
    setEditingPost(null)
    setPostFormData({
      title: "",
      slug: "",
      excerpt: "",
      content: "",
      coverImage: "45774.png",
      category: "Design Notes",
      tags: "Wallpapers, Styling",
      author: "House of Mehrang Editorial",
      status: "PUBLISHED",
      metaTitle: "",
      metaDesc: "",
    })
    setIsBlogModalOpen(true)
  }

  const handleOpenEditPost = (post: BlogPost) => {
    setEditingPost(post)
    setPostFormData({
      title: post.title,
      slug: post.slug,
      excerpt: post.excerpt,
      content: post.content,
      coverImage: post.coverImage || "45774.png",
      category: post.category,
      tags: Array.isArray(post.tags) ? post.tags.join(", ") : post.tags || "",
      author: post.author,
      status: post.status,
      metaTitle: post.metaTitle || "",
      metaDesc: post.metaDesc || "",
    })
    setIsBlogModalOpen(true)
  }

  const handleSavePost = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!postFormData.title) {
      showToast("Post title is required", "error")
      return
    }

    setSaving(true)
    try {
      const tagList = postFormData.tags
        .split(",")
        .map((t: string) => t.trim())
        .filter(Boolean)

      const payload = {
        title: postFormData.title,
        slug: postFormData.slug || postFormData.title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
        excerpt: postFormData.excerpt,
        content: postFormData.content,
        coverImage: postFormData.coverImage,
        category: postFormData.category,
        tags: tagList,
        author: postFormData.author,
        status: postFormData.status,
        metaTitle: postFormData.metaTitle,
        metaDesc: postFormData.metaDesc,
      }

      const url = editingPost ? `/api/admin/content/blog/${editingPost.id}` : "/api/admin/content/blog"
      const method = editingPost ? "PATCH" : "POST"

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      })

      if (!res.ok) throw new Error("Failed to save journal post")
      showToast(editingPost ? "Journal post updated!" : "New journal post published!", "success")
      setIsBlogModalOpen(false)
      fetchBlogPosts()
    } catch (err: any) {
      showToast(err.message || "Failed to save article", "error")
    } finally {
      setSaving(false)
    }
  }

  const handleDeletePost = (post: BlogPost) => {
    confirmAction({
      title: "Delete Journal Post?",
      message: `Are you sure you want to delete "${post.title}"? This action cannot be undone.`,
      confirmLabel: "Delete Post",
      isDestructive: true,
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/admin/content/blog/${post.id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
          })
          if (!res.ok) throw new Error("Delete failed")
          showToast("Post deleted successfully", "success")
          fetchBlogPosts()
        } catch (err: any) {
          showToast(err.message || "Failed to delete post", "error")
        }
      },
    })
  }

  // -------------------------------------------------------------
  // FAQs Actions
  // -------------------------------------------------------------
  const handleSaveFaq = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!faqForm.question || !faqForm.answer) {
      showToast("Question and Answer are required", "error")
      return
    }

    setSaving(true)
    try {
      const url = editingFaq ? `/api/admin/content/faqs/${editingFaq.id}` : "/api/admin/content/faqs"
      const method = editingFaq ? "PATCH" : "POST"

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(faqForm),
      })

      if (!res.ok) throw new Error("Failed to save FAQ")
      showToast("FAQ saved successfully", "success")
      setIsFaqModalOpen(false)
      fetchFaqsAndTestimonials()
    } catch (err: any) {
      showToast(err.message || "Failed to save FAQ", "error")
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteFaq = (faq: FAQItem) => {
    confirmAction({
      title: "Delete FAQ?",
      message: `Delete the question: "${faq.question}"?`,
      confirmLabel: "Delete FAQ",
      isDestructive: true,
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/admin/content/faqs/${faq.id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
          })
          if (!res.ok) throw new Error("Delete failed")
          showToast("FAQ deleted", "success")
          fetchFaqsAndTestimonials()
        } catch (err: any) {
          showToast(err.message || "Failed to delete FAQ", "error")
        }
      },
    })
  }

  // -------------------------------------------------------------
  // Testimonials Actions
  // -------------------------------------------------------------
  const handleSaveTestimonial = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!testimonialForm.quote || !testimonialForm.author) {
      showToast("Quote and Author are required", "error")
      return
    }

    setSaving(true)
    try {
      const url = editingTestimonial
        ? `/api/admin/content/testimonials/${editingTestimonial.id}`
        : "/api/admin/content/testimonials"
      const method = editingTestimonial ? "PATCH" : "POST"

      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(testimonialForm),
      })

      if (!res.ok) throw new Error("Failed to save testimonial")
      showToast("Testimonial saved successfully", "success")
      setIsTestimonialModalOpen(false)
      fetchFaqsAndTestimonials()
    } catch (err: any) {
      showToast(err.message || "Failed to save testimonial", "error")
    } finally {
      setSaving(false)
    }
  }

  const handleDeleteTestimonial = (test: TestimonialItem) => {
    confirmAction({
      title: "Delete Testimonial?",
      message: `Delete testimonial from ${test.author}?`,
      confirmLabel: "Delete Testimonial",
      isDestructive: true,
      onConfirm: async () => {
        try {
          const res = await fetch(`/api/admin/content/testimonials/${test.id}`, {
            method: "DELETE",
            headers: { Authorization: `Bearer ${token}` },
          })
          if (!res.ok) throw new Error("Delete failed")
          showToast("Testimonial deleted", "success")
          fetchFaqsAndTestimonials()
        } catch (err: any) {
          showToast(err.message || "Failed to delete testimonial", "error")
        }
      },
    })
  }

  // -------------------------------------------------------------
  // Render
  // -------------------------------------------------------------
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
      {/* Header & Sub-Tab Bar */}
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
            Studio Content & Editorial CMS
          </h2>
          <p style={{ color: "#6B7280", fontSize: "14px", margin: 0 }}>
            Manage homepage visual narratives, policy pages with 10-version history, and design journal articles.
          </p>
        </div>

        {/* Sub-tab navigation */}
        <div style={{ display: "flex", background: "#F3F4F6", padding: "4px", borderRadius: "8px", gap: "4px" }}>
          {[
            { key: "homepage", label: "🏠 Homepage Sections" },
            { key: "pages", label: "📄 Pages & Policies" },
            { key: "blog", label: "✍️ Journal & Blog" },
            { key: "faqs", label: "💬 FAQs & Reviews" },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setSubTab(tab.key as any)}
              style={{
                padding: "8px 16px",
                border: "none",
                borderRadius: "6px",
                cursor: "pointer",
                fontSize: "13px",
                fontWeight: subTab === tab.key ? "600" : "400",
                background: subTab === tab.key ? "#0F4C5C" : "transparent",
                color: subTab === tab.key ? "#FFFFFF" : "#4B5563",
                transition: "all 0.15s ease",
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Unsaved Changes Banner */}
      {hasUnsavedChanges && (
        <div
          style={{
            background: "#FEF3C7",
            border: "1px solid #F59E0B",
            color: "#92400E",
            padding: "12px 20px",
            borderRadius: "8px",
            fontSize: "13px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span>⚠️ You have unsaved changes on this page. Remember to click "Save Changes" before navigating away.</span>
        </div>
      )}

      {/* =========================================================
          SUB-TAB 1: HOMEPAGE SECTIONS
          ========================================================= */}
      {subTab === "homepage" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          {/* Top Announcement Bar Section */}
          <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "24px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <div>
                <h3 style={{ fontSize: "16px", fontWeight: "600", color: "#111827", margin: 0 }}>
                  Top Announcement Strip
                </h3>
                <span style={{ fontSize: "13px", color: "#6B7280" }}>
                  A subtle marigold announcement banner displayed across the very top of the studio website.
                </span>
              </div>
              <label style={{ display: "flex", alignItems: "center", gap: "8px", cursor: "pointer", fontSize: "14px", fontWeight: "500" }}>
                <input
                  type="checkbox"
                  checked={homepageContent?.announcementBar?.enabled ?? true}
                  onChange={(e) => {
                    setHomepageContent({
                      ...homepageContent,
                      announcementBar: { ...homepageContent.announcementBar, enabled: e.target.checked },
                    })
                    setHasUnsavedChanges(true)
                  }}
                  style={{ width: "18px", height: "18px", accentColor: "#D48B38" }}
                />
                Show Announcement Bar
              </label>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "16px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                  Announcement Message
                </label>
                <input
                  type="text"
                  value={homepageContent?.announcementBar?.text || ""}
                  onChange={(e) => {
                    setHomepageContent({
                      ...homepageContent,
                      announcementBar: { ...homepageContent.announcementBar, text: e.target.value },
                    })
                    setHasUnsavedChanges(true)
                  }}
                  placeholder="e.g. Complimentary design guidance for your first wall"
                  style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px" }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                  Banner Link Destination
                </label>
                <input
                  type="text"
                  value={homepageContent?.announcementBar?.link || ""}
                  onChange={(e) => {
                    setHomepageContent({
                      ...homepageContent,
                      announcementBar: { ...homepageContent.announcementBar, link: e.target.value },
                    })
                    setHasUnsavedChanges(true)
                  }}
                  placeholder="/contact or /trade"
                  style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px" }}
                />
              </div>
            </div>
          </div>

          {/* Hero Section Form */}
          <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "24px" }}>
            <h3 style={{ fontSize: "16px", fontWeight: "600", color: "#111827", margin: "0 0 6px" }}>
              Hero Showcase & Video
            </h3>
            <p style={{ fontSize: "13px", color: "#6B7280", margin: "0 0 20px" }}>
              The primary landing screen. Choose or upload the atmospheric hero video and background poster image directly.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                  Studio Eyebrow Tagline
                </label>
                <input
                  type="text"
                  value={homepageContent?.hero?.eyebrow || ""}
                  onChange={(e) => {
                    setHomepageContent({
                      ...homepageContent,
                      hero: { ...homepageContent.hero, eyebrow: e.target.value },
                    })
                    setHasUnsavedChanges(true)
                  }}
                  placeholder="MUMBAI STUDIO / BESPOKE COVERINGS"
                  style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                  Main Headline
                </label>
                <input
                  type="text"
                  value={homepageContent?.hero?.headline || ""}
                  onChange={(e) => {
                    setHomepageContent({
                      ...homepageContent,
                      hero: { ...homepageContent.hero, headline: e.target.value },
                    })
                    setHasUnsavedChanges(true)
                  }}
                  placeholder="Walls that breathe calm, character and timeless Indian craft."
                  style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px" }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                  Narrative Subtext
                </label>
                <textarea
                  rows={3}
                  value={homepageContent?.hero?.subtext || ""}
                  onChange={(e) => {
                    setHomepageContent({
                      ...homepageContent,
                      hero: { ...homepageContent.hero, subtext: e.target.value },
                    })
                    setHasUnsavedChanges(true)
                  }}
                  style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px", lineHeight: "1.5" }}
                />
              </div>

              {/* Media Selection (Video & Poster) */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px", marginTop: "8px" }}>
                <div style={{ border: "1px solid #E5E7EB", borderRadius: "8px", padding: "16px", background: "#F9FAFB" }}>
                  <label style={{ display: "block", fontSize: "13px", fontWeight: "600", color: "#111827", marginBottom: "8px" }}>
                    🎥 Hero Video File
                  </label>
                  <p style={{ fontSize: "12px", color: "#6B7280", margin: "0 0 12px" }}>
                    Select active video loop (supports mp4 / webm).
                  </p>
                  <input
                    type="text"
                    value={homepageContent?.hero?.video || "home-hero.mp4"}
                    onChange={(e) => {
                      setHomepageContent({
                        ...homepageContent,
                        hero: { ...homepageContent.hero, video: e.target.value },
                      })
                      setHasUnsavedChanges(true)
                    }}
                    style={{ width: "100%", padding: "8px 10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px", marginBottom: "12px" }}
                  />
                  <div style={{ display: "flex", gap: "8px" }}>
                    {["home-hero.mp4", "studio-craft.mp4"].map((vid) => (
                      <button
                        key={vid}
                        type="button"
                        onClick={() => {
                          setHomepageContent({
                            ...homepageContent,
                            hero: { ...homepageContent.hero, video: vid },
                          })
                          setHasUnsavedChanges(true)
                        }}
                        style={{
                          padding: "6px 12px",
                          borderRadius: "4px",
                          border: "1px solid #D1D5DB",
                          background: homepageContent?.hero?.video === vid ? "#0F4C5C" : "#FFFFFF",
                          color: homepageContent?.hero?.video === vid ? "#FFFFFF" : "#374151",
                          fontSize: "12px",
                          cursor: "pointer",
                        }}
                      >
                        {vid}
                      </button>
                    ))}
                  </div>
                </div>

                <div style={{ border: "1px solid #E5E7EB", borderRadius: "8px", padding: "16px", background: "#F9FAFB" }}>
                  <label style={{ display: "block", fontSize: "13px", fontWeight: "600", color: "#111827", marginBottom: "8px" }}>
                    🖼️ Video Poster Image (Fall-back)
                  </label>
                  <div style={{ display: "flex", alignItems: "center", gap: "16px", marginBottom: "12px" }}>
                    <img
                      src={`${A}/${homepageContent?.hero?.poster || "88bb3.png"}`}
                      alt="Poster thumbnail"
                      style={{ width: "72px", height: "48px", objectFit: "cover", borderRadius: "4px", border: "1px solid #D1D5DB" }}
                    />
                    <div style={{ flex: 1 }}>
                      <select
                        value={homepageContent?.hero?.poster || "88bb3.png"}
                        onChange={(e) => {
                          setHomepageContent({
                            ...homepageContent,
                            hero: { ...homepageContent.hero, poster: e.target.value },
                          })
                          setHasUnsavedChanges(true)
                        }}
                        style={{ width: "100%", padding: "8px 10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                      >
                        {availableImages.map((img) => (
                          <option key={img} value={img}>{img}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* Call-to-Action Buttons */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px", marginTop: "8px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                    Primary Button Label & Link
                  </label>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <input
                      type="text"
                      value={homepageContent?.hero?.primaryButtonText || "Explore Collections"}
                      onChange={(e) => {
                        setHomepageContent({
                          ...homepageContent,
                          hero: { ...homepageContent.hero, primaryButtonText: e.target.value },
                        })
                        setHasUnsavedChanges(true)
                      }}
                      style={{ flex: 1, padding: "8px 10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                      placeholder="Button Text"
                    />
                    <input
                      type="text"
                      value={homepageContent?.hero?.primaryButtonLink || "/wallpapers"}
                      onChange={(e) => {
                        setHomepageContent({
                          ...homepageContent,
                          hero: { ...homepageContent.hero, primaryButtonLink: e.target.value },
                        })
                        setHasUnsavedChanges(true)
                      }}
                      style={{ flex: 1, padding: "8px 10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                      placeholder="Link URL"
                    />
                  </div>
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                    Secondary Button Label & Link
                  </label>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <input
                      type="text"
                      value={homepageContent?.hero?.secondaryButtonText || "Visualize on Your Wall"}
                      onChange={(e) => {
                        setHomepageContent({
                          ...homepageContent,
                          hero: { ...homepageContent.hero, secondaryButtonText: e.target.value },
                        })
                        setHasUnsavedChanges(true)
                      }}
                      style={{ flex: 1, padding: "8px 10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                      placeholder="Button Text"
                    />
                    <input
                      type="text"
                      value={homepageContent?.hero?.secondaryButtonLink || "/imagine"}
                      onChange={(e) => {
                        setHomepageContent({
                          ...homepageContent,
                          hero: { ...homepageContent.hero, secondaryButtonLink: e.target.value },
                        })
                        setHasUnsavedChanges(true)
                      }}
                      style={{ flex: 1, padding: "8px 10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                      placeholder="Link URL"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Marquee Strip Phrases */}
          <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "24px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <div>
                <h3 style={{ fontSize: "16px", fontWeight: "600", color: "#111827", margin: 0 }}>
                  Marquee Strip Phrases
                </h3>
                <span style={{ fontSize: "13px", color: "#6B7280" }}>
                  Atmospheric craftsmanship keywords scrolling continuously across the home feed.
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  const phrases = homepageContent?.marquee || []
                  setHomepageContent({ ...homepageContent, marquee: [...phrases, "New Atmospheric Motif"] })
                  setHasUnsavedChanges(true)
                }}
                style={{ padding: "6px 14px", background: "#F3F4F6", border: "1px solid #D1D5DB", borderRadius: "6px", fontSize: "13px", cursor: "pointer" }}
              >
                + Add Phrase
              </button>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
              {(homepageContent?.marquee || []).map((phrase: string, idx: number) => (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    background: "#F9FAFB",
                    border: "1px solid #E5E7EB",
                    padding: "6px 12px",
                    borderRadius: "20px",
                  }}
                >
                  <input
                    type="text"
                    value={phrase}
                    onChange={(e) => {
                      const updated = [...(homepageContent?.marquee || [])]
                      updated[idx] = e.target.value
                      setHomepageContent({ ...homepageContent, marquee: updated })
                      setHasUnsavedChanges(true)
                    }}
                    style={{ border: "none", background: "transparent", fontSize: "13px", color: "#111827", outline: "none" }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const updated = (homepageContent?.marquee || []).filter((_: any, i: number) => i !== idx)
                      setHomepageContent({ ...homepageContent, marquee: updated })
                      setHasUnsavedChanges(true)
                    }}
                    style={{ border: "none", background: "none", color: "#EF4444", cursor: "pointer", fontWeight: "bold" }}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* About Narrative Strip */}
          <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "24px" }}>
            <h3 style={{ fontSize: "16px", fontWeight: "600", color: "#111827", margin: "0 0 12px" }}>
              About Studio Statement Strip
            </h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                  Section Heading
                </label>
                <input
                  type="text"
                  value={homepageContent?.aboutStrip?.heading || ""}
                  onChange={(e) => {
                    setHomepageContent({
                      ...homepageContent,
                      aboutStrip: { ...homepageContent.aboutStrip, heading: e.target.value },
                    })
                    setHasUnsavedChanges(true)
                  }}
                  style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px" }}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                  Narrative Body
                </label>
                <textarea
                  rows={4}
                  value={homepageContent?.aboutStrip?.body || ""}
                  onChange={(e) => {
                    setHomepageContent({
                      ...homepageContent,
                      aboutStrip: { ...homepageContent.aboutStrip, body: e.target.value },
                    })
                    setHasUnsavedChanges(true)
                  }}
                  style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px", lineHeight: "1.5" }}
                />
              </div>
            </div>
          </div>

          {/* How It Works (4 Steps) */}
          <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "24px" }}>
            <h3 style={{ fontSize: "16px", fontWeight: "600", color: "#111827", margin: "0 0 16px" }}>
              "How It Works" 4-Step Process
            </h3>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "16px" }}>
              {(homepageContent?.howItWorks || []).map((step: any, idx: number) => (
                <div key={idx} style={{ background: "#F9FAFB", border: "1px solid #E5E7EB", borderRadius: "8px", padding: "16px" }}>
                  <div style={{ fontSize: "12px", fontWeight: "700", color: "#D48B38", marginBottom: "8px" }}>
                    STEP {step.step}
                  </div>
                  <input
                    type="text"
                    value={step.title}
                    onChange={(e) => {
                      const updated = [...(homepageContent?.howItWorks || [])]
                      updated[idx] = { ...step, title: e.target.value }
                      setHomepageContent({ ...homepageContent, howItWorks: updated })
                      setHasUnsavedChanges(true)
                    }}
                    style={{ width: "100%", padding: "8px", borderRadius: "4px", border: "1px solid #D1D5DB", fontSize: "13px", fontWeight: "600", marginBottom: "8px" }}
                  />
                  <textarea
                    rows={3}
                    value={step.desc}
                    onChange={(e) => {
                      const updated = [...(homepageContent?.howItWorks || [])]
                      updated[idx] = { ...step, desc: e.target.value }
                      setHomepageContent({ ...homepageContent, howItWorks: updated })
                      setHasUnsavedChanges(true)
                    }}
                    style={{ width: "100%", padding: "8px", borderRadius: "4px", border: "1px solid #D1D5DB", fontSize: "12px", lineHeight: "1.4" }}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Sticky Save Bar */}
          <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px" }}>
            <button
              type="button"
              onClick={handleSaveHomepage}
              disabled={saving}
              style={{
                padding: "12px 28px",
                background: "#0F4C5C",
                color: "#FFFFFF",
                border: "none",
                borderRadius: "6px",
                fontSize: "14px",
                fontWeight: "600",
                cursor: saving ? "not-allowed" : "pointer",
                opacity: saving ? 0.7 : 1,
              }}
            >
              {saving ? "Saving Changes..." : "Save Homepage Content"}
            </button>
          </div>
        </div>
      )}

      {/* =========================================================
          SUB-TAB 2: PAGES & POLICIES (WITH 10-VERSIONS RESTORE)
          ========================================================= */}
      {subTab === "pages" && (
        <div style={{ display: "grid", gridTemplateColumns: "280px 1fr", gap: "24px" }}>
          {/* Left: Page Selector */}
          <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "16px" }}>
            <h3 style={{ fontSize: "14px", fontWeight: "600", color: "#111827", margin: "0 0 12px", padding: "0 8px" }}>
              Core Studio Pages
            </h3>
            <div style={{ display: "flex", flexDirection: "column", gap: "4px" }}>
              {pages.map((p) => {
                const isSelected = selectedPageSlug === p.slug
                return (
                  <button
                    key={p.slug}
                    onClick={() => fetchSinglePage(p.slug)}
                    style={{
                      textAlign: "left",
                      padding: "10px 12px",
                      borderRadius: "6px",
                      border: "none",
                      background: isSelected ? "rgba(15, 76, 92, 0.08)" : "transparent",
                      color: isSelected ? "#0F4C5C" : "#374151",
                      fontWeight: isSelected ? "600" : "400",
                      cursor: "pointer",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      fontSize: "13px",
                    }}
                  >
                    <span>{p.title}</span>
                    <span style={{ fontSize: "11px", color: p.isPublished ? "#10B981" : "#9CA3AF" }}>
                      {p.isPublished ? "● Live" : "○ Draft"}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Right: Active Page Editor & Version History */}
          <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
            {activePage ? (
              <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "24px" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                  <div>
                    <h3 style={{ fontSize: "18px", fontWeight: "600", color: "#0F4C5C", margin: "0 0 4px" }}>
                      Editing: {activePage.title}
                    </h3>
                    <span style={{ fontSize: "12px", color: "#6B7280" }}>
                      URL: /{activePage.slug} &nbsp;•&nbsp; Last updated: {new Date(activePage.updatedAt).toLocaleDateString()}
                    </span>
                  </div>

                  <div style={{ display: "flex", gap: "10px" }}>
                    <button
                      type="button"
                      onClick={() => setVersionHistoryOpen(!versionHistoryOpen)}
                      style={{
                        padding: "8px 14px",
                        background: "#F3F4F6",
                        border: "1px solid #D1D5DB",
                        borderRadius: "6px",
                        fontSize: "13px",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                      }}
                    >
                      🕒 Version History ({activePage.versions?.length || 0})
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSavePage(true)}
                      disabled={saving}
                      style={{
                        padding: "8px 18px",
                        background: "#0F4C5C",
                        color: "#FFFFFF",
                        border: "none",
                        borderRadius: "6px",
                        fontSize: "13px",
                        fontWeight: "600",
                        cursor: saving ? "not-allowed" : "pointer",
                      }}
                    >
                      {saving ? "Saving..." : "Save & Publish"}
                    </button>
                  </div>
                </div>

                {/* Version History Drawer */}
                {versionHistoryOpen && (
                  <div
                    style={{
                      background: "#F9FAFB",
                      border: "1px solid #D1D5DB",
                      borderRadius: "8px",
                      padding: "16px",
                      marginBottom: "20px",
                    }}
                  >
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
                      <span style={{ fontSize: "13px", fontWeight: "600", color: "#111827" }}>
                        Last 10 Saved Versions (One-Click Restore)
                      </span>
                      <button
                        type="button"
                        onClick={() => setVersionHistoryOpen(false)}
                        style={{ border: "none", background: "none", cursor: "pointer", fontSize: "14px", color: "#6B7280" }}
                      >
                        ✕ Close
                      </button>
                    </div>

                    {(!activePage.versions || activePage.versions.length === 0) ? (
                      <p style={{ fontSize: "13px", color: "#6B7280", margin: 0 }}>
                        No older versions logged yet. Every save automatically records a permanent snapshot.
                      </p>
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: "8px", maxHeight: "240px", overflowY: "auto" }}>
                        {activePage.versions.map((ver) => (
                          <div
                            key={ver.id}
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              background: "#FFFFFF",
                              border: "1px solid #E5E7EB",
                              padding: "10px 14px",
                              borderRadius: "6px",
                              fontSize: "13px",
                            }}
                          >
                            <div>
                              <strong>Version #{ver.version}</strong> &nbsp;•&nbsp;
                              <span style={{ color: "#6B7280" }}>
                                {new Date(ver.createdAt).toLocaleString()} by {ver.authorName || "Studio Admin"}
                              </span>
                              {ver.changeNote && (
                                <div style={{ fontSize: "12px", color: "#4B5563", marginTop: "2px" }}>
                                  Note: {ver.changeNote}
                                </div>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRestoreVersion(ver.id, ver.version)}
                              style={{
                                padding: "4px 10px",
                                background: "rgba(212, 139, 56, 0.15)",
                                color: "#B45309",
                                border: "1px solid #F59E0B",
                                borderRadius: "4px",
                                fontSize: "12px",
                                fontWeight: "600",
                                cursor: "pointer",
                              }}
                            >
                              ↺ Restore This
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Page Fields */}
                <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                      Page Title
                    </label>
                    <input
                      type="text"
                      value={activePage.title}
                      onChange={(e) => {
                        setActivePage({ ...activePage, title: e.target.value })
                        setHasUnsavedChanges(true)
                      }}
                      style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px" }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                      Subtitle / Eyebrow Header
                    </label>
                    <input
                      type="text"
                      value={activePage.content?.subtitle || ""}
                      onChange={(e) => {
                        setActivePage({
                          ...activePage,
                          content: { ...activePage.content, subtitle: e.target.value },
                        })
                        setHasUnsavedChanges(true)
                      }}
                      placeholder="e.g. Crafted in Kala Ghoda, Mumbai"
                      style={{ width: "100%", padding: "10px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px" }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                      Main Content Body (Supports Markdown / Formatted Text)
                    </label>
                    <textarea
                      rows={12}
                      value={activePage.content?.body || (typeof activePage.content === "string" ? activePage.content : "")}
                      onChange={(e) => {
                        setActivePage({
                          ...activePage,
                          content: { ...activePage.content, body: e.target.value },
                        })
                        setHasUnsavedChanges(true)
                      }}
                      style={{
                        width: "100%",
                        padding: "12px",
                        borderRadius: "6px",
                        border: "1px solid #D1D5DB",
                        fontSize: "13px",
                        fontFamily: "monospace",
                        lineHeight: "1.6",
                      }}
                    />
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                        SEO Meta Title
                      </label>
                      <input
                        type="text"
                        value={activePage.metaTitle || ""}
                        onChange={(e) => {
                          setActivePage({ ...activePage, metaTitle: e.target.value })
                          setHasUnsavedChanges(true)
                        }}
                        placeholder="House of Mehrang | Luxury Wallpapers"
                        style={{ width: "100%", padding: "8px 10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                      />
                    </div>
                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                        SEO Meta Description
                      </label>
                      <input
                        type="text"
                        value={activePage.metaDesc || ""}
                        onChange={(e) => {
                          setActivePage({ ...activePage, metaDesc: e.target.value })
                          setHasUnsavedChanges(true)
                        }}
                        placeholder="Discover bespoke handcrafted wall coverings..."
                        style={{ width: "100%", padding: "8px 10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div style={{ padding: "48px", textAlign: "center", color: "#6B7280" }}>
                Select a page from the left to start editing.
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================
          SUB-TAB 3: BLOG & JOURNAL CMS
          ========================================================= */}
      {subTab === "blog" && (
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "16px", flexWrap: "wrap" }}>
            <div style={{ display: "flex", gap: "12px", flex: 1, minWidth: "260px" }}>
              <input
                type="text"
                placeholder="Search articles by title or keyword..."
                value={blogSearch}
                onChange={(e) => setBlogSearch(e.target.value)}
                style={{ flex: 1, padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
              />
              <select
                value={blogCategoryFilter}
                onChange={(e) => setBlogCategoryFilter(e.target.value)}
                style={{ padding: "8px 12px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
              >
                <option value="all">All Categories</option>
                <option value="Design Notes">Design Notes</option>
                <option value="Materials">Materials</option>
                <option value="Colour Stories">Colour Stories</option>
                <option value="Interiors">Interiors</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleOpenNewPost}
              style={{
                padding: "9px 18px",
                background: "#0F4C5C",
                color: "#FFFFFF",
                border: "none",
                borderRadius: "6px",
                fontSize: "13px",
                fontWeight: "600",
                cursor: "pointer",
              }}
            >
              + Write New Article
            </button>
          </div>

          {/* Posts Grid */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: "20px" }}>
            {blogPosts
              .filter((p) => {
                const matchQuery = !blogSearch || p.title.toLowerCase().includes(blogSearch.toLowerCase())
                const matchCategory = blogCategoryFilter === "all" || p.category === blogCategoryFilter
                return matchQuery && matchCategory
              })
              .map((post) => (
                <div
                  key={post.id}
                  style={{
                    background: "#FFFFFF",
                    borderRadius: "10px",
                    border: "1px solid #E5E7EB",
                    overflow: "hidden",
                    display: "flex",
                    flexDirection: "column",
                  }}
                >
                  <div style={{ height: "160px", background: "#F3F4F6", position: "relative" }}>
                    <img
                      src={`${A}/${post.coverImage || "45774.png"}`}
                      alt={post.title}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                    <span
                      style={{
                        position: "absolute",
                        top: "12px",
                        right: "12px",
                        padding: "4px 10px",
                        borderRadius: "12px",
                        fontSize: "11px",
                        fontWeight: "600",
                        background:
                          post.status === "PUBLISHED"
                            ? "#D1FAE5"
                            : post.status === "SCHEDULED"
                            ? "#DBEAFE"
                            : "#F3F4F6",
                        color:
                          post.status === "PUBLISHED"
                            ? "#065F46"
                            : post.status === "SCHEDULED"
                            ? "#1E40AF"
                            : "#4B5563",
                      }}
                    >
                      {post.status}
                    </span>
                  </div>

                  <div style={{ padding: "16px", flex: 1, display: "flex", flexDirection: "column" }}>
                    <span style={{ fontSize: "11px", fontWeight: "700", color: "#D48B38", textTransform: "uppercase", marginBottom: "6px" }}>
                      {post.category}
                    </span>
                    <h4 style={{ fontSize: "16px", fontWeight: "600", color: "#111827", margin: "0 0 8px", lineHeight: "1.3" }}>
                      {post.title}
                    </h4>
                    <p style={{ fontSize: "13px", color: "#6B7280", margin: "0 0 16px", lineHeight: "1.4", flex: 1 }}>
                      {post.excerpt?.slice(0, 110)}...
                    </p>

                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid #F3F4F6", paddingTop: "12px" }}>
                      <span style={{ fontSize: "12px", color: "#9CA3AF" }}>
                        👁️ {post.views} views
                      </span>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <button
                          type="button"
                          onClick={() => handleOpenEditPost(post)}
                          style={{ padding: "6px 12px", background: "#F3F4F6", border: "none", borderRadius: "4px", fontSize: "12px", cursor: "pointer" }}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePost(post)}
                          style={{ padding: "6px 12px", background: "none", border: "1px solid #FCA5A5", color: "#EF4444", borderRadius: "4px", fontSize: "12px", cursor: "pointer" }}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
          </div>

          {/* New / Edit Blog Modal */}
          {isBlogModalOpen && (
            <div
              style={{
                position: "fixed",
                inset: 0,
                background: "rgba(0,0,0,0.5)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 9999,
                padding: "20px",
              }}
            >
              <div
                style={{
                  background: "#FFFFFF",
                  borderRadius: "12px",
                  maxWidth: "720px",
                  width: "100%",
                  maxHeight: "90vh",
                  overflowY: "auto",
                  padding: "28px",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                  <h3 style={{ fontSize: "18px", fontWeight: "600", color: "#0F4C5C", margin: 0 }}>
                    {editingPost ? "Edit Journal Article" : "Compose New Journal Article"}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsBlogModalOpen(false)}
                    style={{ border: "none", background: "none", fontSize: "18px", cursor: "pointer", color: "#6B7280" }}
                  >
                    ✕
                  </button>
                </div>

                <form onSubmit={handleSavePost} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                      Article Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={postFormData.title}
                      onChange={(e) => setPostFormData({ ...postFormData, title: e.target.value })}
                      style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "14px" }}
                    />
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                        Category
                      </label>
                      <select
                        value={postFormData.category}
                        onChange={(e) => setPostFormData({ ...postFormData, category: e.target.value })}
                        style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                      >
                        <option value="Design Notes">Design Notes</option>
                        <option value="Materials">Materials</option>
                        <option value="Colour Stories">Colour Stories</option>
                        <option value="Interiors">Interiors</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                        Status
                      </label>
                      <select
                        value={postFormData.status}
                        onChange={(e) => setPostFormData({ ...postFormData, status: e.target.value })}
                        style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                      >
                        <option value="PUBLISHED">Published (Live)</option>
                        <option value="DRAFT">Draft</option>
                        <option value="SCHEDULED">Scheduled</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                      Cover Image (Asset from Media Library)
                    </label>
                    <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
                      <img
                        src={`${A}/${postFormData.coverImage}`}
                        alt="Cover preview"
                        style={{ width: "64px", height: "48px", objectFit: "cover", borderRadius: "4px", border: "1px solid #D1D5DB" }}
                      />
                      <select
                        value={postFormData.coverImage}
                        onChange={(e) => setPostFormData({ ...postFormData, coverImage: e.target.value })}
                        style={{ flex: 1, padding: "8px 10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                      >
                        {availableImages.map((img) => (
                          <option key={img} value={img}>{img}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                      Short Summary / Excerpt
                    </label>
                    <textarea
                      rows={2}
                      value={postFormData.excerpt}
                      onChange={(e) => setPostFormData({ ...postFormData, excerpt: e.target.value })}
                      placeholder="A short engaging teaser for journal cards..."
                      style={{ width: "100%", padding: "8px 10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "12px", fontWeight: "600", color: "#374151", marginBottom: "6px" }}>
                      Full Story Content (Markdown formatting)
                    </label>
                    <textarea
                      rows={8}
                      value={postFormData.content}
                      onChange={(e) => setPostFormData({ ...postFormData, content: e.target.value })}
                      placeholder="Write your article narrative here..."
                      style={{ width: "100%", padding: "10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px", lineHeight: "1.5" }}
                    />
                  </div>

                  <div style={{ display: "flex", justifyContent: "flex-end", gap: "12px", marginTop: "12px" }}>
                    <button
                      type="button"
                      onClick={() => setIsBlogModalOpen(false)}
                      style={{ padding: "8px 16px", background: "#F3F4F6", border: "none", borderRadius: "6px", fontSize: "13px", cursor: "pointer" }}
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      style={{
                        padding: "8px 20px",
                        background: "#0F4C5C",
                        color: "#FFFFFF",
                        border: "none",
                        borderRadius: "6px",
                        fontSize: "13px",
                        fontWeight: "600",
                        cursor: saving ? "not-allowed" : "pointer",
                      }}
                    >
                      {saving ? "Saving..." : "Save Article"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =========================================================
          SUB-TAB 4: FAQS & REVIEWS/TESTIMONIALS
          ========================================================= */}
      {subTab === "faqs" && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px" }}>
          {/* FAQs Column */}
          <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "20px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <h3 style={{ fontSize: "16px", fontWeight: "600", color: "#0F4C5C", margin: 0 }}>
                Frequently Asked Questions ({faqs.length})
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingFaq(null)
                  setFaqForm({ question: "", answer: "", category: "General", order: faqs.length + 1, isActive: true })
                  setIsFaqModalOpen(true)
                }}
                style={{ padding: "6px 12px", background: "#0F4C5C", color: "#FFFFFF", border: "none", borderRadius: "4px", fontSize: "12px", cursor: "pointer" }}
              >
                + Add FAQ
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {faqs.map((f) => (
                <div key={f.id} style={{ border: "1px solid #E5E7EB", borderRadius: "8px", padding: "12px", background: "#F9FAFB" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "6px" }}>
                    <strong style={{ fontSize: "13px", color: "#111827" }}>{f.question}</strong>
                    <div style={{ display: "flex", gap: "6px" }}>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingFaq(f)
                          setFaqForm({ question: f.question, answer: f.answer, category: f.category, order: f.order, isActive: f.isActive })
                          setIsFaqModalOpen(true)
                        }}
                        style={{ border: "none", background: "none", color: "#0F4C5C", fontSize: "11px", cursor: "pointer" }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteFaq(f)}
                        style={{ border: "none", background: "none", color: "#EF4444", fontSize: "11px", cursor: "pointer" }}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                  <p style={{ fontSize: "12px", color: "#6B7280", margin: 0, lineHeight: "1.4" }}>{f.answer}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Testimonials Column */}
          <div style={{ background: "#FFFFFF", borderRadius: "12px", border: "1px solid #E5E7EB", padding: "20px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
              <h3 style={{ fontSize: "16px", fontWeight: "600", color: "#0F4C5C", margin: 0 }}>
                Testimonials & Reviews ({testimonials.length})
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingTestimonial(null)
                  setTestimonialForm({ quote: "", author: "", role: "Interior Architect", city: "Mumbai", rating: 5, isFeatured: true })
                  setIsTestimonialModalOpen(true)
                }}
                style={{ padding: "6px 12px", background: "#0F4C5C", color: "#FFFFFF", border: "none", borderRadius: "4px", fontSize: "12px", cursor: "pointer" }}
              >
                + Add Review
              </button>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              {testimonials.map((t) => (
                <div key={t.id} style={{ border: "1px solid #E5E7EB", borderRadius: "8px", padding: "12px", background: "#F9FAFB" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "6px" }}>
                    <div>
                      <span style={{ color: "#D48B38", fontSize: "12px" }}>{"★".repeat(t.rating)}</span>
                      <strong style={{ fontSize: "13px", color: "#111827", marginLeft: "8px" }}>{t.author}</strong>
                      <span style={{ fontSize: "11px", color: "#6B7280" }}> ({t.role || t.city})</span>
                    </div>
                    <div style={{ display: "flex", gap: "6px" }}>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingTestimonial(t)
                          setTestimonialForm({ quote: t.quote, author: t.author, role: t.role || "", city: t.city || "", rating: t.rating, isFeatured: t.isFeatured })
                          setIsTestimonialModalOpen(true)
                        }}
                        style={{ border: "none", background: "none", color: "#0F4C5C", fontSize: "11px", cursor: "pointer" }}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteTestimonial(t)}
                        style={{ border: "none", background: "none", color: "#EF4444", fontSize: "11px", cursor: "pointer" }}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                  <p style={{ fontSize: "12px", color: "#4B5563", margin: 0, fontStyle: "italic", lineHeight: "1.4" }}>
                    "{t.quote}"
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Add/Edit FAQ Modal */}
          {isFaqModalOpen && (
            <div
              style={{
                position: "fixed",
                inset: 0,
                background: "rgba(0,0,0,0.5)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 9999,
                padding: "20px",
              }}
            >
              <div style={{ background: "#FFFFFF", borderRadius: "10px", width: "100%", maxWidth: "500px", padding: "24px" }}>
                <h4 style={{ margin: "0 0 16px", color: "#0F4C5C" }}>{editingFaq ? "Edit FAQ" : "New Question"}</h4>
                <form onSubmit={handleSaveFaq} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  <input
                    type="text"
                    required
                    placeholder="Question"
                    value={faqForm.question}
                    onChange={(e) => setFaqForm({ ...faqForm, question: e.target.value })}
                    style={{ padding: "8px 10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                  />
                  <textarea
                    rows={4}
                    required
                    placeholder="Answer"
                    value={faqForm.answer}
                    onChange={(e) => setFaqForm({ ...faqForm, answer: e.target.value })}
                    style={{ padding: "8px 10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                  />
                  <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "8px" }}>
                    <button type="button" onClick={() => setIsFaqModalOpen(false)} style={{ padding: "6px 12px", background: "#F3F4F6", border: "none", borderRadius: "4px" }}>
                      Cancel
                    </button>
                    <button type="submit" style={{ padding: "6px 16px", background: "#0F4C5C", color: "#FFF", border: "none", borderRadius: "4px" }}>
                      Save
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Add/Edit Testimonial Modal */}
          {isTestimonialModalOpen && (
            <div
              style={{
                position: "fixed",
                inset: 0,
                background: "rgba(0,0,0,0.5)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 9999,
                padding: "20px",
              }}
            >
              <div style={{ background: "#FFFFFF", borderRadius: "10px", width: "100%", maxWidth: "500px", padding: "24px" }}>
                <h4 style={{ margin: "0 0 16px", color: "#0F4C5C" }}>{editingTestimonial ? "Edit Review" : "New Testimonial"}</h4>
                <form onSubmit={handleSaveTestimonial} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  <input
                    type="text"
                    required
                    placeholder="Author Name (e.g. Priyanjali S.)"
                    value={testimonialForm.author}
                    onChange={(e) => setTestimonialForm({ ...testimonialForm, author: e.target.value })}
                    style={{ padding: "8px 10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                  />
                  <input
                    type="text"
                    placeholder="Design Firm / Role (e.g. Principal Architect, Studio 9)"
                    value={testimonialForm.role}
                    onChange={(e) => setTestimonialForm({ ...testimonialForm, role: e.target.value })}
                    style={{ padding: "8px 10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                  />
                  <textarea
                    rows={4}
                    required
                    placeholder="Testimonial Quote"
                    value={testimonialForm.quote}
                    onChange={(e) => setTestimonialForm({ ...testimonialForm, quote: e.target.value })}
                    style={{ padding: "8px 10px", borderRadius: "6px", border: "1px solid #D1D5DB", fontSize: "13px" }}
                  />
                  <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px", marginTop: "8px" }}>
                    <button type="button" onClick={() => setIsTestimonialModalOpen(false)} style={{ padding: "6px 12px", background: "#F3F4F6", border: "none", borderRadius: "4px" }}>
                      Cancel
                    </button>
                    <button type="submit" style={{ padding: "6px 16px", background: "#0F4C5C", color: "#FFF", border: "none", borderRadius: "4px" }}>
                      Save
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
