# Medi World Pharmacy — Client Guide and Instructions

This file explains the pharmacy app to the client. It covers what the app does, who can use each part, what rules the app enforces, and how to set it up and run it.

Brand name: **Medi World Pharmacy**
Currency: **Sri Lankan Rupees (LKR) only**

---

## 1. What this app is

Medi World Pharmacy is an online pharmacy with three connected parts:

1. **Online shop** — customers browse products, upload prescriptions, place orders, and track them.
2. **Admin panel** (`/admin`) — staff manage products, stock, batches, expiry, purchases, orders, prescriptions, returns, coupons, loyalty, customers, reports and settings.
3. **Counter POS** (`/pos`) — counter staff create vouchers, and cashiers convert vouchers into paid bills and handle shifts.

All parts use the same database. One sale, order, return or stock change is recorded in one place and updates the others.

---

## 2. How to run the app

### Requirements
- Node.js 20 or newer
- PostgreSQL database
- npm

### Environment variables (`.env`)
| Variable | What it does |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Secret key for login sessions. Must be at least 32 characters. |
| `NEXT_PUBLIC_SITE_URL` | Public site URL (used in metadata, sitemap, robots). Optional, defaults to `http://localhost:3000`. |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | Optional. Creates the first admin account when seeding. Password must be at least 8 characters. |
| `SEED_DISPENSER_EMAIL`, `SEED_DISPENSER_PASSWORD` | Optional. Creates a dispenser account when seeding. |
| `SEED_CASHIER_EMAIL`, `SEED_CASHIER_PASSWORD` | Optional. Creates a cashier account when seeding. |
| `ALLOW_SEED` | Set to `1` only if seeding is intended in production. Seeding deletes all data. |

### Setup commands
```bash
npm install
npx prisma migrate deploy      # create/update database tables
npm run db:seed                # load demo categories, brands, products and staff (deletes existing data)
npm run build
npm run start                  # production server on port 3000
# or, for development:
npm run dev
```

### Demo data from the seed
- 7 categories, 5 brands, 20 products.
- Two stock locations: **Online Warehouse** and **Store Counter** (default store).
- Two suppliers.
- Opening stock and one batch per product at both locations, with expiry dates in the future.
- Staff accounts are created only if the `SEED_*` variables are set.

---

## 3. Roles and permissions

The app has five roles:

| Role | Access |
| --- | --- |
| **CUSTOMER** | Shop, cart, checkout, prescriptions, orders, wishlist, reviews, loyalty, store credit, addresses. No admin or POS access. |
| **DISPENSER** | POS dispense screen only: search products, create draft vouchers, upload walk-in prescriptions, cancel draft vouchers. |
| **CASHIER** | POS cash screen only: look up vouchers, convert vouchers to paid bills, view the voucher queue. |
| **PHARMACIST** | Admin read access plus: review/approve prescriptions, view orders/sales/returns/products/inventory/shifts, create returns, manage shifts, POS dispense actions. Cannot edit products, cancel sales, adjust stock, manage settings or see reports. |
| **ADMIN** | Full access to everything, including money-critical actions: cancelling sales, editing completed sales, adjusting stock, managing products, purchases, suppliers, coupons, loyalty, locations, settings, reports, system page, backup and CSV export. |

Permissions are checked on the server for every action. Hiding a button is not the only guard.

---

## 4. Customer features (shop)

### Browsing
- Home page with hero, search, categories, new arrivals, best sellers, top rated products, and a scroll-driven 3D medicine story.
- Shop by category, search, product pages with images, price, MRP, stock status, rating, reviews, related items.
- Wishlist for logged-in customers.
- Language switch in the top bar: **English, සිංහල, தமிழ்** (covers navigation, footer, hero, contact, home headings and checkout labels).
- Prices show in LKR. **Cost price is never sent to the shop pages.**

### Account
- Sign up with name, email and password (minimum 8 characters).
- Log in and log out. Session lasts 7 days.
- Profile, saved addresses (add and delete), order history, prescription list, loyalty points page, wishlist.
- Customers can review products.

### Prescriptions
- Customers upload a prescription (JPG, PNG, WEBP or PDF, max 5 MB) from the account area or at checkout.
- Prescription files are stored privately on the server (not in the public folder) and served only through an authenticated route.
- Admin or pharmacist approves or rejects prescriptions in `/admin/prescriptions`.
- Products marked "requires prescription" need an approved or uploaded prescription to order. An order with prescription items starts as **PENDING_APPROVAL**.

