import mongoose from "mongoose";

const QuickbooksTokenSchema = new mongoose.Schema(
  {
    accessToken: { type: String, required: true },
    refreshToken: { type: String, required: true },
    companyId: { type: String, required: true, index: true, unique: true },
    expiresIn: { type: Date, required: true },
  },
  { versionKey: false }
);

export const QuickbooksToken =
  mongoose.models.QuickbooksToken ||
  mongoose.model("QuickbooksToken", QuickbooksTokenSchema, "QuickbooksTokens");
