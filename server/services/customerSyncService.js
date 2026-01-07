import { Customer } from "../models/Customer.js";

function parseDate(value) {
  if (!value || typeof value !== "string") return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

function toCustomerDoc(qboCustomer) {
  const customerId = qboCustomer?.Id ? String(qboCustomer.Id) : "";
  const lastUpdated = parseDate(qboCustomer?.MetaData?.LastUpdatedTime);

  if (!customerId || !lastUpdated) return null;

  return {
    customerId,
    name: qboCustomer?.DisplayName ? String(qboCustomer.DisplayName) : "",
    email: qboCustomer?.PrimaryEmailAddr?.Address
      ? String(qboCustomer.PrimaryEmailAddr.Address)
      : "",
    lastUpdated,
  };
}

export async function syncCustomersFromQbo(qboCustomers) {
  if (!Array.isArray(qboCustomers) || qboCustomers.length === 0) return;

  const totalCount = await Customer.estimatedDocumentCount();
  const latest =
    totalCount > 0
      ? await Customer.findOne({})
          .sort({ lastUpdated: -1 })
          .select({ lastUpdated: 1 })
          .lean()
      : null;

  const latestLastUpdated =
    latest?.lastUpdated instanceof Date ? latest.lastUpdated : null;

  const docs = [];
  for (const qboCustomer of qboCustomers) {
    const doc = toCustomerDoc(qboCustomer);
    if (!doc) {
      console.error("Skipping invalid customer record");
      continue;
    }

    if (latestLastUpdated && doc.lastUpdated <= latestLastUpdated) continue;
    docs.push(doc);
  }

  if (docs.length === 0) return;

  const ops = docs.map((doc) => ({
    updateOne: {
      filter: {
        customerId: doc.customerId,
        lastUpdated: { $ne: doc.lastUpdated },
      },
      update: { $set: doc },
      upsert: true,
    },
  }));

  try {
    await Customer.bulkWrite(ops, { ordered: false });
  } catch (err) {
    console.error("Customer sync failed", err);
  }
}