### Cart and checkout rules
- Cart keeps product lines. Checkout needs a delivery address and the medicine safety notice ticked.
- **Shipping:** free when subtotal is LKR 499 or more; otherwise LKR 49.
- **Coupons:** a valid code can be applied. Coupon rules: active, inside date range, usage limit not reached, minimum subtotal met, per-customer limit not reached. Discount is percent or fixed, capped by `maxDiscount` and by the subtotal.
- **Loyalty points:** can be used at checkout when enabled and when the customer has at least the minimum redeem amount. Points are deducted and recorded.
- **Store credit:** can be used to pay all or part of an order.
- **Tax:** uses the tax label, rate and inclusive/exclusive setting from Store Settings.
- **Payment:** online payment is **cash on delivery (COD)** for now. If credit or points cover the full total, the order is marked PAID.
- **Medicine safety screen:** the checkout checks a built-in list of common medicine interactions and shows a warning. It is a safety prompt, not a clinical decision system.
- Placing an order checks stock at the Online Warehouse, checks expiry, and takes units from the oldest-expiring batches first (FEFO).
- Orders that include prescription items wait for pharmacist approval.

### Order statuses
```
PENDING            -> CONFIRMED or CANCELLED
PENDING_APPROVAL   -> CONFIRMED or CANCELLED
CONFIRMED          -> PACKED or CANCELLED
PACKED             -> SHIPPED or CANCELLED
SHIPPED            -> DELIVERED
DELIVERED          -> (no direct status change; returns are recorded on the Sales page)
CANCELLED / RETURNED -> final
```
- When an order is marked PAID (COD collected), loyalty points are awarded.
- Cancelling a sale restores stock, restores batches, reverses loyalty and marks a paid sale as REFUNDED.
- A delivered order cannot be flipped to RETURNED from the order page. Use the Returns page so stock and refunds are recorded correctly.

---

## 5. Admin panel (`/admin`)

Menu items appear only for roles that have permission.

| Page | What it does |
| --- | --- |
| **Dashboard** | Today's sales, orders, low stock, expiry alerts and shortcuts. |
| **Prescriptions** | View uploaded prescriptions, approve or reject them. |
| **Orders** | View online orders, move them through the status flow, print receipts. |
| **Sales** | All sales (online + counter). View detail, edit a sale (admin), cancel a sale (admin), record a return, print receipt. |
| **Returns** | List of returns; create a return with optional exchange; print return receipt. |
| **Shifts** | Open and close counter shifts with opening float and counted cash. |
| **Products** | Add, edit, activate/deactivate products, upload images, set price, MRP, cost price, expiry date, prescription flag and product-level expiry alert days. Bulk CSV import and barcode label printing. |
| **Inventory** | Stock per location. Adjust stock (set/add/remove), transfer stock between branches, view stock ledger. |
| **Expiry & batches** | Batches by location with expiry dates, write off expired or damaged units with a reason. |
| **Purchases** | Record supplier purchases, receive stock into a location (batch number and expiry date are required for received lines), cancel a purchase. |
| **Suppliers** | Add and edit suppliers. |
| **Customers** | View customers, edit name/phone, adjust store credit, adjust loyalty points (with a reason). |
| **Coupons** | Create, edit, enable/disable and delete coupon codes. |
| **Loyalty points** | Set earn rate (points per LKR 100), point value, minimum redeem, and on/off. Adjustment history. |
| **Reports** | Sales, returns and stock reports by date. Download CSV. |
| **Locations** | Add and edit branches, set the default store, enable/disable locations. |
| **Staff & roles** | Add staff accounts (admin, pharmacist, dispenser, cashier), change roles and reset passwords. Admins cannot change their own role, and the last admin cannot be demoted. |
| **Settings** | Store name, address, phone, email, tax label/rate/inclusive/number, receipt footer, return window hours, low stock threshold, default expiry alert days. |
| **System** | View and clear error logs. Download a JSON backup and CSV exports (admin only). |

### CSV product import
- First row is the header. Required columns: `sku`, `name`, `category` (category slug), `price`.
- Optional columns: `mrp`, `costPrice` or `cost`, `stock`, `requiresPrescription`, `expiryDate`, `batchNumber`, `barcode`.
- Existing SKUs are updated; new SKUs are created. Errors are shown per line.

### Backup
- `GET /api/admin/backup` downloads a JSON file named `mediworld-backup-YYYY-MM-DD.json`.
- It includes business data: settings, products, batches, stock, movements, purchases, suppliers, orders, returns, shifts, coupons, credit, vouchers and basic user info.
- It **does not** include password hashes, prescription files, or images on disk. Keep separate database and file backups for full recovery.

---

## 6. Counter POS (`/pos`)

The counter has two roles and two screens.

### Dispenser (`/pos/dispense`)
- Search products by name, SKU, barcode or manufacturer.
- See store stock and whether stock is expired.
- Add items to a draft voucher. A voucher is valid for **4 hours**.
- Prescription products need a prescription. Walk-in prescriptions can be uploaded here. If a pharmacist or admin uploads, the prescription is approved at once; a dispenser upload stays PENDING.
- Creating a voucher checks that the store has enough unexpired stock, but **does not take stock yet**.
- Draft vouchers can be cancelled. Cancelling never touches stock.

