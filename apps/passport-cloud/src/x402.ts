/**
 * Reusable x402 v2 payment middleware & MCP payment guard for Passport Cloud.
 * Defaults to X402_MODE=mock with hard mainnet protection (X402_ALLOW_MAINNET must be "true").
 */

export type X402Mode = "mock" | "testnet" | "mainnet";

export interface X402Config {
  mode: X402Mode;
  network: string;
  payTo: string;
  asset: string;
  allowMainnet: boolean;
  prepaidKeys: Set<string>;
}

export interface PaymentRequirement {
  x402Version: 2;
  scheme: "exact";
  network: string;
  asset: string;
  payTo: string;
  maxAmountRequired: string;
  priceUsd: string;
  resource: string;
  description: string;
  mode: X402Mode;
  nonce: string;
  expiresAt: string;
}

export interface PaymentSignaturePayload {
  x402Version: 2;
  scheme: "exact";
  network: string;
  payTo: string;
  amount: string;
  payer: string;
  nonce: string;
  signature: string;
}

export interface PaymentReceiptHeader {
  settled: boolean;
  mode: X402Mode | "prepaid_credit";
  txHash: string;
  payer: string;
  network: string;
  amount: string;
  priceUsd: string;
  settledAt: string;
}

const USDC_BASE_SEPOLIA = "0x036CbD53842c5426634e7929541eC2318f3dCF7e";
const USDC_BASE_MAINNET = "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913";

export function usdToUsdcAtomic(usd: number): string {
  return String(Math.max(1, Math.round(usd * 1_000_000)));
}

