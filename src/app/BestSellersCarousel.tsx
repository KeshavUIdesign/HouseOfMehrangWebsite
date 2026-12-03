import { KeyboardEvent, PointerEvent, useEffect, useRef, useState } from "react"
import { Link } from "react-router"
import { A, products } from "./site-data"

export default function BestSellersCarousel() {
  const items = products.filter((product) => product.bestSeller)
  const trackRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef({ x: 0, scroll: 0 })
  const [position, setPosition] = useState(0)
  const [visible, setVisible] = useState(4)
  const maxPosition = Math.max(0, items.length - visible)

  const step = () => {
    const track = trackRef.current
    const card = track?.querySelector<HTMLElement>(".best-seller-card")
    if (!track || !card) return 0
    return (
      card.offsetWidth + Number.parseFloat(getComputedStyle(track).gap || "0")
    )
  }

  const goTo = (next: number) => {
    const track = trackRef.current
    if (!track) return
    const clamped = Math.max(0, Math.min(maxPosition, next))
    track.scrollTo({
      left: Math.min(step() * clamped, track.scrollWidth - track.clientWidth),
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
    })
    setPosition(clamped)
  }

  useEffect(() => {
    const update = () => {
      const count =
        window.innerWidth <= 560 ? 1 : window.innerWidth <= 820 ? 2 : 4
      setVisible(count)
      setPosition((current) =>
        Math.min(current, Math.max(0, items.length - count)),
      )
    }
    update()
    window.addEventListener("resize", update)
    return () => window.removeEventListener("resize", update)
  }, [items.length])

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return
    event.preventDefault()
    goTo(position + (event.key === "ArrowRight" ? 1 : -1))
  }

  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerType !== "mouse" || event.button !== 0) return
    dragRef.current = {
      x: event.clientX,
      scroll: event.currentTarget.scrollLeft,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
  }

  const moveDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    event.currentTarget.scrollLeft =
      dragRef.current.scroll - (event.clientX - dragRef.current.x)
  }

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (!event.currentTarget.hasPointerCapture(event.pointerId)) return
    event.currentTarget.releasePointerCapture(event.pointerId)
    goTo(Math.round(event.currentTarget.scrollLeft / Math.max(1, step())))
  }

  return (
    <div className="best-sellers-carousel">
      <div className="best-seller-controls">
        <button
          type="button"
          disabled={position === 0}
          onClick={() => goTo(position - 1)}
          aria-label="Previous best seller"
          className="best-seller-arrow-btn"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M10 12l-4-4 4-4" />
          </svg>
        </button>
        <button
          type="button"
          disabled={position === maxPosition}
          onClick={() => goTo(position + 1)}
          aria-label="Next best seller"
          className="best-seller-arrow-btn"
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M6 4l4 4-4 4" />
          </svg>
        </button>
      </div>
      <div
        className="best-seller-track"
        ref={trackRef}
        role="region"
        aria-label="Best-selling artworks"
        tabIndex={0}
        onKeyDown={handleKeyDown}
        onScroll={() => {
          const distance = step()
          if (distance)
            setPosition(
              Math.max(
                0,
                Math.min(
                  maxPosition,
                  Math.round((trackRef.current?.scrollLeft || 0) / distance),
                ),
              ),
            )
        }}
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        {items.map((product) => (
          <Link
            className="best-seller-card"
            to={`/wallpapers/${product.slug}`}
            aria-label={`View ${product.name} from the ${product.collection} collection`}
            key={product.slug}
          >
            <img
              src={`${A}/${product.image}`}
              alt={`${product.name} artwork`}
            />
            <h3>{product.name}</h3>
            <span>{product.collection} collection</span>
            <strong>₹{product.price} / sample</strong>
          </Link>
        ))}
      </div>
      <div className="best-seller-dots" aria-label="Best seller positions">
        {Array.from({ length: maxPosition + 1 }, (_, index) => (
          <button
            className={position === index ? "active" : ""}
            type="button"
            aria-label={`Go to best seller position ${index + 1}`}
            aria-current={position === index}
            onClick={() => goTo(index)}
            key={index}
          />
        ))}
      </div>
    </div>
  )
}
