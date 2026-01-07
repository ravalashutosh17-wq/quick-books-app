import { QuickbooksToken } from "../models/QuickbooksToken.js";

function coerceExpiresAt(expiresInSeconds) {
  const seconds = Number(expiresInSeconds || 0);
  if (!Number.isFinite(seconds) || seconds <= 0) return new Date();
  return new Date(Date.now() + seconds * 1000);
}

export async function upsertTokensForCompany({
  companyId,
  accessToken,
  refreshToken,
  expiresInSeconds,
}) {
  if (!companyId || !accessToken || !refreshToken) return;

  const expiresIn = coerceExpiresAt(expiresInSeconds);
  await QuickbooksToken.updateOne(
    { companyId },
    {
      $set: {
        accessToken,
        refreshToken,
        companyId,
        expiresIn,
      },
    },
    { upsert: true }
  );
}

export async function upsertTokensFromRefresh({
  previousRefreshToken,
  nextAccessToken,
  nextRefreshToken,
  expiresInSeconds,
}) {
  if (!previousRefreshToken || !nextAccessToken) return;

  const existing = await QuickbooksToken.findOne({
    refreshToken: previousRefreshToken,
  })
    .select({ companyId: 1 })
    .lean();

  if (!existing?.companyId) return;

  await upsertTokensForCompany({
    companyId: existing.companyId,
    accessToken: nextAccessToken,
    refreshToken: nextRefreshToken || previousRefreshToken,
    expiresInSeconds,
  });
}
