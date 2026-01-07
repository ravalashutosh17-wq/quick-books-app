import mongoose from "mongoose";

const InvoiceSchema = new mongoose.Schema(
  {
    invoiceId: { type: String, required: true, unique: true, index: true },
    customerId: { type: String, default: "" },
    amount: { type: Number, default: 0 },
    status: { type: String, default: "" },
    invoiceDate: { type: Date, required: true },
    lastUpdated: { type: Date, required: true, index: true },
  },
  { versionKey: false }
);

export const Invoice =
  mongoose.models.Invoice || mongoose.model("Invoice", InvoiceSchema);

