-- ── Branches ──────────────────────────────────────────────────────────────
-- More than one physical counter is now allowed; `isDefault` marks the one
-- used when no branch is chosen.
DROP INDEX IF EXISTS "Location_type_key";
ALTER TABLE "Location" ADD COLUMN "code" TEXT;
ALTER TABLE "Location" ADD COLUMN "address" TEXT;
ALTER TABLE "Location" ADD COLUMN "phone" TEXT;
ALTER TABLE "Location" ADD COLUMN "isDefault" BOOLEAN NOT NULL DEFAULT false;
UPDATE "Location" SET "isDefault" = true WHERE "type" = 'STORE';
CREATE UNIQUE INDEX "Location_code_key" ON "Location"("code");

-- ── Walk-in prescriptions ─────────────────────────────────────────────────
ALTER TABLE "Prescription" ALTER COLUMN "userId" DROP NOT NULL;
ALTER TABLE "Prescription" ADD COLUMN "customerName" TEXT;
ALTER TABLE "Prescription" ADD COLUMN "customerPhone" TEXT;
ALTER TABLE "Prescription" ADD COLUMN "uploadedById" TEXT;
ALTER TABLE "Prescription" ADD CONSTRAINT "Prescription_uploadedById_fkey"
  FOREIGN KEY ("uploadedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ── Order / item snapshots ────────────────────────────────────────────────
ALTER TABLE "Order" ADD COLUMN "creditUsed" DECIMAL(10,2) NOT NULL DEFAULT 0;
ALTER TABLE "Order" ADD COLUMN "shiftId" TEXT;
CREATE INDEX "Order_shiftId_idx" ON "Order"("shiftId");

ALTER TABLE "OrderItem" ADD COLUMN "costPrice" DECIMAL(10,2) NOT NULL DEFAULT 0;
ALTER TABLE "OrderItem" ADD COLUMN "instructions" TEXT;

-- ── Returns: exchange + location ──────────────────────────────────────────
ALTER TABLE "Return" ADD COLUMN "locationId" TEXT;
ALTER TABLE "Return" ADD COLUMN "exchangeTotal" DECIMAL(10,2) NOT NULL DEFAULT 0;
ALTER TABLE "Return" ADD COLUMN "amountDue" DECIMAL(10,2) NOT NULL DEFAULT 0;
ALTER TABLE "Return" ADD CONSTRAINT "Return_locationId_fkey"
  FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ── Payment methods ───────────────────────────────────────────────────────
ALTER TYPE "PaymentMethod" ADD VALUE IF NOT EXISTS 'STORE_CREDIT';

-- ── Enums ─────────────────────────────────────────────────────────────────
CREATE TYPE "StockMovementType" AS ENUM (
  'PURCHASE', 'SALE', 'RETURN', 'EXCHANGE_OUT', 'ADJUSTMENT',
  'WRITE_OFF', 'TRANSFER_IN', 'TRANSFER_OUT', 'CANCELLATION'
);
CREATE TYPE "ShiftStatus" AS ENUM ('OPEN', 'CLOSED');
CREATE TYPE "CouponType" AS ENUM ('PERCENT', 'FIXED');
CREATE TYPE "CreditTransactionType" AS ENUM ('REFUND', 'ADJUSTMENT', 'PAYMENT', 'TOPUP');

-- ── Stock ledger ──────────────────────────────────────────────────────────
CREATE TABLE "StockMovement" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "type" "StockMovementType" NOT NULL,
    "quantity" INTEGER NOT NULL,
    "balanceAfter" INTEGER,
    "reference" TEXT,
    "note" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "StockMovement_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "StockMovement_productId_createdAt_idx" ON "StockMovement"("productId", "createdAt");
CREATE INDEX "StockMovement_locationId_createdAt_idx" ON "StockMovement"("locationId", "createdAt");
CREATE INDEX "StockMovement_type_idx" ON "StockMovement"("type");

ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_locationId_fkey"
  FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ── Batches ───────────────────────────────────────────────────────────────
CREATE TABLE "ProductBatch" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "batchNumber" TEXT NOT NULL,
    "expiryDate" TIMESTAMP(3),
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "costPrice" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProductBatch_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ProductBatch_productId_locationId_batchNumber_key"
  ON "ProductBatch"("productId", "locationId", "batchNumber");
CREATE INDEX "ProductBatch_expiryDate_idx" ON "ProductBatch"("expiryDate");
CREATE INDEX "ProductBatch_locationId_idx" ON "ProductBatch"("locationId");

ALTER TABLE "ProductBatch" ADD CONSTRAINT "ProductBatch_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProductBatch" ADD CONSTRAINT "ProductBatch_locationId_fkey"
  FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- ── Shifts ────────────────────────────────────────────────────────────────
CREATE TABLE "Shift" (
    "id" TEXT NOT NULL,
    "shiftNumber" TEXT NOT NULL,
    "locationId" TEXT NOT NULL,
    "openedById" TEXT NOT NULL,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "openingFloat" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "closedById" TEXT,
    "closedAt" TIMESTAMP(3),
    "countedCash" DECIMAL(10,2),
    "expectedCash" DECIMAL(10,2),
    "difference" DECIMAL(10,2),
    "notes" TEXT,
    "status" "ShiftStatus" NOT NULL DEFAULT 'OPEN',
    CONSTRAINT "Shift_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Shift_shiftNumber_key" ON "Shift"("shiftNumber");
CREATE INDEX "Shift_locationId_status_idx" ON "Shift"("locationId", "status");
CREATE INDEX "Shift_openedAt_idx" ON "Shift"("openedAt");

ALTER TABLE "Shift" ADD CONSTRAINT "Shift_locationId_fkey"
  FOREIGN KEY ("locationId") REFERENCES "Location"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Shift" ADD CONSTRAINT "Shift_openedById_fkey"
  FOREIGN KEY ("openedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "Shift" ADD CONSTRAINT "Shift_closedById_fkey"
  FOREIGN KEY ("closedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Order" ADD CONSTRAINT "Order_shiftId_fkey"
  FOREIGN KEY ("shiftId") REFERENCES "Shift"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ── Settings ──────────────────────────────────────────────────────────────
CREATE TABLE "StoreSetting" (
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "StoreSetting_pkey" PRIMARY KEY ("key")
);

-- ── Coupons ───────────────────────────────────────────────────────────────
CREATE TABLE "Coupon" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "description" TEXT,
    "type" "CouponType" NOT NULL,
    "value" DECIMAL(10,2) NOT NULL,
    "minSubtotal" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "maxDiscount" DECIMAL(10,2),
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "usageLimit" INTEGER,
    "usedCount" INTEGER NOT NULL DEFAULT 0,
    "perUserLimit" INTEGER NOT NULL DEFAULT 1,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Coupon_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Coupon_code_key" ON "Coupon"("code");

CREATE TABLE "CouponRedemption" (
    "id" TEXT NOT NULL,
    "couponId" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "userId" TEXT,
    "amount" DECIMAL(10,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CouponRedemption_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "CouponRedemption_couponId_orderId_key"
  ON "CouponRedemption"("couponId", "orderId");
CREATE INDEX "CouponRedemption_orderId_idx" ON "CouponRedemption"("orderId");
CREATE INDEX "CouponRedemption_userId_idx" ON "CouponRedemption"("userId");

ALTER TABLE "CouponRedemption" ADD CONSTRAINT "CouponRedemption_couponId_fkey"
  FOREIGN KEY ("couponId") REFERENCES "Coupon"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CouponRedemption" ADD CONSTRAINT "CouponRedemption_orderId_fkey"
  FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CouponRedemption" ADD CONSTRAINT "CouponRedemption_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ── Store credit ──────────────────────────────────────────────────────────
ALTER TABLE "User" ADD COLUMN "creditBalance" DECIMAL(10,2) NOT NULL DEFAULT 0;

CREATE TABLE "CreditTransaction" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "CreditTransactionType" NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "balanceAfter" DECIMAL(10,2) NOT NULL,
    "reference" TEXT,
    "note" TEXT,
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CreditTransaction_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "CreditTransaction_userId_createdAt_idx"
  ON "CreditTransaction"("userId", "createdAt");

ALTER TABLE "CreditTransaction" ADD CONSTRAINT "CreditTransaction_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CreditTransaction" ADD CONSTRAINT "CreditTransaction_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ── Exchanges ─────────────────────────────────────────────────────────────
CREATE TABLE "ExchangeItem" (
    "id" TEXT NOT NULL,
    "returnId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price" DECIMAL(10,2) NOT NULL,
    "quantity" INTEGER NOT NULL,
    CONSTRAINT "ExchangeItem_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ExchangeItem_returnId_idx" ON "ExchangeItem"("returnId");
CREATE INDEX "ExchangeItem_productId_idx" ON "ExchangeItem"("productId");

ALTER TABLE "ExchangeItem" ADD CONSTRAINT "ExchangeItem_returnId_fkey"
  FOREIGN KEY ("returnId") REFERENCES "Return"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ExchangeItem" ADD CONSTRAINT "ExchangeItem_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ── Error log ─────────────────────────────────────────────────────────────
CREATE TABLE "ErrorLog" (
    "id" TEXT NOT NULL,
    "level" TEXT NOT NULL DEFAULT 'ERROR',
    "message" TEXT NOT NULL,
    "digest" TEXT,
    "path" TEXT,
    "context" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ErrorLog_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ErrorLog_createdAt_idx" ON "ErrorLog"("createdAt");
