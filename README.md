# Full-Stack E-Commerce Web Application

A full-stack E-Commerce Web Application built with **React 19 + Vite + Tailwind CSS v4** and **Node.js + Express + MongoDB (Mongoose)**, styled after an editorial color-shifting storefront with full Admin control.

## Key Features
- **Dynamic Color-Shifting Hero Showcase & Editorial Sections**: Floating pill navigation, radial spotlight carousel, chaptered story stepper, color-blocked product catalog, dark interactive 3-pack bundle builder, horizontal ruler carousel, Q&A accordion, and newsletter footer.
- **100% Real Admin-Managed Catalog & Content**: Admin adds real products via file upload (Cloudflare R2 or local `/uploads`) or image URL, assigns each product's card/hero `accentColor`, and edits Story Chapters, FAQs, and Bundle rules.
- **Cart, Wishlist & Reviews**: Guest `localStorage` cart synced automatically into MongoDB on login, custom discounted 3-pack bundles validated server-side, wishlist, and verified product ratings/reviews.
- **COD & Admin-Configured UPI Checkout**: Supports Cash on Delivery and UPI (Admin configures UPI ID, deep-link URL, and QR code image; customers can enter UTR reference for Admin verification).
- **Order Tracking & RBAC**: Role-based access (`user` / `admin`), step-by-step live Order Tracking timeline, public Order Number lookup (`/track`), customer cancellation while `Pending` (atomic stock restoration), and Admin user/order management.

## Local Development

```bash
# 1. Start the backend API (uses in-memory MongoDB automatically if MONGO_URI is empty)
cd server
npm install
npm run dev

# 2. Start the frontend in another terminal
cd client
npm install
npm run dev
```

Default development Admin credentials (configurable in `server/.env`):
- Email: `admin@store.local`
- Password: `Admin@12345`

## Automated Tests

```bash
cd server
npm test

cd ../client
npm run lint
npm run build
```

## Deployment (Hybrid Cloudflare Free Tier + Render)
- **Frontend**: Deploy `client/` to **Cloudflare Pages** (`npm run build`, output `dist`, SPA routing configured via `client/public/_redirects`). Set `VITE_API_URL` to your Render API URL.
- **Backend**: Deploy `server/` to **Render** using `render.yaml`.
- **Persistent Images**: Add your Cloudflare R2 credentials (`R2_*`) in Render environment variables so uploaded product images and UPI QR codes persist across deploys.
