import { useEffect, useRef, useState } from "react"
import { Link } from "react-router"
import BestSellersCarousel from "./BestSellersCarousel"
import { Header, WHATSAPP_URL } from "./SiteLayout"
import { A, products, type Product } from "./site-data"

// 2. Yellow running strip configuration items
export const RUNNING_STRIP_ITEMS = [
  { text: "Made for real homes", separator: "M_MARK" },
  { text: "Curated in Mumbai", separator: "DIAMOND" },
  { text: "Colour with character", separator: "M_MARK" },
  { text: "Pattern with purpose", separator: "DIAMOND" },
]

// 3. Category scroll section configuration
const HOME_CATEGORIES = [
  {
    name: "Wallpapers",
    image: "8aa54.webp",
    description: "Pattern, colour and illustration made for expressive walls.",
    to: "/wallpapers",
    bg: "#2A3638",
  },
  {
    name: "Upholstery",
    image: "f8d45.webp",
    description: "Textiles selected to bring comfort and character together.",
    to: "/fabrics",
    bg: "#322E2B",
  },
  {
    name: "Cushion Covers",
    image: "03200.webp",
    description: "Small pieces with generous colour, texture and personality.",
    to: "/fabrics",
    bg: "#2E333A",
  },
  {
    name: "Curtains",
    image: "3bd24.webp",
    description: "Light, framed beautifully.",
    to: "/fabrics",
    bg: "#333735",
  },
]

// 1. About section cards
const ABOUT_CARDS = [
  {
    image: "557a5.png",
    title: "30 years of industry experience",
    description:
      "Decades of deep manufacturing craft and wall finishing expertise.",
    detail:
      "Mastering the balance of tactile material grain, pigment longevity, and architectural surface longevity.",
  },
  {
    image: "88bb3.png",
    title: "Made in Bharat",
    description: "Rooted in Mumbai with pride in indigenous craftsmanship.",
    detail:
      "Celebrating regional artisan techniques, hand-drawn motifs, and sustainably sourced natural fibres.",
  },
  {
    image: "ba47b.png",
    title: "Curated by designers",
    description:
      "Created in collaboration with seasoned spatial and surface stylists.",
    detail:
      "Every palette and scale is calibrated to harmonize effortlessly with diverse room dimensions and changing daylight.",
  },
]

// 6. Shop the entire room hotspot items
const ROOM_HOTSPOTS = [
  {
    x: 24,
    y: 35,
    productIndex: 0, // Veil of Spring
  },
  {
    x: 56,
    y: 56,
    productIndex: 1, // Lavender Hush
  },
  {
    x: 80,
    y: 28,
    productIndex: 2, // Soft Unfurl
  },
  {
    x: 42,
    y: 74,
    productIndex: 6, // Sweet Escape
  },
]

// 7. Instagram Reels configuration
const INSTAGRAM_REELS = [
  {
    video: "/assets/instagram/reel-1.mp4",
    poster: `${A}/03200.webp`,
    url: "https://www.instagram.com/houseofmehrang",
  },
  {
    video: "/assets/instagram/reel-2.mp4",
    poster: `${A}/3bd24.webp`,
    url: "https://www.instagram.com/houseofmehrang",
  },
  {
    video: "/assets/instagram/reel-3.mp4",
    poster: `${A}/f8d45.webp`,
    url: "https://www.instagram.com/houseofmehrang",
  },
]

// --- SUBCOMPONENTS ---

