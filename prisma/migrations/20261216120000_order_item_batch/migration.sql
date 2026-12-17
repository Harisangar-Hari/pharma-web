-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "batchNumber" TEXT,
ADD COLUMN     "batchExpiry" TIMESTAMP(3);
