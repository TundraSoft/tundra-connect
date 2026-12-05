import { type BaseGuardian, Guardian } from '@guardian';

/** Fields Gamma sometimes serializes as a JSON-encoded string and sometimes as a native array (observed in the wild, not documented). */
const ARRAY_FIELDS = ['outcomes', 'outcomePrices', 'clobTokenIds'] as const;

/** Fields Gamma may omit entirely; the vendor's own default for each is `false`. */
const BOOLEAN_DEFAULT_FALSE_FIELDS = [
  'active',
  'closed',
  'archived',
  'negRisk',
] as const;

/**
 * Normalizes a `outcomes`/`outcomePrices`/`clobTokenIds` value to a plain
 * `string[]`: `null`/`undefined`/`''` become `[]`; a JSON-encoded string
 * (e.g. `'["Yes","No"]'`) is parsed; a native array passes through
 * unchanged (or, if parsing fails, is left for {@link Guardian.array} to
 * reject with a clear error).
 */
function normalizeStringOrArray(value: unknown): unknown {
  if (value === undefined || value === null || value === '') return [];
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      return value;
    }
  }
  return value;
}

/**
 * Pre-validation fixup for a raw Gamma market object — see
 * {@link ARRAY_FIELDS} and {@link BOOLEAN_DEFAULT_FALSE_FIELDS}. Applied via
 * `Guardian.preprocess` on the WHOLE object rather than per-field: a
 * per-field `Guardian.preprocess` composed as an `Guardian.object()` value
 * does not correctly run before that field's own type check (verified
 * empirically against `@tundralibs/guardian@1.1.0` — a field-level
 * preprocess guard sees the raw wire value skip its transform and hit the
 * inner schema's type check directly), so every field this connect needs
 * to reshape is fixed up here, upfront, on a plain object.
 */
function normalizeGammaMarket(raw: unknown): unknown {
  if (typeof raw !== 'object' || raw === null) return raw;
  const obj: Record<string, unknown> = { ...(raw as Record<string, unknown>) };
  for (const key of ARRAY_FIELDS) {
    obj[key] = normalizeStringOrArray(obj[key]);
  }
  for (const key of BOOLEAN_DEFAULT_FALSE_FIELDS) {
    if (obj[key] === undefined || obj[key] === null) obj[key] = false;
  }
  return obj;
}

/**
 * Per-market fee schedule — present when the market has fees enabled. The
 * only source a fee calculation may use (Polymarket, 2026-03-31): rates
 * differ by category and change over time, so never hard-code one.
 */
export type FeeSchedule = {
  /** Fee rate `feeRate` in `fee = shares × feeRate × (p × (1 − p))^exponent` (e.g. `0.05` on BTC 5m/15m up/down). */
  rate: number;
  /** Exponent applied to the price component `p × (1 − p)`; `1` on every live market. */
  exponent: number;
  /** Fraction of taker fees returned to resting makers (e.g. `0.2` = 20%); absent or `null` means none. */
  rebateRate?: number | null;
  /** `true`: only takers pay, makers pay nothing (and earn the rebate). Absent or `null` reads as `false`. */
  takerOnly?: boolean | null;
};

/**
 * Schema for a market's fee schedule.
 *
 * @example
 * ```typescript
 * import { FeeScheduleSchemaObject } from '@tundraconnect/polymarket/schemas';
 *
 * const [error, fees] = FeeScheduleSchemaObject.safeParse({
 *   rate: 0.05, exponent: 1, takerOnly: true, rebateRate: 0.2,
 * });
 * ```
 */
export const FeeScheduleSchemaObject: BaseGuardian<FeeSchedule> = Guardian
  .object({
    rate: Guardian.number(),
    exponent: Guardian.number(),
    rebateRate: Guardian.number().nullable().optional(),
    takerOnly: Guardian.boolean().strict().nullable().optional(),
  }).passthrough().describe({
    title: 'Fee schedule',
    description: 'Per-market taker fee curve and maker rebate share.',
  });

/**
 * An up/down market's settlement configuration: which asset, which
 * window, and whether the open and settlement prices come from a TWAP.
 * Crypto markets read `twapEnabled: true, twapLookbackSeconds: 60` — they
 * settle on PolyBolt's `price.crypto.twap` stream (Chainlink). Gamma also
 * lists non-TWAP up/down markets under this key (e.g. `xag`, silver:
 * `twapEnabled: false` and no `twapLookbackSeconds`).
 */
