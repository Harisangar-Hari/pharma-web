import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { authorize } from "@/lib/permissions";
import { prisma } from "@/lib/prisma";
import { toCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";

function parseDate(value: string | null, fallback: Date, endOfDay = false) {
  if (!value) return fallback;
  const date = new Date(endOfDay ? `${value}T23:59:59` : value);
  return Number.isNaN(date.getTime()) ? fallback : date;
}

export async function GET(request: NextRequest) {
  const session = await authorize("reports.view");
  if (!session) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const type = searchParams.get("type") ?? "sales";
  const defaultFrom = new Date();
  defaultFrom.setDate(defaultFrom.getDate() - 30);
  const from = parseDate(searchParams.get("from"), defaultFrom);
  const to = parseDate(searchParams.get("to"), new Date(), true);

  let csv = "";
  let filename = `${type}.csv`;

  if (type === "sales") {
    const orders = await prisma.order.findMany({
      where: { createdAt: { gte: from, lte: to } },
      orderBy: { createdAt: "desc" },
      include: {
        items: { select: { name: true, quantity: true, price: true } },
        user: { select: { email: true } },
      },
    });
    csv = toCsv(
      [
        "orderNumber",
        "date",
        "customer",
        "phone",
        "status",
        "paymentStatus",
        "paymentMethod",
        "subtotal",
        "discount",
        "tax",
        "shipping",
        "total",
        "creditUsed",
        "couponCode",
        "items",
      ],
      orders.map((order) => [
        order.orderNumber,
        order.createdAt.toISOString(),
        order.user?.email ?? order.customerName ?? "Walk-in",
        order.customerPhone ?? "",
        order.status,
        order.paymentStatus,
        order.paymentMethod ?? "",
        Number(order.subtotal),
        Number(order.discount),
        Number(order.tax),
        Number(order.shipping),
        Number(order.total),
        Number(order.creditUsed),
        order.couponCode ?? "",
        order.items.map((item) => `${item.name} x${item.quantity}`).join("; "),
      ])
    );
    filename = `sales-${from.toISOString().slice(0, 10)}.csv`;
  } else if (type === "returns") {
    const returns = await prisma.return.findMany({
      where: { createdAt: { gte: from, lte: to } },
      orderBy: { createdAt: "desc" },
      include: { order: { select: { orderNumber: true } } },
    });
    csv = toCsv(
      [
        "returnNumber",
        "date",
        "orderNumber",
        "reason",
        "refundAmount",
        "refundMethod",
        "exchangeTotal",
        "amountDue",
      ],
      returns.map((row) => [
        row.returnNumber,
        row.createdAt.toISOString(),
        row.order.orderNumber,
        row.reason,
        Number(row.refundAmount),
        row.refundMethod,
        Number(row.exchangeTotal),
        Number(row.amountDue),
      ])
    );
    filename = `returns-${from.toISOString().slice(0, 10)}.csv`;
  } else if (type === "inventory") {
    const rows = await prisma.inventoryItem.findMany({
      include: {
        product: { select: { name: true, sku: true, costPrice: true } },
        location: { select: { name: true, type: true } },
      },
      orderBy: { product: { name: "asc" } },
    });
    csv = toCsv(
      ["sku", "product", "location", "type", "quantity", "unitCost", "value"],
      rows.map((row) => [
        row.product.sku,
        row.product.name,
        row.location.name,
        row.location.type,
        row.quantity,
        Number(row.product.costPrice),
        Number(row.product.costPrice) * row.quantity,
      ])
    );
    filename = "inventory.csv";
  } else if (type === "products") {
    const products = await prisma.product.findMany({
      orderBy: { name: "asc" },
      include: { category: { select: { name: true } } },
    });
    csv = toCsv(
      [
        "name",
        "sku",
        "barcode",
        "category",
        "price",
        "mrp",
        "costPrice",
        "stock",
        "requiresPrescription",
        "isActive",
        "totalSold",
      ],
      products.map((product) => [
        product.name,
        product.sku,
        product.barcode ?? "",
        product.category.name,
        Number(product.price),
        Number(product.mrp),
        Number(product.costPrice),
        product.stock,
        product.requiresPrescription ? "yes" : "no",
        product.isActive ? "yes" : "no",
        product.totalSold,
      ])
    );
    filename = "products.csv";
  } else if (type === "customers") {
    const customers = await prisma.user.findMany({
      where: { role: "CUSTOMER" },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { orders: true } } },
    });
    csv = toCsv(
      ["name", "email", "phone", "creditBalance", "orders", "joined"],
      customers.map((customer) => [
        customer.name,
        customer.email,
        customer.phone ?? "",
        Number(customer.creditBalance),
        customer._count.orders,
        customer.createdAt.toISOString(),
      ])
    );
    filename = "customers.csv";
  } else if (type === "expenses") {
    const expenses = await prisma.expense.findMany({
      where: { expenseDate: { gte: from, lte: to } },
      orderBy: { expenseDate: "desc" },
    });
    csv = toCsv(
      [
        "date",
        "category",
        "description",
        "paidTo",
        "paymentMethod",
        "reference",
        "amount",
      ],
      expenses.map((row) => [
        row.expenseDate.toISOString(),
        row.category,
        row.description,
        row.paidTo ?? "",
        row.paymentMethod ?? "",
        row.reference ?? "",
        Number(row.amount),
      ])
    );
    filename = `expenses-${from.toISOString().slice(0, 10)}.csv`;
  } else if (type === "purchases") {
    const purchases = await prisma.purchase.findMany({
      where: { createdAt: { gte: from, lte: to } },
      orderBy: { createdAt: "desc" },
      include: {
        supplier: { select: { name: true } },
        location: { select: { name: true } },
        items: { select: { quantity: true, unitCost: true } },
      },
    });
    csv = toCsv(
      [
        "date",
        "supplier",
        "invoiceNo",
        "location",
        "status",
        "total",
        "units",
      ],
      purchases.map((row) => [
        row.createdAt.toISOString(),
        row.supplier.name,
        row.invoiceNo ?? "",
        row.location.name,
        row.status,
        Number(row.total),
        row.items.reduce((sum, item) => sum + item.quantity, 0),
      ])
    );
    filename = `purchases-${from.toISOString().slice(0, 10)}.csv`;
  } else {
    return NextResponse.json({ error: "Unknown export type" }, { status: 400 });
  }

  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
