import Razorpay from "razorpay"
import crypto from "node:crypto"

const keyId = process.env.RAZORPAY_KEY_ID || ""
const keySecret = process.env.RAZORPAY_KEY_SECRET || ""

export const isRazorpayConfigured = Boolean(
  keyId &&
    keySecret &&
    !keyId.includes("placeholder") &&
    !keySecret.includes("placeholder"),
)

export const razorpay = isRazorpayConfigured
  ? new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    })
  : null

export interface CreateOrderParams {
  amountInPaise: number
  receipt: string
  notes?: Record<string, string>
}

export async function createRazorpayOrder({
  amountInPaise,
  receipt,
  notes,
}: CreateOrderParams) {
  if (isRazorpayConfigured && razorpay) {
    const order = await razorpay.orders.create({
      amount: amountInPaise,
      currency: "INR",
      receipt,
      notes: notes || {},
    })
    return {
      orderId: order.id,
      amount: Number(order.amount),
      currency: order.currency,
      keyId,
      isMock: false,
    }
  }

  // Seamless Mock/Development mode for testing without active Razorpay keys
  const mockOrderId = `order_mock_${Date.now()}`
  return {
    orderId: mockOrderId,
    amount: amountInPaise,
    currency: "INR",
    keyId: keyId || "rzp_test_mock",
    isMock: true,
  }
}

export function verifyRazorpaySignature({
  orderId,
  paymentId,
  signature,
}: {
  orderId: string
  paymentId: string
  signature: string
}): boolean {
  if (!isRazorpayConfigured) {
    // If mock mode, allow mock payments
    return paymentId.startsWith("pay_") || orderId.startsWith("order_mock_")
  }

  const generatedSignature = crypto
    .createHmac("sha256", keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest("hex")

  try {
    const genBuf = Buffer.from(generatedSignature, "utf8")
    const sigBuf = Buffer.from(signature, "utf8")
    if (genBuf.length !== sigBuf.length) return false
    return crypto.timingSafeEqual(genBuf, sigBuf)
  } catch {
    return false
  }
}