export type CryptoMarketConfig = {
  /** e.g. `btc-5m-twap-60`. */
  id?: string;
  /** Lower-case asset, e.g. `btc` (PolyBolt symbol `btcusd`). */
  asset: string;
  /** Market window, e.g. `5m`, `15m`, `4h`. */
  duration: string;
  twapEnabled: boolean;
  /** Averaging window of the settlement TWAP, seconds — absent when `twapEnabled` is `false`. */
  twapLookbackSeconds?: number | null;
};

/**
 * Schema for a Gamma market's `cryptoMarketConfig`.
 *
 * @example
 * ```typescript
 * import { CryptoMarketConfigSchemaObject } from '@tundraconnect/polymarket/schemas';
 *
 * const [error, config] = CryptoMarketConfigSchemaObject.safeParse({
 *   id: 'btc-5m-twap-60', asset: 'btc', duration: '5m', twapEnabled: true, twapLookbackSeconds: 60,
 * });
 * ```
 */
export const CryptoMarketConfigSchemaObject: BaseGuardian<CryptoMarketConfig> =
  Guardian.object({
    id: Guardian.string().optional(),
    asset: Guardian.string(),
    duration: Guardian.string(),
    twapEnabled: Guardian.boolean().strict(),
    twapLookbackSeconds: Guardian.number().nullable().optional(),
  }).passthrough().describe({
    title: 'Crypto market config',
    description:
      'Asset, window and TWAP settlement settings of a crypto up/down market.',
  });

/**
 * A Gamma event's `eventMetadata` — an open, per-category bag (sports
 * events carry fixture ids, for instance). Crypto up/down events carry the
 * official settlement values, keyless: `priceToBeat` once the window has
 * started and `finalPrice` once it has resolved. Both are the Chainlink
 * 60-second TWAP at the window's start and end — the same stream as
 * PolyBolt's `price.crypto.twap` — but Gamma sends them as JSON numbers,
 * so they carry float precision, not the exact decimal
 * (`fullAccuracyValue`) the stream publishes.
 */
export type GammaEventMetadata = {
  /** Up/down events: the window's opening TWAP. Absent until the window starts. */
  priceToBeat?: number | null;
  /** Up/down events: the window's closing TWAP. Absent until the event resolves. */
  finalPrice?: number | null;
};

/**
 * Schema for a Gamma event's `eventMetadata`.
 *
 * @example
 * ```typescript
 * import { GammaEventMetadataSchemaObject } from '@tundraconnect/polymarket/schemas';
 *
 * const [error, meta] = GammaEventMetadataSchemaObject.safeParse({
 *   priceToBeat: 42772.7200273273, finalPrice: 42785.352856802616,
 * });
 * ```
 */
export const GammaEventMetadataSchemaObject: BaseGuardian<GammaEventMetadata> =
  Guardian.object({
    priceToBeat: Guardian.number().nullable().optional(),
    finalPrice: Guardian.number().nullable().optional(),
  }).passthrough().describe({
    title: 'Gamma event metadata',
    description:
      'Per-category event metadata; up/down events carry priceToBeat and finalPrice.',
  });

/**
 * The parent event Gamma embeds in each market's `events` array (a
 * subset of the event's fields; the rest pass through).
 */
export type GammaMarketEvent = {
  id?: string;
  slug?: string;
  title?: string;
  /** Recurring series, e.g. `btc-up-or-down-5m`. */
  seriesSlug?: string | null;
  /** Up/down events: the trading window's start, ISO-8601. */
  startTime?: string | null;
  endDate?: string | null;
  closed?: boolean | null;
  /** See {@link GammaEventMetadata}. */
  eventMetadata?: GammaEventMetadata | null;
};

/**
 * Schema for an event embedded in a Gamma market.
 *
 * @example
 * ```typescript
 * import { GammaMarketEventSchemaObject } from '@tundraconnect/polymarket/schemas';
 *
 * const [error, event] = GammaMarketEventSchemaObject.safeParse({
 *   id: '1506395', slug: 'btc-updown-5m-1796484000',
 *   eventMetadata: { priceToBeat: 42772.7200273273 },
 * });
 * ```
 */
