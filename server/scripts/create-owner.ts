import bcrypt from "bcryptjs"
import { prisma } from "../db"

/**
 * CLI Utility to initialize or create a Studio Owner account securely.
 * Credentials must be provided via environment variables:
 *   INITIAL_OWNER_EMAIL
 *   INITIAL_OWNER_PASSWORD
 *   INITIAL_OWNER_NAME (optional, defaults to "Studio Owner")
 *
 * Alternatively, simply open http://localhost:5173/admin in your browser
 * to complete the one-time interactive First Owner Setup wizard.
 */
export async function createOwnerFromEnv() {
  const email = process.env.INITIAL_OWNER_EMAIL
  const password = process.env.INITIAL_OWNER_PASSWORD
  const name = process.env.INITIAL_OWNER_NAME || "Studio Owner"

  if (!email || !password) {
    console.log("ℹ️ No INITIAL_OWNER_EMAIL or INITIAL_OWNER_PASSWORD environment variables provided.")
    console.log("👉 Recommended: Open http://localhost:5173/admin in your browser to complete the interactive setup.")
    return
  }

  if (password.length < 8) {
    console.error("❌ Error: INITIAL_OWNER_PASSWORD must be at least 8 characters long.")
    process.exit(1)
  }

  const cleanEmail = email.trim().toLowerCase()
  const existingOwner = await prisma.user.findFirst({
    where: { role: "OWNER" },
  })

  if (existingOwner) {
    console.log(`ℹ️ An Owner account already exists (${existingOwner.email}).`)
    return
  }

  const salt = await bcrypt.genSalt(12)
  const passwordHash = await bcrypt.hash(password, salt)

  const owner = await prisma.user.create({
    data: {
      email: cleanEmail,
      name: name.trim(),
      role: "OWNER",
      passwordHash,
      isActive: true,
      mustChangePassword: false,
    },
  })

  console.log(`✅ Studio Owner account created securely for ${owner.email}`)
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, "/")}`) {
  createOwnerFromEnv()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("Error creating owner:", err)
      process.exit(1)
    })
}