// 2. Yellow Running Strip Component
function RunningStrip() {
  const repeated = [
    ...RUNNING_STRIP_ITEMS,
    ...RUNNING_STRIP_ITEMS,
    ...RUNNING_STRIP_ITEMS,
    ...RUNNING_STRIP_ITEMS,
  ]

  return (
    <div
      className="running-strip"
      role="region"
      aria-label="Brand highlight banner"
    >
      <div className="running-strip-track">
        {repeated.map((item, idx) => (
          <div className="running-strip-item" key={idx}>
            <span>{item.text}</span>
            {item.separator === "M_MARK" ? (
              <span className="running-strip-m-mark" aria-hidden="true">
                M
              </span>
            ) : (
              <span className="running-strip-diamond" aria-hidden="true">
                ◆
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

// 6. Shop the Entire Room with Hotspots
function ShopTheEntireRoom() {
  const [activeHotspot, setActiveHotspot] = useState<number | null>(0)
  const roomProductList: Product[] = ROOM_HOTSPOTS.map(
    (h) => products[h.productIndex] || products[0],
  )
  const activeProduct =
    activeHotspot !== null ? roomProductList[activeHotspot] : null

  return (
    <section className="home-shop-entire-room wrap">
      <div className="split-heading">
        <div>
          <span className="eyebrow">SHOP THE ENTIRE ROOM</span>
          <h2>See it together. Make it yours.</h2>
        </div>
        <p className="room-section-lede">
          Step inside complete spaces where wallpaper, fabrics and finishing
          details are curated to live beautifully together.
        </p>
      </div>

      <div className="room-hotspot-container">
        <div className="room-hotspot-stage">
          <img
            src={`${A}/8aa54.png`}
            alt="A calm beginning - House of Mehrang complete room set"
            className="room-hotspot-image"
          />

          {ROOM_HOTSPOTS.map((hotspot, idx) => (
            <button
              key={idx}
              type="button"
              className={`room-hotspot-pin ${activeHotspot === idx ? "active" : ""}`}
              style={{ left: `${hotspot.x}%`, top: `${hotspot.y}%` }}
              onClick={() =>
                setActiveHotspot(activeHotspot === idx ? null : idx)
              }
              onMouseEnter={() => setActiveHotspot(idx)}
              aria-label={`Hotspot ${idx + 1}: ${roomProductList[idx]?.name || "Product"}`}
            >
              <span>{idx + 1}</span>
            </button>
          ))}

          {/* Floating Product Card (Desktop) */}
          {activeProduct && (
            <div
              className="room-hotspot-card desktop-only"
              style={{
                left: `clamp(16px, ${ROOM_HOTSPOTS[activeHotspot ?? 0].x + 3}%, calc(100% - 300px))`,
                top: `clamp(16px, ${ROOM_HOTSPOTS[activeHotspot ?? 0].y - 5}%, calc(100% - 150px))`,
              }}
            >
              <div className="hotspot-card-thumb">
                <img src={`${A}/${activeProduct.image}`} alt="" />
              </div>
              <div className="hotspot-card-info">
                <span className="hotspot-card-collection">
                  {activeProduct.collection} Collection
                </span>
                <strong className="hotspot-card-name">
                  {activeProduct.name}
                </strong>
                <span className="hotspot-card-price">
                  ₹{activeProduct.price} / sample
                </span>
                <Link
                  className="hotspot-card-btn"
                  to={`/wallpapers/${activeProduct.slug}`}
                >
                  Add to cart
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Product Card for Mobile (Shown below stage) */}
        {activeProduct && (
          <div className="room-hotspot-card-mobile mobile-only">
            <div className="hotspot-card-thumb">
              <img src={`${A}/${activeProduct.image}`} alt="" />
            </div>
            <div className="hotspot-card-info">
              <span className="hotspot-card-collection">
                Hotspot {(activeHotspot ?? 0) + 1} · {activeProduct.collection}{" "}
                Collection
              </span>
              <strong className="hotspot-card-name">{activeProduct.name}</strong>
              <span className="hotspot-card-price">
                ₹{activeProduct.price} / sample
              </span>
              <Link
                className="hotspot-card-btn"
                to={`/wallpapers/${activeProduct.slug}`}
              >
                Add to cart
              </Link>
            </div>
          </div>
        )}
      </div>

      <div className="room-more-cta">
        <Link className="pill outline" to="/shop-the-room">
          Explore more room sets
        </Link>
      </div>
    </section>
  )
}

// 7. Instagram Reels Section Component
function InstagramReels() {
  const containerRef = useRef<HTMLDivElement>(null)
  const videosRef = useRef<Array<HTMLVideoElement | null>>([])

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          videosRef.current.forEach((video) => {
            if (!video) return
            if (entry.isIntersecting) {
              const playPromise = video.play()
              if (playPromise !== undefined) {
                playPromise.catch(() => {
                  // Fallback: poster remains visible if video fails
                })
              }
            } else {
              video.pause()
            }
          })
        })
      },
      { threshold: 0.4 },
    )

    if (containerRef.current) {
      observer.observe(containerRef.current)
    }

    return () => observer.disconnect()
  }, [])

  return (
    <section className="home-instagram wrap" ref={containerRef}>
      <div className="instagram-heading">
        <div>
          <h2>Follow us on Instagram</h2>
          <p>@houseofmehrang</p>
        </div>
        <a
          className="pill outline"
          href="https://www.instagram.com/houseofmehrang"
          target="_blank"
          rel="noreferrer"
        >
          Follow
        </a>
      </div>
      <div className="instagram-reels">
        {INSTAGRAM_REELS.map((reel, index) => (
          <a
            href={reel.url}
            target="_blank"
            rel="noreferrer"
            key={index}
            className="instagram-reel-link"
          >
            <video
              ref={(el) => {
                videosRef.current[index] = el
              }}
              src={reel.video}
              poster={reel.poster}
              muted
              loop
              playsInline
              preload="metadata"
              aria-label={`House of Mehrang Instagram reel ${index + 1}`}
            />
            <img src={`${A}/52cb3.svg`} alt="" aria-hidden="true" />
          </a>
        ))}
      </div>
    </section>
  )
}

// --- MAIN HOME PAGE COMPONENT ---
export default function HomePage() {
  const aboutSectionRef = useRef<HTMLElement>(null)
  const categoryStackRef = useRef<HTMLDivElement>(null)
  const [activeTab, setActiveTab] = useState(0)
  const [scrollProgress, setScrollProgress] = useState(0)
  const [aboutVisible, setAboutVisible] = useState(false)

  // Preload all 4 category room photos on initial mount
  useEffect(() => {
    HOME_CATEGORIES.forEach((cat) => {
      const img = new Image()
      img.src = `${A}/${cat.image}`
    })
  }, [])

  // Fade-up observer for About section
  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setAboutVisible(true)
          observer.disconnect()
        }
      },
      { threshold: 0.15 },
    )

    if (aboutSectionRef.current) {
      observer.observe(aboutSectionRef.current)
    }

    return () => observer.disconnect()
  }, [])

  // Pure requestAnimationFrame scroll handler for Category Swipe-Up Stack
  useEffect(() => {
    let ticking = false

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          if (categoryStackRef.current) {
            const rect = categoryStackRef.current.getBoundingClientRect()
            const totalScroll =
              categoryStackRef.current.offsetHeight - window.innerHeight
            if (totalScroll > 0) {
              const scrolled = -rect.top
              const progress = Math.max(0, Math.min(1, scrolled / totalScroll))
              setScrollProgress(progress)
              const tab = Math.min(3, Math.floor(progress * 3.01))
              setActiveTab(tab)
            }
          }
          ticking = false
        })
        ticking = true
      }
    }

    window.addEventListener("scroll", handleScroll, { passive: true })
    handleScroll()
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  const scrollToCategory = (targetIndex: number) => {
    if (!categoryStackRef.current) return
    const rect = categoryStackRef.current.getBoundingClientRect()
    const totalScroll =
      categoryStackRef.current.offsetHeight - window.innerHeight
    const targetScroll =
      window.scrollY + rect.top + (targetIndex / 3) * totalScroll
    window.scrollTo({ top: targetScroll, behavior: "smooth" })
  }

  // Calculate panel translateY, scale, and brightness values for swipe-up stack
  const getPanelTransform = (index: number) => {
    if (index === 0) {
      // Panel 0: base panel; scales and darkens as Panel 1 slides over it
      const p1 = Math.min(1, scrollProgress * 3)
      return {
        translateY: "0%",
        scale: 1 - 0.04 * p1,
        filter: `brightness(${1 - 0.28 * p1})`,
        zIndex: 1,
      }
    }

    // Panels 1, 2, 3: entering during their respective thirds
    const stepStart = (index - 1) / 3
    const stepProgress = Math.max(
      0,
      Math.min(1, (scrollProgress - stepStart) * 3),
    )
    const translateY = (1 - stepProgress) * 100

    // When the NEXT panel enters over this panel, scale down and darken
    let nextDimProgress = 0
    if (index < 3) {
      const nextStart = index / 3
      nextDimProgress = Math.max(
        0,
        Math.min(1, (scrollProgress - nextStart) * 3),
      )
    }

    return {
      translateY: `${translateY}%`,
      scale: 1 - 0.04 * nextDimProgress,
      filter: `brightness(${1 - 0.28 * nextDimProgress})`,
      zIndex: index + 1,
    }
  }

  return (
    <div className="home-shell">
      {/* 1. ANNOUNCEMENT BAR, HEADER, HERO VIDEO (Unchanged) */}
      <Header overlay />
      <section className="home-hero-full">
        <video
          className="home-hero-video"
          autoPlay
          muted
          loop
          playsInline
          poster={`${A}/8aa54.webp`}
        >
          <source src={`${A}/home-hero.mp4`} type="video/mp4" />
        </video>
        <div className="home-hero-overlay" />
        <div className="home-hero-content wrap">
          <h1>Walls with character. Spaces with soul.</h1>
          <p>
            Artisanal wall coverings and interior textiles designed in Mumbai,
            crafted for modern homes.
          </p>
          <a className="pill light-pill" href="#categories">
            Explore our wallpapers
          </a>
        </div>
      </section>

      {/* 2. ABOUT THE BRAND (Moved directly after hero) */}
      <section
        className={`home-about-section wrap fade-trigger ${aboutVisible ? "is-revealed" : ""}`}
        ref={aboutSectionRef}
      >
        <div className="home-about-header">
          <span className="eyebrow">MEET MEHRANG</span>
          <h2>About House of Mehrang</h2>
          <p className="lede">
            [Client to confirm] Crafted with intention and guided by three
            decades of tactile manufacturing craft, our surfaces are designed
            to elevate everyday domestic spaces. Rooted in Mumbai, each pattern
            and woven texture is curated to bring warmth, character, and an
            enduring sense of calm into the modern home.
          </p>
        </div>
        <div className="home-about-grid">
          {ABOUT_CARDS.map((card) => (
            <div className="home-about-card" key={card.title}>
              <div className="home-about-card-img-wrap">
                <img
                  src={`${A}/${card.image}`}
                  alt={card.title}
                  loading="lazy"
                />
              </div>
              <h3>{card.title}</h3>
              <p className="card-lede">{card.description}</p>
              <p className="card-detail">{card.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. YELLOW RUNNING STRIP */}
      <RunningStrip />

      {/* 4. "FROM THE HOUSE" LINE & CATEGORY SCROLL SECTION (Swipe-Up Stack) */}
      <div className="from-the-house-transition">
        <span className="accent-line">From the House</span>
        <a
          href="#categories"
          className="transition-arrow"
          aria-label="Scroll to categories"
        >
          ↓
        </a>
      </div>

      <section
        id="categories"
        className="category-scroll-stack"
        ref={categoryStackRef}
      >
        <div className="category-stack-sticky">
          {/* Pinned pill tab bar */}
          <div className="category-tabs-pinned wrap">
            <div
              className="category-tabs-bar"
              style={
                {
                  "--active-category": activeTab,
                } as React.CSSProperties
              }
            >
              {HOME_CATEGORIES.map((cat, idx) => (
                <button
                  key={cat.name}
                  type="button"
                  className={activeTab === idx ? "active" : ""}
                  onClick={() => scrollToCategory(idx)}
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>

          {/* 4 Pinned Swipe-Up Panels */}
          <div className="category-panels-stage">
            {HOME_CATEGORIES.map((cat, idx) => {
              const transform = getPanelTransform(idx)
              return (
                <div
                  key={cat.name}
                  className={`category-swipe-panel panel-${idx}`}
                  style={{
                    backgroundColor: cat.bg,
                    transform: `translate3d(0, ${transform.translateY}, 0) scale(${transform.scale})`,
                    filter: transform.filter,
                    zIndex: transform.zIndex,
                  }}
                >
                  <img
                    src={`${A}/${cat.image}`}
                    alt={`${cat.name} room`}
                    className="panel-bg-img"
                    loading="eager"
                  />
                  <div className="panel-shade" />
                  <div className="panel-content wrap">
                    <h2>{cat.name}</h2>
                    <p>{cat.description}</p>
                    <Link to={cat.to} className="pill light-pill">
                      Explore {cat.name}
                    </Link>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </section>

      {/* 5. BEST SELLERS */}
      <section className="home-best-sellers wrap">
        <div className="split-heading-clean">
          <h2>Best sellers</h2>
        </div>
        <BestSellersCarousel />
      </section>

      {/* 6. SHOP THE ENTIRE ROOM (Hotspots on full room image) */}
      <ShopTheEntireRoom />

      {/* 7. AS FEATURED ON */}
      <section className="featured-on wrap">
        <h2>As featured on</h2>
        <div>
          {Array.from({ length: 5 }, (_, index) => (
            <span key={index}>[Publication logo]</span>
          ))}
        </div>
      </section>

      {/* 8. INSTAGRAM REELS */}
      <InstagramReels />

      {/* 9. BEGIN WITH A CONVERSATION (WhatsApp) */}
      <section className="wrap home-contact home-contact-simple">
        <div>
          <span className="eyebrow">BEGIN WITH A CONVERSATION</span>
          <h2>Good spaces begin with a conversation.</h2>
          <p>
            Share your room with the studio. We will help you build a useful
            starting palette.
          </p>
        </div>
        <a
          className="pill primary"
          href={WHATSAPP_URL}
          target="_blank"
          rel="noreferrer"
        >
          Chat with us on WhatsApp
        </a>
      </section>
    </div>
  )
}
