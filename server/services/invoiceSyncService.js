import { Invoice } from "../models/Invoice.js";

function parseDate(value) {
  if (!value || typeof value !== "string") return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

function computeInvoiceStatus(invoice) {
  const totalAmt =
    typeof invoice?.TotalAmt === "number" ? invoice.TotalAmt : null;
  const balance = typeof invoice?.Balance === "number" ? invoice.Balance : null;

  if (balance === 0 && totalAmt !== null) return "Paid";
  if (totalAmt !== null) return "Open";
  return "";
}

function toInvoiceDoc(qboInvoice) {
  const invoiceId = qboInvoice?.Id ? String(qboInvoice.Id) : "";
  const lastUpdated = parseDate(qboInvoice?.MetaData?.LastUpdatedTime);
  const invoiceDate = parseDate(qboInvoice?.TxnDate);

  if (!invoiceId || !lastUpdated || !invoiceDate) return null;

  return {
    invoiceId,
    customerId: qboInvoice?.CustomerRef?.value
      ? String(qboInvoice.CustomerRef.value)
      : "",
    amount: typeof qboInvoice?.TotalAmt === "number" ? qboInvoice.TotalAmt : 0,
    status: computeInvoiceStatus(qboInvoice),
    invoiceDate,
    lastUpdated,
  };
}

export async function syncInvoicesFromQbo(qboInvoices) {
  if (!Array.isArray(qboInvoices) || qboInvoices.length === 0) return;

  const totalCount = await Invoice.estimatedDocumentCount();
  const latest =
    totalCount > 0
      ? await Invoice.findOne({})
          .sort({ lastUpdated: -1 })
          .select({ lastUpdated: 1 })
          .lean()
      : null;

  const latestLastUpdated =
    latest?.lastUpdated instanceof Date ? latest.lastUpdated : null;

  const docs = [];
  for (const qboInvoice of qboInvoices) {
    const doc = toInvoiceDoc(qboInvoice);
    if (!doc) {
      console.error("Skipping invalid invoice record");
      continue;
    }

    if (latestLastUpdated && doc.lastUpdated <= latestLastUpdated) continue;
    docs.push(doc);
  }

  if (docs.length === 0) return;

  const ops = docs.map((doc) => ({
    updateOne: {
      filter: {
        invoiceId: doc.invoiceId,
        lastUpdated: { $ne: doc.lastUpdated },
      },
      update: { $set: doc },
      upsert: true,
    },
  }));

  try {
    await Invoice.bulkWrite(ops, { ordered: false });
  } catch (err) {
    console.error("Invoice sync failed", err);
  }
}