### Cashier (`/pos/cash` and `/pos/cash/queue`)
- Look up a voucher by scanning/typing the voucher number or barcode.
- Convert a draft voucher into a paid bill:
  - Payment method: **CASH**, **CARD** or **STORE_CREDIT**.
  - Cash needs cash received ≥ total; the app shows change.
  - Store credit needs the customer's phone number linked to a customer account with enough balance.
  - Optional coupon code.
  - Optional customer name and phone. If the phone matches a customer, loyalty points are awarded.
- Converting a bill takes stock from the store location through the ledger and FEFO batches, marks the voucher CONVERTED, and links the bill to the open shift.
- If no shift is open at that location, the app opens one for the cashier before recording the bill.
- A voucher can be converted only once. Two cashiers cannot bill the same voucher.
- Expired drafts become EXPIRED and cannot be billed.
- Print the bill receipt after payment.

### Shifts
- Open a shift with a location and opening float.
- Close a shift with counted cash and optional notes. The shift shows expected vs counted cash and can print a shift receipt.
- Admin/pharmacist can manage shifts; cashier bills attach to the open shift.

---

## 7. Stock, batches and expiry rules

These rules are enforced by the server, not just shown on screen.

- **One stock ledger.** Every stock change (sale, return, adjustment, transfer, purchase receiving, cancellation, write-off, exchange) goes through the same function. It updates the location balance and writes a movement row with the balance after.
- **Online mirror.** The Online Warehouse quantity is copied to `Product.stock`, which is what the shop shows.
- **Expired stock cannot be sold.** If the product expiry date is in the past, or a batch is expired, it cannot be sold online, at the counter, or through an exchange.
- **FEFO.** Sales take units from the batch that expires first. Expired batches are skipped.
- **Expiring soon.** At online checkout, if a product is inside its expiry alert window (product setting or store default), the order is blocked with a clear message.
- **Batches need dates.** When a purchase is received, every line needs a batch number and an expiry date. A purchased line already expired is rejected.
- **No overselling.** Stock updates are conditional, so two sales cannot take the same last unit.
- **Returns go back to a batch.** Returned units go into a `RET-<return number>` batch using the product expiry date. Cancelled sale units go into a `CANCELLED-<order number>` batch.
- **Expiry dashboard.** Shows batches with days left, highlights expired and near-expiry stock, and lets staff write off units with a reason.

---

## 8. Returns and exchange rules

- Only **DELIVERED** sales can be returned.
- **Medicines are final sale.** A category is returnable only if its `returnable` flag is true (for example Baby Care, First Aid, Personal Care, Health Devices, Mother Care). Prescription-only products are always blocked, even if the category is returnable.
- Return must be inside the configured window (default **48 hours** from sale). Only an admin can override a late return.
- You cannot return more than was sold minus what was already returned.
- You can add exchange items. Exchange stock is checked for available unexpired units before saving.
- Refund methods: cash, card reversal, original payment method, store credit. Store credit needs a linked customer account and a positive refund value.
- Fully returned sales with no exchange become **RETURNED** and payment becomes **REFUNDED**. Loyalty points earned are removed and redeemed points are given back.
- A sale with existing returns cannot be cancelled; handle it through the return instead.
- A sale that is cancelled or returned cannot be edited.
- Editing a sale cannot lower a line below the already-returned quantity, and cannot change the price of a line after a return.

---

## 9. Loyalty points and store credit

- **Earn:** floor(total / 100 × points per LKR 100). Awarded when a paid order is completed (COD collected, or fully paid by credit/points/counter bill).
- **Redeem:** customer needs at least the minimum redeem amount. Points discount = points × point value. Points can cover the order up to the total.
- **Reversal:** cancelling or fully returning an order removes earned points and returns redeemed points.
- **Staff adjustments:** admin can add or remove points with a reason; every change is written to the points ledger.
- **Store credit:** admin can adjust a customer's credit with a reason. Credit can pay online orders or counter bills, and can be issued as a return refund. Every change is written to the credit ledger.

---

## 10. Design and brand

- **Theme:** blue metallic gradient with silver highlights, calm and premium.
- **Font:** Cinzel (royal serif) on the home page, used for headings and the 3D section copy.
- **Home 3D scene:** a real WebGL scene built with Three.js. On scroll:
  1. A metallic capsule turns in 3D.
  2. The capsule opens into two hollow shells (real wall thickness and rim), and round scored tablets spill out.
  3. The parts fly away and a medicine bottle assembles with a "MEDI WORLD PLUS" label.
  - Scrolling up reverses the animation.
  - Moving the mouse tilts the scene a little.
  - If the user has "reduce motion" turned on, or WebGL is not available, the app shows a static capsule instead.
