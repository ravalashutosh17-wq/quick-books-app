import "dotenv/config";
import axios from "axios";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import crypto from "node:crypto";
import { connectMongo } from "./db/mongoose.js";
import {
  upsertTokensForCompany,
  upsertTokensFromRefresh,
} from "./services/tokenService.js";
import { syncCustomersFromQbo } from "./services/customerSyncService.js";
import { syncInvoicesFromQbo } from "./services/invoiceSyncService.js";

const app = express();

const PORT = Number(process.env.PORT || 4000);
const FRONTEND_BASE_URL =
  process.env.FRONTEND_BASE_URL || "http://localhost:4173";

const QBO_ENV = process.env.QBO_ENV || "sandbox";
const QBO_CLIENT_ID = process.env.QBO_CLIENT_ID || "";
const QBO_CLIENT_SECRET = process.env.QBO_CLIENT_SECRET || "";
const QBO_REDIRECT_URI =
  process.env.QBO_REDIRECT_URI ||
  `http://localhost:${PORT}/api/auth/qbo/callback`;
const QBO_MINORVERSION = process.env.QBO_MINORVERSION || "73";

const INTUIT_AUTHORIZE_URL = "https://appcenter.intuit.com/connect/oauth2";
const INTUIT_TOKEN_URL =
  "https://oauth.platform.intuit.com/oauth2/v1/tokens/bearer";

const QBO_API_BASE =
  QBO_ENV === "production"
    ? "https://quickbooks.api.intuit.com"
    : "https://sandbox-quickbooks.api.intuit.com";

connectMongo().catch((err) => {
  console.error("MongoDB connection failed", err);
});

app.use(cookieParser());
app.use(
  cors({
    origin: FRONTEND_BASE_URL,
    credentials: true,
  })
);
app.use(express.json({ limit: "1mb" }));

function getBasicAuthHeader() {
  const raw = `${QBO_CLIENT_ID}:${QBO_CLIENT_SECRET}`;
  const encoded = Buffer.from(raw, "utf8").toString("base64");
  return `Basic ${encoded}`;
}

function requireQboConfig() {
  if (!QBO_CLIENT_ID || !QBO_CLIENT_SECRET) {
    const error = new Error(
      "QuickBooks OAuth is not configured on the server."
    );
    error.status = 500;
    throw error;
  }
}

function pickFirstArray(maybeArray) {
  if (!maybeArray) return [];
  return Array.isArray(maybeArray) ? maybeArray : [maybeArray];
}

async function qboQueryAll({ realmId, accessToken, entity, updatedSince }) {
  const maxResults = 1000;
  let startPosition = 1;
  const all = [];

  while (true) {
    const where = updatedSince
      ? ` WHERE MetaData.LastUpdatedTime > '${updatedSince}'`
      : "";
    const query = `SELECT * FROM ${entity}${where} STARTPOSITION ${startPosition} MAXRESULTS ${maxResults}`;
    const url = `${QBO_API_BASE}/v3/company/${encodeURIComponent(
      realmId
    )}/query`;

    const res = await axios.get(url, {
      params: { query, minorversion: QBO_MINORVERSION },
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
    });

    const list = pickFirstArray(res.data?.QueryResponse?.[entity]);
    all.push(...list);

    if (list.length < maxResults) break;
    startPosition += maxResults;
  }

  return all;
}

function normalizeCustomer(customer) {
  return {
    id: customer?.Id ?? "",
    displayName: customer?.DisplayName ?? "",
    email: customer?.PrimaryEmailAddr?.Address ?? "",
    phone: customer?.PrimaryPhone?.FreeFormNumber ?? "",
    lastUpdatedTime: customer?.MetaData?.LastUpdatedTime ?? "",
  };
}

function normalizeInvoice(invoice) {
  const totalAmt =
    typeof invoice?.TotalAmt === "number" ? invoice.TotalAmt : null;
  const balance = typeof invoice?.Balance === "number" ? invoice.Balance : null;

  let status = "";
  if (balance === 0 && totalAmt !== null) status = "Paid";
  else if (totalAmt !== null) status = "Open";

  return {
    id: invoice?.Id ?? "",
    customerName: invoice?.CustomerRef?.name ?? "",
    amount: totalAmt ?? 0,
    status,
    invoiceDate: invoice?.TxnDate ?? "",
    lastUpdatedTime: invoice?.MetaData?.LastUpdatedTime ?? "",
  };
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

app.get("/api/auth/qbo/login", (req, res) => {
  requireQboConfig();

  const state = crypto.randomBytes(18).toString("hex");
  res.cookie("qb_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: false,
    maxAge: 10 * 60 * 1000,
  });

  const params = new URLSearchParams({
    client_id: QBO_CLIENT_ID,
    response_type: "code",
    scope: "com.intuit.quickbooks.accounting",
    redirect_uri: QBO_REDIRECT_URI,
    state,
  });

  res.redirect(`${INTUIT_AUTHORIZE_URL}?${params.toString()}`);
});