export const GammaMarketEventSchemaObject: BaseGuardian<GammaMarketEvent> =
  Guardian.object({
    id: Guardian.string().optional(),
    slug: Guardian.string().optional(),
    title: Guardian.string().optional(),
    seriesSlug: Guardian.string().nullable().optional(),
    startTime: Guardian.string().nullable().optional(),
    endDate: Guardian.string().nullable().optional(),
    closed: Guardian.boolean().strict().nullable().optional(),
    eventMetadata: GammaEventMetadataSchemaObject.nullable().optional(),
  }).passthrough().describe({
    title: 'Gamma market event',
    description: 'The parent event embedded in a Gamma market.',
  });

/**
 * A Gamma market entry. This models the subset of the ~90-field vendor
 * payload this connect actively validates — additional vendor fields pass
 * through unvalidated (`.passthrough()`) rather than being stripped, so
 * callers who need a field this schema doesn't model yet can still reach
 * it on the parsed object.
 */
export type GammaMarket = {
  id: string;
  question: string;
  conditionId: string;
  slug: string;
  description?: string;
  /** ISO-8601. Kept as-is so callers can format per their own locale. */
  startDate?: string;
  endDate?: string;
  /** Actual trading-window start, ISO-8601 — distinct from `startDate`, which can be the listing date for a recurring/rolling market. */
  eventStartTime?: string | null;
  outcomes: string[];
  outcomePrices: string[];
  clobTokenIds: string[];
  active: boolean;
  closed: boolean;
  archived: boolean;
  /**
   * UMA oracle finality. `closed` is only a trading flag —
   * `outcomePrices` hold book/last-trade values until the oracle settles
   * them to an exact `"1"`/`"0"`; this is the only signal in the payload
   * that the prices are truly final (`"resolved"`) rather than
   * `"proposed"`/`"disputed"`/absent.
   */
  umaResolutionStatus?: string | null;
  /** Best bid/ask aggregated across both outcomes (server-computed). For per-token bid/ask, use the CLOB. */
  bestBid?: number | null;
  bestAsk?: number | null;
  spread?: number | null;
  volume?: string | null;
  volumeNum?: number | null;
  volume24hr?: number | null;
  liquidityNum?: number | null;
  acceptingOrders?: boolean | null;
  enableOrderBook?: boolean | null;
  negRisk: boolean;
  /** Whether trading fees apply to this market. */
  feesEnabled?: boolean | null;
  /** The fee curve — read fees from here, see {@link FeeSchedule}. */
  feeSchedule?: FeeSchedule | null;
  /** Fee programme label, e.g. `crypto_fees_v2`, `sports_fees_v3`. */
  feeType?: string | null;
  /** Vendor base fee fields (integers). Not inputs to the `feeSchedule` formula. */
  takerBaseFee?: number | null;
  makerBaseFee?: number | null;
  /** Crypto up/down markets only: asset, window and TWAP settlement. */
  cryptoMarketConfig?: CryptoMarketConfig | null;
  /** How the market resolves, e.g. `oracle`. */
  resolutionMechanism?: string | null;
  /** What happens when the primary resolution cannot be made, e.g. `none`, `equal_split`. */
  fallbackResolutionType?: string | null;
  /** The book is cleared when the trading window opens at `eventStartTime`. */
  clearBookOnStart?: boolean | null;
  /** Request-for-quote trading enabled. */
  rfqEnabled?: boolean | null;
  /**
   * Position system: `v1` (ConditionalTokens — trade `clobTokenIds` on
   * CTF Exchange V2; split/merge/redeem via the CTF collateral adapters)
   * or `v2` (Polymarket Protocol V2 — trade `positionIds` on ExchangeV3,
   * domain version `"3"`; split/merge/redeem via the Router). See
   * `orderAsset` and `positionMarket`.
   */
  version?: string | null;
  /** Protocol V2 markets: outcome position ids, by outcome index. */
  positionIds?: string[] | null;
  /** Protocol V2 markets: `inactive` | `active` | `resolved` (V1 uses `umaResolutionStatus`). */
  resolutionStatus?: string | null;
  /**
   * The parent event(s). On up/down markets `events[0].eventMetadata`
   * carries `priceToBeat` and `finalPrice` — see {@link GammaEventMetadata}.
   */
  events?: GammaMarketEvent[] | null;
};

