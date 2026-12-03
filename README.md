# House of Mehrang — Studio Content Management System & Digital Atelier

> **A luxury, non-technical Content Management Dashboard and bespoke e-commerce platform for House of Mehrang (Kala Ghoda, Mumbai).**
> Built with Deep Teal (`#0F4C5C`) and Marigold (`#D48B38`) aesthetic, React 19, Vite, Express, Prisma ORM, and Supabase PostgreSQL.

---

## 🚀 Quick Start Guide

### 1. Launch Development Servers (Frontend + Backend + PostgreSQL)
Inside the project root directory, choose any of the following:

* **Option A (Recommended & Easiest):**
  Double-click **`start-dev.bat`** in Windows Explorer, or in PowerShell run:
  ```powershell
  .\start-dev.bat
  ```
* **Option B (PowerShell / Command Prompt):**
  ```powershell
  npm.cmd run dev:all
  ```
  *(Note: Windows PowerShell restricts `.ps1` scripts by default. Using `npm.cmd` directly bypasses this, or you can run `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned` once).*
* **Option C (VS Code Build Shortcut):**
  Press `Ctrl + Shift + B` and choose **"Start House of Mehrang (Frontend + Backend)"**.

### 2. Access URLs
* **Public Atelier Website:** [http://localhost:5173](http://localhost:5173)
* **Studio Admin CMS Dashboard:** [http://localhost:5173/admin](http://localhost:5173/admin)
* **Backend Express API:** [http://localhost:5001/api/health](http://localhost:5001/api/health)
* **Dynamic XML Sitemap:** [http://localhost:5001/sitemap.xml](http://localhost:5001/sitemap.xml)
* **Robots.txt:** [http://localhost:5001/robots.txt](http://localhost:5001/robots.txt)

---

## 🔐 Studio Authentication & First Owner Setup

The system enforces three strict server-side role tiers (**Owner**, **Manager**, and **Staff**) with zero hardcoded passwords.

### One-Time First Owner Setup (Handover Flow)
When launching the application for the first time, no default or seeded administrator account exists:
1. Navigate to the Studio Administration Portal: [http://localhost:5173/admin](http://localhost:5173/admin)
2. The dashboard will automatically detect that no Owner account exists and display the **"Create First Studio Owner"** screen.
3. Enter your preferred **Full Name**, **Email Address**, and a **Strong Password** (minimum 8 characters).
4. Click **"Initialize Studio & Enter Dashboard"**. Your Owner account is immediately created and authenticated.

### Team Invitations & Security Rules
* **Owner:** Full administrative control, team user management, studio settings, tracking scripts, and activity audit log.
* **Manager:** Catalogue, stock inventory adjustments, order fulfillment, content CMS, blog, and SEO.
* **Staff:** View and update orders and customer enquiries (restricted from system settings and user management).
* **Mandatory First Login Password Change:** Any user invited by the Owner is issued a temporary password and is required to set their own private password upon their first login before they can access the dashboard.
* **Session Security:** 30-minute idle session timeout, rate-limited login attempts (5 attempts per 15 minutes), and immutable audit logs for all administrative actions.

---

## 💾 How to Back Up the Database

House of Mehrang runs on **Supabase PostgreSQL** in the AWS Mumbai region (`ap-south-1`).

### Method 1: One-Click Supabase Dashboard Backup (Cloud Hosted)
1. Log in to [https://supabase.com/dashboard](https://supabase.com/dashboard).
2. Select your project **HouseOfMehrang**.
3. In the left navigation, navigate to **Project Settings** → **Database** → **Backups**.
4. Supabase performs automatic daily backups with Point-in-Time Recovery (PITR). Click **"Download Backup"** to export an instant `.sql` snapshot.

### Method 2: Command Line Backup via `pg_dump`
To create a complete local SQL dump of all tables, products, orders, and users:
```bash
pg_dump "postgresql://postgres.xxx:[YOUR-PASSWORD]@aws-0-ap-south-1.pooler.supabase.com:5432/postgres" > backup_house_of_mehrang_$(date +%F).sql
```

### Method 3: Dashboard CSV Export (Non-Technical Owner)
A non-technical studio owner can export business records directly from the Admin panel without any terminal commands:
* **Catalogue:** `/admin` → **Catalogue** → **"Export to CSV"** (All wallpapers, prices, specs, SKUs).
* **Stock & Inventory:** `/admin` → **Stock** → **"Export Stock CSV"** (Current counts & threshold alerts).
* **Orders:** `/admin` → **Orders** → **"Export Orders CSV"** (Customer data, GST breakdown, status).
* **Enquiries:** `/admin` → **Enquiries** → **"Export CSV"** (Sample requests, trade applications, wall quotations).
* **Customers:** `/admin` → **Customers** → **"Export CSV"** (Full customer registry with DPDP compliance).

---

## 🛡️ Security & Zero-Secrets Architecture

* **Zero Secret Leakage:** Razorpay Secret Keys, Webhook Secrets, and Supabase Database Service Keys are strictly held in server environment variables (`.env`). They are **never** exposed to browser JavaScript or the client dashboard.
* **30-Minute Idle Session Timeout:** The admin panel tracks activity and logs out idle sessions automatically.
* **Brute-Force Rate Limiting:** 5 consecutive failed login attempts lock the account for 15 minutes.
* **DPDP Act (India) Compliance:**
  * Explicit cookie consent opt-in before third-party tracking scripts activate.
  * Right to Erasure: 1-click **"Delete Customer Data"** in the Customers tab permanently purges personal data while anonymising orders for GST audit records.
* **Audit Trail:** Every product edit, stock adjustment (with mandatory reason log), order status transition, and settings change is recorded in the **Activity Log** (`/admin` → **Activity log**).

---

## 📦 What Was Built Across All 5 Stages

* **Stage 1 (Core Foundation):**
  * Supabase Auth, roles (Owner, Manager, Staff), responsive layout with deep teal/marigold palette, Overview KPIs & 30-day chart, User administration, and Activity Audit Log.
* **Stage 2 (Catalogue, Inventory & Media):**
  * Product editor (pricing, roll dimensions, pattern repeat, substrate specs, drag-and-drop gallery).
  * 30-day soft delete with restore, collections manager, bulk actions, and CSV import/export.
  * Stock manager with mandatory change reason logging (`received_stock`, `damaged`, `correction`, `return`).
  * Media Library with multi-file upload, WebP compression, folder management, and alt text editor.
* **Stage 3 (Commerce, Inquiries & Customers):**
  * Orders workflow (`Pending` → `Paid` → `Packed` → `Shipped` → `Delivered`), courier tracking number assignment, printable GST Tax Invoice & packing slip.
  * Enquiries inbox with dedicated tabs for Contact, Samples, Wall Estimator Quotations, Studio Visits, and Trade Applications.
  * Customers 360 view with purchase history and DPDP Act Right-to-Erasure compliance.
* **Stage 4 (Visual CMS & Studio Settings):**
  * Homepage section editor (hero video/poster upload, marquee phrases, about strip, how-it-works steps).
  * Core pages editor (About, Trade, Contact, Policies) with **last 10 versions history and 1-click rollback**.
  * Design Journal / Blog CMS with cover image picker, category tags, and rich formatting.
  * Studio settings (business address, WhatsApp concierge, wall estimator rates, shipping thresholds, GST tax rules, email alert routing, editable notification templates, maintenance mode).
* **Stage 5 (SEO, Analytics & Privacy):**
  * Global SEO settings with real-time Google search snippet & social share preview.
  * Automated SEO Health Audit scanning missing metadata, title lengths, and image alt text.
  * 301 URL Redirects Manager with hit tracking.
  * Dynamic `sitemap.xml` and editable `robots.txt` generated live from Supabase PostgreSQL.
  * Structured Data (JSON-LD) for Mumbai Atelier LocalBusiness, Products, and FAQs.
  * Analytics & Tracking suite (GA4, GTM, Meta Pixel, Microsoft Clarity, Owner custom scripts in test mode).
  * India DPDP Act Cookie Consent Banner with granular opt-in preferences.