export function encodeBase64Json(value: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

export function decodeBase64Json<T>(encoded: string): T | null {
  try {
    const binary = atob(encoded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(bytes)) as T;
  } catch {
    return null;
  }
}

export function loadX402Config(env: {
  X402_MODE?: string;
  X402_NETWORK?: string;
  X402_PAY_TO_TESTNET?: string;
  X402_PAY_TO_MAINNET?: string;
  X402_ALLOW_MAINNET?: string;
  X402_PREPAID_KEYS?: string;
}): X402Config {
  const rawMode = (env.X402_MODE ?? "mock").toLowerCase();
  const allowMainnet = env.X402_ALLOW_MAINNET === "true";

  let mode: X402Mode = "mock";
  if (rawMode === "testnet") mode = "testnet";
  else if (rawMode === "mainnet") {
    if (!allowMainnet) {
      throw new Error("mainnet_disabled: Set X402_ALLOW_MAINNET=true explicitly to enable live USDC settlement.");
    }
    mode = "mainnet";
  }

  const network =
    env.X402_NETWORK || (mode === "mainnet" ? "eip155:8453" : "eip155:84532");
  const payTo =
    mode === "mainnet"
      ? env.X402_PAY_TO_MAINNET || ""
      : env.X402_PAY_TO_TESTNET || "0x000000000000000000000000000000000000dEaD";
  const asset = mode === "mainnet" ? USDC_BASE_MAINNET : USDC_BASE_SEPOLIA;

  const prepaidKeys = new Set(
    (env.X402_PREPAID_KEYS ?? "")
      .split(",")
      .map((k) => k.trim())
      .filter((k) => k.startsWith("x402k_"))
  );

  return { mode, network, payTo, asset, allowMainnet, prepaidKeys };
}

export class X402TollGate {
  private readonly usedNonces = new Set<string>();

  constructor(public readonly config: X402Config) {}

  buildRequirement(params: {
    priceUsd: number;
    resource: string;
    description: string;
  }): PaymentRequirement {
    const nonceBytes = crypto.getRandomValues(new Uint8Array(10));
    const nonce = Array.from(nonceBytes)
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    return {
      x402Version: 2,
      scheme: "exact",
      network: this.config.network,
      asset: this.config.asset,
      payTo: this.config.payTo,
      maxAmountRequired: usdToUsdcAtomic(params.priceUsd),
      priceUsd: `$${params.priceUsd.toFixed(4).replace(/0+$/, "").replace(/\.$/, ".00")}`,
      resource: params.resource,
      description: params.description,
      mode: this.config.mode,
      nonce,
      expiresAt: new Date(Date.now() + 5 * 60_000).toISOString()
    };
  }

  verifyPayment(params: {
    priceUsd: number;
    authorizationHeader?: string | null;
    paymentSignatureHeader?: string | null;
    mcpPaymentMeta?: unknown;
  }): { ok: true; receipt: PaymentReceiptHeader } | { ok: false; reason: string } {
    const expectedAtomic = BigInt(usdToUsdcAtomic(params.priceUsd));

    // Rail 1: Prepaid API credit key (Bearer x402k_...)
    const auth = params.authorizationHeader?.trim() ?? "";
    if (auth.startsWith("Bearer x402k_")) {
      const token = auth.slice("Bearer ".length).trim();
      if (this.config.prepaidKeys.has(token) || (this.config.mode === "mock" && token === "x402k_demo_dev")) {
        return {
          ok: true,
          receipt: {
            settled: true,
            mode: "prepaid_credit",
            txHash: `credit_${crypto.randomUUID().replace(/-/g, "")}`,
            payer: `${token.slice(0, 12)}...`,
            network: "prepaid-credit",
            amount: String(expectedAtomic),
            priceUsd: `$${params.priceUsd.toFixed(4).replace(/0+$/, "").replace(/\.$/, ".00")}`,
            settledAt: new Date().toISOString()
          }
        };
      }
      return { ok: false, reason: "invalid_prepaid_key" };
    }

    // Rail 2: x402 v2 signature (HTTP header or MCP _meta["x402/payment"])
    let payload: PaymentSignaturePayload | null = null;
    if (params.paymentSignatureHeader) {
      payload = decodeBase64Json<PaymentSignaturePayload>(params.paymentSignatureHeader.trim());
    } else if (typeof params.mcpPaymentMeta === "string") {
      payload = decodeBase64Json<PaymentSignaturePayload>(params.mcpPaymentMeta);
    } else if (params.mcpPaymentMeta && typeof params.mcpPaymentMeta === "object") {
      payload = params.mcpPaymentMeta as PaymentSignaturePayload;
    }

    if (!payload) {
      return { ok: false, reason: "payment_required" };
    }

    if (payload.x402Version !== 2 || payload.scheme !== "exact") {
      return { ok: false, reason: "unsupported_x402_scheme" };
    }
    if (payload.network !== this.config.network) {
      return { ok: false, reason: `network_mismatch: expected ${this.config.network}` };
    }
    if (payload.payTo.toLowerCase() !== this.config.payTo.toLowerCase()) {
      return { ok: false, reason: "pay_to_mismatch" };
    }

    let paidAtomic: bigint;
    try {
      paidAtomic = BigInt(payload.amount);
    } catch {
      return { ok: false, reason: "invalid_amount" };
    }
    if (paidAtomic < expectedAtomic) {
      return { ok: false, reason: `insufficient_amount: need ${expectedAtomic}, got ${paidAtomic}` };
    }

    if (!payload.nonce || payload.nonce.length < 6) {
      return { ok: false, reason: "invalid_nonce" };
    }
    if (this.usedNonces.has(payload.nonce)) {
      return { ok: false, reason: "replay_detected" };
    }

    if (this.config.mode === "mock") {
      if (!payload.signature || !payload.signature.startsWith("mock_sig_")) {
        return { ok: false, reason: "invalid_mock_signature" };
      }
    } else if (!payload.signature || payload.signature.length < 16) {
      return { ok: false, reason: "invalid_signature" };
    }

    this.usedNonces.add(payload.nonce);
    return {
      ok: true,
      receipt: {
        settled: true,
        mode: this.config.mode,
        txHash: `0x${payload.nonce.padEnd(64, "0").slice(0, 64)}`,
        payer: payload.payer || "0x0000000000000000000000000000000000000001",
        network: this.config.network,
        amount: String(paidAtomic),
        priceUsd: `$${params.priceUsd.toFixed(4).replace(/0+$/, "").replace(/\.$/, ".00")}`,
        settledAt: new Date().toISOString()
      }
    };
  }
}

export function buildWellKnownX402Manifest(baseUrl: string, config: X402Config): Record<string, unknown> {
  const origin = baseUrl.replace(/\/$/, "");
  return {
    x402Version: 2,
    service: "EU Consent Passport Cloud & Cookie Friction Auditor",
    spec: "eu-consent-passport/1.0",
    mode: config.mode,
    network: config.network,
    asset: config.asset,
    payTo: config.payTo,
    mcpEndpoint: `${origin}/mcp`,
    llmsTxt: `${origin}/llms.txt`,
    endpoints: [
      {
        path: "/api/v1/audit/cmps",
        method: "GET",
        priceUsd: "$0.00",
        description: "List all 11 supported EU CMP signatures and programmatic bridge coverage."
      },
      {
        path: "/api/v1/audit/preview",
        method: "POST",
        priceUsd: "$0.00",
        description: "Free EU cookie friction preview on sample domains or inline HTML."
      },
      {
        path: "/api/v1/audit/deep",
        method: "POST",
        priceUsd: "$0.01",
        description: "Deep EU cookie compliance, CMP weight, Consent-or-Pay & EDPB dark-pattern audit."
      },
      {
        path: "/api/v1/audit/batch",
        method: "POST",
        priceUsd: "$0.008/domain",
        description: "Batch EU cookie compliance audit for up to 25 domains (dynamic x402 pricing)."
      }
    ]
  };
}