const _gammaMarket = Guardian.object({
  id: Guardian.string().minLength(1),
  question: Guardian.string(),
  conditionId: Guardian.string().minLength(1),
  slug: Guardian.string().minLength(1),
  description: Guardian.string().optional(),
  startDate: Guardian.string().optional(),
  endDate: Guardian.string().optional(),
  eventStartTime: Guardian.string().nullable().optional(),
  outcomes: Guardian.array(Guardian.string()),
  outcomePrices: Guardian.array(Guardian.string()),
  clobTokenIds: Guardian.array(Guardian.string()),
  active: Guardian.boolean(),
  closed: Guardian.boolean(),
  archived: Guardian.boolean(),
  umaResolutionStatus: Guardian.string().nullable().optional(),
  bestBid: Guardian.number().nullable().optional(),
  bestAsk: Guardian.number().nullable().optional(),
  spread: Guardian.number().nullable().optional(),
  volume: Guardian.string().nullable().optional(),
  volumeNum: Guardian.number().nullable().optional(),
  volume24hr: Guardian.number().nullable().optional(),
  liquidityNum: Guardian.number().nullable().optional(),
  acceptingOrders: Guardian.boolean().nullable().optional(),
  enableOrderBook: Guardian.boolean().nullable().optional(),
  negRisk: Guardian.boolean(),
  feesEnabled: Guardian.boolean().strict().nullable().optional(),
  feeSchedule: FeeScheduleSchemaObject.nullable().optional(),
  feeType: Guardian.string().nullable().optional(),
  takerBaseFee: Guardian.number().nullable().optional(),
  makerBaseFee: Guardian.number().nullable().optional(),
  cryptoMarketConfig: CryptoMarketConfigSchemaObject.nullable().optional(),
  resolutionMechanism: Guardian.string().nullable().optional(),
  fallbackResolutionType: Guardian.string().nullable().optional(),
  clearBookOnStart: Guardian.boolean().strict().nullable().optional(),
  rfqEnabled: Guardian.boolean().strict().nullable().optional(),
  version: Guardian.string().nullable().optional(),
  positionIds: Guardian.array(Guardian.string()).nullable().optional(),
  resolutionStatus: Guardian.string().nullable().optional(),
  events: Guardian.array(GammaMarketEventSchemaObject).nullable().optional(),
}).passthrough().describe({
  title: 'Gamma market',
  description:
    'A single Polymarket market as returned by the Gamma discovery API.',
});

/**
 * Schema for one market as returned by Gamma's `/markets`,
 * `/markets/keyset`, and `/markets/slug/{slug}` endpoints.
 *
 * @example
 * ```typescript
 * import { GammaMarketSchemaObject } from '@tundraconnect/polymarket/schemas';
 *
 * const [error, market] = GammaMarketSchemaObject.safeParse({
 *   id: '253591',
 *   question: 'Will BTC be up in the next 5 minutes?',
 *   conditionId: '0x1234...',
 *   slug: 'btc-updown-5m-1732012800',
 *   outcomes: '["Up","Down"]',
 *   outcomePrices: '["0.52","0.48"]',
 *   clobTokenIds: '["111...","222..."]',
 *   active: true,
 *   closed: false,
 *   archived: false,
 * });
 * ```
 */
export const GammaMarketSchemaObject: BaseGuardian<GammaMarket> = Guardian
  .preprocess(normalizeGammaMarket, _gammaMarket);

/** Response schema for Gamma's `/markets`/`/markets/keyset` endpoints — an array of {@link GammaMarketSchemaObject} entries. */
export type GammaMarketList = GammaMarket[];

/**
 * Schema for a page of Gamma markets.
 *
 * @example
 * ```typescript
 * import { GammaMarketListSchemaObject } from '@tundraconnect/polymarket/schemas';
 *
 * const [error, markets] = GammaMarketListSchemaObject.safeParse([]);
 * ```
 */
export const GammaMarketListSchemaObject: BaseGuardian<GammaMarketList> =
  Guardian.array(GammaMarketSchemaObject).describe({
    title: 'Gamma markets page',
    description: 'A page of Gamma market entries.',
  });

