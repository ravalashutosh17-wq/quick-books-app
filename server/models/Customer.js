import mongoose from "mongoose";

const CustomerSchema = new mongoose.Schema(
  {
    customerId: { type: String, required: true, unique: true, index: true },
    name: { type: String, default: "" },
    email: { type: String, default: "" },
    lastUpdated: { type: Date, required: true, index: true },
  },
  { versionKey: false }
);

export const Customer =
  mongoose.models.Customer || mongoose.model("Customer", CustomerSchema);

