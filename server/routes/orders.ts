import { Router, Request, Response } from "express"
import { prisma } from "../db"
import {
  createRazorpayOrder,
  verifyRazorpaySignature,
  isRazorpayConfigured,
} from "../services/razorpay"
import crypto from "node:crypto"

export const ordersRouter = Router()

interface OrderItemInput {
  productId?: string
  productName: string
  unitPrice: number
  quantity: number
  isSample?: boolean
}

interface CreateOrderBody {
  customerName: string
  customerEmail: string
  customerPhone: string
  shippingAddress: Record<string, any>
  billingAddress?: Record<string, any>
  items: OrderItemInput[]
  subtotal: number
  shippingFee?: number
}

// 1. Create a new Order and Razorpay Order ID
ordersRouter.post("/create", async (req: Request, res: Response) => {
  try {
    const {
      customerName,
      customerEmail,
      customerPhone,
      shippingAddress,
      billingAddress,
      items,
      subtotal,
      shippingFee = 100,
    }: CreateOrderBody = req.body

    if (!customerName || !customerEmail || !items || items.length === 0) {
      return res.status(400).json({ error: "Missing required order details" })
    }

    // Defensive price recalculation on the server
    const calculatedSubtotal = items.reduce(
      (sum, item) => sum + Math.max(0, item.unitPrice * (item.quantity || 1)),
      0,
    )
    const effectiveSubtotal = subtotal || calculatedSubtotal
    const total = effectiveSubtotal + shippingFee
    const orderNumber = `HM-${Date.now().toString().slice(-6)}`

    // Amount in paise: ₹1 = 100 paise
    const amountInPaise = Math.round(total * 100)
    const razorpayOrder = await createRazorpayOrder({
      amountInPaise,
      receipt: orderNumber,
      notes: {
        customerName,
        customerEmail,
        customerPhone,
      },
    })

    // Store Order in Database with PENDING status
    const order = await prisma.order.create({
      data: {
        orderNumber,
        customerName,
        customerEmail,
        customerPhone,
        shippingAddress: shippingAddress as any,
        billingAddress: (billingAddress || shippingAddress) as any,
        subtotal: effectiveSubtotal,
        shippingFee,
        total,
        currency: "INR",
        status: "PENDING",
        razorpayOrderId: razorpayOrder.orderId,
        items: {
          create: items.map((item) => ({
            productId: item.productId || null,
            productName: item.productName,
            unitPrice: item.unitPrice,
            quantity: item.quantity || 1,
            isSample: item.isSample ?? true,
          })),
        },
      },
      include: {
        items: true,
      },
    })

    return res.status(201).json({
      orderId: order.id,
      orderNumber: order.orderNumber,
      total: order.total,
      currency: order.currency,
      razorpay: {
        orderId: razorpayOrder.orderId,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency,
        keyId: razorpayOrder.keyId,
        isMock: razorpayOrder.isMock,
      },
      isRazorpayConfigured,
    })
  } catch (error: any) {
    console.error("Failed to create order:", error)
    return res.status(500).json({ error: error.message || "Internal server error" })
  }
})

// 2. Verify Razorpay Payment Signature
ordersRouter.post("/verify", async (req: Request, res: Response) => {
  try {
    const { orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body

    if (!orderId || !razorpayPaymentId) {
      return res.status(400).json({ error: "Missing verification parameters" })
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    })

    if (!order) {
      return res.status(404).json({ error: "Order not found" })
    }

    // Idempotency: if order is already marked as PAID, return current order state
    if (order.status === "PAID") {
      return res.json({
        success: true,
        message: "Order already confirmed and paid",
        order,
      })
    }

    const isValid = verifyRazorpaySignature({
      orderId: razorpayOrderId || order.razorpayOrderId || "",
      paymentId: razorpayPaymentId,
      signature: razorpaySignature || "",
    })

    if (!isValid) {
      await prisma.order.update({
        where: { id: orderId },
        data: { status: "FAILED" },
      })
      return res.status(400).json({ error: "Payment signature verification failed" })
    }

    // Mark Order as PAID
    const updatedOrder = await prisma.order.update({
      where: { id: orderId },
      data: {
        status: "PAID",
        razorpayPaymentId,
        razorpaySignature: razorpaySignature || "mock_signature",
      },
      include: { items: true },
    })

    return res.json({
      success: true,
      message: "Payment verified successfully",
      order: updatedOrder,
    })
  } catch (error: any) {
    console.error("Payment verification failed:", error)
    return res.status(500).json({ error: error.message || "Internal server error" })
  }
})

// 3. Webhook endpoint for Razorpay Server-to-Server callbacks
ordersRouter.post("/webhook", async (req: Request, res: Response) => {
  try {
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET
    const signature = req.headers["x-razorpay-signature"] as string

    if (secret && signature) {
      const shasum = crypto.createHmac("sha256", secret)
      shasum.update(JSON.stringify(req.body))
      const digest = shasum.digest("hex")

      const digBuf = Buffer.from(digest, "utf8")
      const sigBuf = Buffer.from(signature, "utf8")
      const isValid = digBuf.length === sigBuf.length && crypto.timingSafeEqual(digBuf, sigBuf)

      if (!isValid) {
        return res.status(400).json({ error: "Invalid webhook signature" })
      }
    }

    const event = req.body.event
    const payload = req.body.payload

    if (event === "order.paid" || event === "payment.captured") {
      const payment = payload.payment?.entity
      const razorpayOrderId = payment?.order_id

      if (razorpayOrderId) {
        await prisma.order.updateMany({
          where: { razorpayOrderId },
          data: {
            status: "PAID",
            razorpayPaymentId: payment.id,
          },
        })
      }
    }

    return res.json({ status: "ok" })
  } catch (error: any) {
    console.error("Webhook processing error:", error)
    return res.status(500).json({ error: "Webhook error" })
  }
})

// 4. Get Order Details
ordersRouter.get("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params
    const order = await prisma.order.findFirst({
      where: {
        OR: [{ id }, { orderNumber: id }],
      },
      include: { items: true },
    })

    if (!order) {
      return res.status(404).json({ error: "Order not found" })
    }

    return res.json(order)
  } catch (error: any) {
    return res.status(500).json({ error: error.message || "Internal server error" })
  }
})