app.get("/api/auth/qbo/callback", async (req, res, next) => {
  try {
    requireQboConfig();

    const { code, realmId, state } = req.query;
    const expectedState = req.cookies?.qb_oauth_state;
    res.clearCookie("qb_oauth_state");

    if (!code || typeof code !== "string") {
      res.redirect(`${FRONTEND_BASE_URL}/login?error=missing_code`);
      return;
    }

    if (!realmId || typeof realmId !== "string") {
      res.redirect(`${FRONTEND_BASE_URL}/login?error=missing_realmId`);
      return;
    }

    if (!expectedState || expectedState !== state) {
      res.redirect(`${FRONTEND_BASE_URL}/login?error=state_mismatch`);
      return;
    }

    const body = new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: QBO_REDIRECT_URI,
    });

    const tokenRes = await axios.post(INTUIT_TOKEN_URL, body, {
      headers: {
        Authorization: getBasicAuthHeader(),
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
    });

    const { access_token, refresh_token, expires_in } = tokenRes.data || {};

    upsertTokensForCompany({
      companyId: realmId,
      accessToken: access_token || "",
      refreshToken: refresh_token || "",
      expiresInSeconds: expires_in,
    }).catch((err) => console.error("Token persistence failed", err));

    const redirectParams = new URLSearchParams({
      access_token: access_token || "",
      refresh_token: refresh_token || "",
      expires_in: String(expires_in || ""),
      realmId,
    });

    res.redirect(
      `${FRONTEND_BASE_URL}/auth/callback?${redirectParams.toString()}`
    );
  } catch (err) {
    next(err);
  }
});

app.post("/api/auth/qbo/refresh", async (req, res, next) => {
  try {
    requireQboConfig();

    const refresh_token = req.body?.refresh_token;
    if (!refresh_token || typeof refresh_token !== "string") {
      res.status(400).json({ error: "Missing refresh_token" });
      return;
    }

    const body = new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token,
    });

    const tokenRes = await axios.post(INTUIT_TOKEN_URL, body, {
      headers: {
        Authorization: getBasicAuthHeader(),
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
    });

    const nextAccessToken = tokenRes.data?.access_token || "";
    const nextRefreshToken = tokenRes.data?.refresh_token || "";
    const nextExpiresIn = tokenRes.data?.expires_in;

    upsertTokensFromRefresh({
      previousRefreshToken: refresh_token,
      nextAccessToken,
      nextRefreshToken,
      expiresInSeconds: nextExpiresIn,
    }).catch((err) => console.error("Token persistence failed", err));

    res.json(tokenRes.data);
  } catch (err) {
    next(err);
  }
});

app.get("/api/qbo/customers", async (req, res, next) => {
  try {
    const accessToken =
      req.headers.authorization?.replace(/^Bearer\s+/i, "") || "";
    const realmId = req.headers["x-realm-id"];
    const updatedSince = req.query.updatedSince;

    if (!accessToken) {
      res.status(401).json({ error: "Missing Authorization bearer token" });
      return;
    }
    if (!realmId || typeof realmId !== "string") {
      res.status(400).json({ error: "Missing X-Realm-Id header" });
      return;
    }

    const customers = await qboQueryAll({
      realmId,
      accessToken,
      entity: "Customer",
      updatedSince:
        typeof updatedSince === "string" && updatedSince
          ? updatedSince
          : undefined,
    });

    syncCustomersFromQbo(customers).catch((err) =>
      console.error("Customer persistence failed", err)
    );

    res.json({ customers: customers.map(normalizeCustomer) });
  } catch (err) {
    next(err);
  }
});

app.get("/api/qbo/invoices", async (req, res, next) => {
  try {
    const accessToken =
      req.headers.authorization?.replace(/^Bearer\s+/i, "") || "";
    const realmId = req.headers["x-realm-id"];
    const updatedSince = req.query.updatedSince;

    if (!accessToken) {
      res.status(401).json({ error: "Missing Authorization bearer token" });
      return;
    }
    if (!realmId || typeof realmId !== "string") {
      res.status(400).json({ error: "Missing X-Realm-Id header" });
      return;
    }

    const invoices = await qboQueryAll({
      realmId,
      accessToken,
      entity: "Invoice",
      updatedSince:
        typeof updatedSince === "string" && updatedSince
          ? updatedSince
          : undefined,
    });

    syncInvoicesFromQbo(invoices).catch((err) =>
      console.error("Invoice persistence failed", err)
    );

    res.json({ invoices: invoices.map(normalizeInvoice) });
  } catch (err) {
    next(err);
  }
});

app.use((err, _req, _res, next) => {
  // const status = typeof err?.status === "number" ? err.status : 500;
  const message =
    typeof err?.response?.data === "object"
      ? err.response.data
      : err?.message || "Server error";

  next({ message });
});

app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
});