- **Brand name:** Medi World Pharmacy appears in the navbar, footer, metadata, receipts, vouchers, admin/POS shells and the 3D bottle label.

---

## 11. Restrictions and current limits (tell the client clearly)

These are important to explain so expectations are clear:

1. **No online payment gateway yet.** Online orders are cash on delivery. Card payment exists only at the counter.
2. **No email is sent.** Signup has no email verification or password reset. The contact form only logs the message on the server.
3. **Uploads are stored on the local disk** of the server (`public/uploads/products` and `private/uploads/prescriptions`). Use persistent disk storage or move to object storage before scaling to multiple servers.
4. **Single currency.** All prices are LKR and cannot be changed per region.
5. **Languages are partly translated.** English, Sinhala and Tamil cover the navigation, footer, hero, contact, home section titles and checkout labels. Admin, POS, legal pages and product content are English only.
6. **Interaction check is a fixed list** of common pairs matched by product name. It is a prompt, not medical advice. A pharmacist must still review.
7. **Expiry dates:** a product expires at the end of its expiry date. It is treated as expired from the next day.
8. **Return window and alerts are global defaults** set in Store Settings, with a per-product expiry alert override.
9. **Prescription files are private** and only served to the owner or staff with permission.
10. **Roles are fixed in code.** Admins can create staff accounts and assign the four built-in roles in Admin → Staff & roles. Custom roles or per-user permission changes are not supported. A role change takes effect after the staff member logs out and logs in again.
11. **Seeding deletes all data.** Never run `npm run db:seed` on a live database.
12. **Backup JSON is not a full system backup.** Back up PostgreSQL and the upload folders separately.

---

## 12. How to explain the app to the client (short demo script)

**Opening (30 seconds)**
> "This is Medi World Pharmacy — one system for your online shop, your admin team and your counter. Everything shares one database, so every sale, stock change and return is recorded once and visible everywhere."

**1. Show the shop**
> "Customers see genuine products in LKR, search and filter, add to wishlist, and upload a prescription. If a cart has a prescription-only medicine, the order waits for your pharmacist's approval."

**2. Show the home 3D scene**
> "Scroll here. The capsule opens into two hollow shells, tablets spill out, and it reassembles into your bottle with the Medi World Pharmacy label. Scroll up and it reverses. It is real 3D, powered by WebGL, and it falls back to a static image for users who turn off animations."

**3. Show checkout rules**
> "Delivery is free over LKR 499, otherwise LKR 49. Coupons, loyalty points and store credit all work here. Payment is cash on delivery for now. The safety screen warns about common medicine interactions before the order is placed."

**4. Show the admin panel**
> "This is your back office. Prescriptions to approve, orders to move from pending to delivered, and sales with full history. Products, stock per branch, expiry and batches, purchases from suppliers, customers, coupons, loyalty, reports and settings are all here. Each staff role sees only what it should."

**5. Show expiry and stock protection**
> "Expired stock cannot be sold, online or at the counter. Sales take the batch that expires first. When you receive a purchase, a batch number and expiry date are required. The Expiry page shows what is near expiry so you can write it off before it becomes a loss."

**6. Show returns**
> "Medicines are final sale. Other categories can be returned within the return window, default 48 hours, with an optional exchange. Only an admin can override a late return. Stock, refund, store credit and loyalty points all adjust automatically."

**7. Show counter POS**
> "Your dispenser builds a voucher at the counter — stock is not taken yet. Your cashier scans or types the voucher, takes cash, card or store credit, and the bill takes the stock. Every bill belongs to the cashier's shift, so end-of-day cash counting is simple."

**8. Close**
> "Reports and CSV export give you the numbers. Backup downloads your business data as a JSON file. And if you want, we can plug in online card payment and email next."

---

## 13. Client handover checklist

- [ ] Set strong values for `DATABASE_URL` and `JWT_SECRET` (32+ characters).
- [ ] Run migrations on the real database.
- [ ] Seed demo data only for testing. Create the real admin account and staff accounts.
- [ ] Change the store name, address, phone, email, tax details and receipt footer in Admin → Settings.
- [ ] Set return window hours, low stock threshold and expiry alert days.
- [ ] Set loyalty rules (earn rate, point value, minimum redeem) or turn loyalty off.
- [ ] Create real product categories and set which categories are returnable.
- [ ] Load real products with correct price, MRP, cost price, expiry date, batch number and prescription flag.
- [ ] Add branches in Locations and set the default store.
- [ ] Train staff on: dispenser → voucher, cashier → bill, shift open/close, returns, purchase receiving, expiry write-off.
- [ ] Plan backups: PostgreSQL database backup plus the `private/uploads` and `public/uploads` folders.
- [ ] Enable HTTPS in production so login cookies are secure.
