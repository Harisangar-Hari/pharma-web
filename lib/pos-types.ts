/** Plain serialisable shapes shared by POS server actions and client screens. */

export type PosProduct = {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  price: number;
  requiresPrescription: boolean;
  storeQuantity: number;
  /** Product date is past, or all stock at the counter is expired. */
  expired: boolean;
};

export type PosVoucherItem = {
  id: string;
  productId: string;
  name: string;
  price: number;
  quantity: number;
};

export type PosVoucher = {
  id: string;
  voucherNumber: string;
  barcode: string;
  status: string;
  notes: string | null;
  createdAt: string;
  expiresAt: string | null;
  createdByName: string;
  locationId: string;
  locationName: string;
  prescription: { id: string; status: string } | null;
  items: PosVoucherItem[];
  /** Subtotal before discount and tax. */
  total: number;
};

export type CreatedVoucher = {
  voucherId: string;
  voucherNumber: string;
  barcode: string;
  locationName: string;
};

export type PosCustomer = {
  id: string;
  name: string;
  phone: string | null;
  email: string;
  creditBalance: number;
};

export type PosPrescriptionOption = {
  id: string;
  status: string;
  createdAt: string;
  customerName: string;
};
