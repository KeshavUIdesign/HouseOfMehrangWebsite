import { Router, Request, Response } from "express"
import { prisma } from "../db"

export const productsRouter = Router()

// Default House of Mehrang products for auto-seeding
const defaultProducts = [
  {
    slug: "veil-of-spring",
    name: "Veil of Spring",
    collection: "Calm",
    category: "WALLPAPER",
    image: "88bb3.png",
    price: 250,
    description:
      "Nature brings calm through a field of soft botanicals, rendered in powdery blush, sage and warm ivory.",
  },
  {
    slug: "lavender-hush",
    name: "Lavender Hush",
    collection: "Calm",
    category: "WALLPAPER",
    image: "4b133.png",
    price: 250,
    description:
      "Delicate stems and blooms settle into a quiet rhythm, bringing a composed softness to bedrooms and retreats.",
  },
  {
    slug: "soft-unfurl",
    name: "Soft Unfurl",
    collection: "Calm",
    category: "WALLPAPER",
    image: "f0b0a.png",
    price: 200,
    description:
      "A large-scale botanical study with pencil-fine detail and an airy sense of movement.",
  },
  {
    slug: "jungle-jamboree",
    name: "Jungle Jamboree",
    collection: "Playful",
    category: "WALLPAPER",
    image: "d9f80.png",
    price: 250,
    description:
      "A lush illustrated world where curious creatures and tropical leaves turn a room into a story.",
  },
  {
    slug: "little-wanderers",
    name: "Little Wanderers",
    collection: "Playful",
    category: "WALLPAPER",
    image: "5b08b.png",
    price: 250,
    description:
      "Tiny hand-drawn characters wander across an open ground, made for imaginative nurseries and playrooms.",
  },
  {
    slug: "little-mischief",
    name: "Little Mischief",
    collection: "Playful",
    category: "WALLPAPER",
    image: "4d797.png",
    price: 250,
    description:
      "A light-hearted scatter of friendly forms and small surprises in a softly coloured repeat.",
  },
  {
    slug: "sweet-escape",
    name: "Sweet Escape",
    collection: "Playful",
    category: "WALLPAPER",
    image: "ba47b.png",
    price: 250,
    description:
      "A dreamy fairytale landscape of castles, clouds and balloons, painted in an almost weightless palette.",
  },
]

export async function seedProductsIfEmpty() {
  try {
    const count = await prisma.product.count()
    if (count === 0) {
      console.log("Seeding initial House of Mehrang product catalog...")
      for (const p of defaultProducts) {
        await prisma.product.create({
          data: p,
        })
      }
      console.log("Catalog seeded successfully!")
    }
  } catch (err) {
    console.error("Could not check/seed products:", err)
  }
}

// 1. List Products
productsRouter.get("/", async (req: Request, res: Response) => {
  try {
    const { collection, category } = req.query
    const where: any = { inStock: true }

    if (collection) where.collection = String(collection)
    if (category) where.category = String(category)

    const products = await prisma.product.findMany({
      where,
      orderBy: { createdAt: "asc" },
    })

    return res.json(products)
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to list products" })
  }
})

// 2. Get Product By Slug
productsRouter.get("/:slug", async (req: Request, res: Response) => {
  try {
    const { slug } = req.params
    const product = await prisma.product.findUnique({
      where: { slug },
    })

    if (!product) {
      return res.status(404).json({ error: "Product not found" })
    }

    return res.json(product)
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Failed to get product" })
  }
})