/**
 * Response shape for the `/markets/keyset` endpoint specifically — unlike
 * legacy `/markets` (a bare array, see {@link GammaMarketListSchemaObject}),
 * keyset wraps its page in an object carrying the pagination cursor.
 */
export type GammaMarketKeysetPage = {
  markets: GammaMarket[];
  /** Pass back as `after_cursor` to fetch the following page; absent/empty means this was the last page. */
  nextCursor?: string;
};

const _keysetPage = Guardian.object({
  markets: Guardian.array(GammaMarketSchemaObject),
  nextCursor: Guardian.string().optional(),
}).describe({
  title: 'Gamma markets keyset page',
  description: 'A cursor-paginated page of Gamma market entries.',
});

/**
 * Schema for the Gamma `/markets/keyset` response.
 *
 * @example
 * ```typescript
 * import { GammaMarketKeysetPageSchemaObject } from '@tundraconnect/polymarket/schemas';
 *
 * const [error, page] = GammaMarketKeysetPageSchemaObject.safeParse({ markets: [] });
 * ```
 */
export const GammaMarketKeysetPageSchemaObject: BaseGuardian<
  GammaMarketKeysetPage
> = Guardian.preprocess(
  (raw: unknown) => {
    if (typeof raw !== 'object' || raw === null) return raw;
    const obj = raw as Record<string, unknown>;
    return {
      markets: obj.markets ?? [],
      nextCursor: obj.next_cursor ?? obj.nextCursor,
    };
  },
  _keysetPage,
);

/**
 * A published market clarification — a note that resolves ambiguity in how
 * a market settles (Gamma `GET /market-clarifications`). Every field but
 * `id` may be `null`.
 */
export type GammaMarketClarification = {
  id: number;
  marketId?: number | null;
  eventId?: number | null;
  questionId?: string | null;
  /** The clarification text. */
  content?: string | null;
  /** `pending` | `queued` | `success` | `failed` | `cancelled`. */
  state?: string | null;
  /** Whether open orders were cleared when it was posted. */
  clearBook?: boolean | null;
  notifyDiscord?: boolean | null;
  showInFrontend?: boolean | null;
  adapterAddress?: string | null;
  negRiskRequestId?: string | null;
  /** The transaction that posted it. */
  txHash?: string | null;
  /** RFC 3339. */
  createdAt?: string | null;
  queuedAt?: string | null;
  scheduledFor?: string | null;
  txTimestamp?: string | null;
};

/** The `GET /market-clarifications` response — a bare array. */
export type GammaMarketClarificationList = GammaMarketClarification[];

/**
 * Schema for the Gamma `GET /market-clarifications` response.
 *
 * @example
 * ```typescript
 * import { GammaMarketClarificationListSchemaObject } from '@tundraconnect/polymarket/schemas';
 *
 * const [error, rows] = GammaMarketClarificationListSchemaObject.safeParse([
 *   { id: 23029, marketId: 4900727, state: 'success', content: 'Rules updated…' },
 * ]);
 * ```
 */
export const GammaMarketClarificationListSchemaObject: BaseGuardian<
  GammaMarketClarificationList
> = Guardian.array(
  Guardian.object({
    id: Guardian.number(),
    marketId: Guardian.number().nullable().optional(),
    eventId: Guardian.number().nullable().optional(),
    questionId: Guardian.string().nullable().optional(),
    content: Guardian.string().nullable().optional(),
    state: Guardian.string().nullable().optional(),
    clearBook: Guardian.boolean().strict().nullable().optional(),
    notifyDiscord: Guardian.boolean().strict().nullable().optional(),
    showInFrontend: Guardian.boolean().strict().nullable().optional(),
    adapterAddress: Guardian.string().nullable().optional(),
    negRiskRequestId: Guardian.string().nullable().optional(),
    txHash: Guardian.string().nullable().optional(),
    createdAt: Guardian.string().nullable().optional(),
    queuedAt: Guardian.string().nullable().optional(),
    scheduledFor: Guardian.string().nullable().optional(),
    txTimestamp: Guardian.string().nullable().optional(),
  }).passthrough(),
).describe({
  title: 'Gamma market clarifications',
  description: 'Published clarifications of how markets settle.',
});
