import { afterEach, beforeEach, describe, it } from '@test';
import { assert, assertEquals } from '@asserts';
import {
  PolymarketPriceSocket,
  type PolymarketPriceSocketEvent,
} from './PolymarketPriceSocket.ts';
import { collectUntil, MockFeedServer } from './fixtures/MockFeedServer.ts';
import { envArgs } from '@utils';
import { PolymarketUserSocket } from './PolymarketUserSocket.ts';
import { PolymarketError } from '../errors/mod.ts';

const CREDS = { apiKey: 'k', secret: 's', passphrase: 'p' };
const live = (seq: number, extra: Record<string, unknown> = {}) => ({
  v: 1,
  channel: 'price.crypto',
  seq,
  ts: 1788886177000 + seq,
  payload: {
    symbol: 'btcusd',
    value: 78794.15450441,
    full_accuracy_value: '78794.15450441',
    timestamp: 1788886177000 + seq,
    source: 'chainlink',
  },
  ...extra,
});

const isType = (t: string) => (e: PolymarketPriceSocketEvent) => e.type === t;

describe('PolymarketPriceSocket', () => {
  let server: MockFeedServer;
  let socket: PolymarketPriceSocket | undefined;

  beforeEach(async () => {
    server = await MockFeedServer.start();
  });
  afterEach(async () => {
    await socket?.close();
    socket = undefined;
    await server.stop();
  });

  it('authenticates, waits for authed, then subscribes', async () => {
    socket = new PolymarketPriceSocket({
      url: server.url(),
      auth: { apiCredentials: CREDS },
      subscriptions: [{
        channel: 'price.crypto.twap',
        filter: { symbol: 'BTCUSD', windowSeconds: 60 },
      }],
    });
    await socket.connect();
    const conn = await server.connection();
    await conn.waitFor((f) => f.includes('"op":"auth"'));
    assertEquals(conn.json()[0], {
      op: 'auth',
      rid: 'auth',
      auth: { apiKey: 'k', secret: 's', passphrase: 'p' },
    });
    await new Promise((r) => setTimeout(r, 50));
    assertEquals(conn.received.length, 1, 'no subscribe before authed');
    conn.send({ op: 'authed', rid: 'auth' });
    await conn.waitFor((f) => f.includes('"op":"subscribe"'));
    assertEquals(conn.json()[1], {
      op: 'subscribe',
      rid: 's1',
      subscriptions: [{
        channel: 'price.crypto.twap',
        filter: { symbol: 'btcusd', window_seconds: 60, provider: 'chainlink' },
      }],
    });
  });

  it('sends the Chainlink key as a top-level field of the first auth frame', async () => {
    socket = new PolymarketPriceSocket({
      url: server.url(),
      auth: { apiCredentials: CREDS, chainlinkApiKey: 'cl-user' },
    });
    await socket.connect();
    const conn = await server.connection();
    await conn.waitFor((f) => f.includes('"op":"auth"'));
    assertEquals(conn.json()[0], {
      op: 'auth',
      rid: 'auth',
      auth: { apiKey: 'k', secret: 's', passphrase: 'p' },
      chainlink_api_key: 'cl-user',
    });
  });

  it('refuses a Chainlink key the venue would reject or ignore', () => {
    const invalid = (auth: Record<string, unknown>) => {
      try {
        new PolymarketPriceSocket({ url: server.url(), auth });
      } catch (error) {
        assert(error instanceof PolymarketError);
        return error.code;
      }
    };
    assertEquals(invalid({ chainlinkApiKey: 'cl-user' }), 'INVALID_OPTIONS');
    assertEquals(
      invalid({ apiCredentials: CREDS, chainlinkApiKey: 'has space' }),
      'INVALID_OPTIONS',
    );
    assertEquals(
      invalid({ apiCredentials: CREDS, chainlinkApiKey: 'x'.repeat(513) }),
      'INVALID_OPTIONS',
    );
    assertEquals(
      invalid({ apiCredentials: CREDS, chainlinkApiKey: '' }),
      'INVALID_OPTIONS',
    );
  });

  it('defaults TWAP windows to 60s and never puts two subscriptions on one channel in a request', async () => {
    socket = new PolymarketPriceSocket({
      url: server.url(),
      subscriptions: [
        { channel: 'price.crypto', filter: { symbol: 'ethusd' } },
        { channel: 'price.crypto.twap', filter: { symbol: 'btcusd' } },
        {
          channel: 'price.crypto',
          filter: { symbol: 'btcusd', provider: 'pyth' },
        },
      ],
    });
    await socket.connect();
    const conn = await server.connection();
    await conn.waitFor(() => conn.json().length === 2);
    assertEquals(conn.json(), [
      {
        op: 'subscribe',
        rid: 's1',
        subscriptions: [
          {
            channel: 'price.crypto',
            filter: { symbol: 'ethusd', provider: 'chainlink' },
          },
          {
            channel: 'price.crypto.twap',
            filter: {
              symbol: 'btcusd',
              window_seconds: 60,
              provider: 'chainlink',
            },
          },
        ],
      },
      {
        op: 'subscribe',
        rid: 's2',
        subscriptions: [{
          channel: 'price.crypto',
          filter: { symbol: 'btcusd', provider: 'pyth' },
        }],
      },
    ]);
    socket.subscribe('price.equity.twap', { symbol: 'EURUSD' });
    await conn.waitFor(() => conn.json().length === 3);
    assertEquals(conn.json()[2], {
      op: 'subscribe',
      rid: 's3',
      subscriptions: [{
        channel: 'price.equity.twap',
        filter: { symbol: 'eurusd', window_seconds: 60, provider: 'chainlink' },
      }],
    });
  });

  it('always names a provider on the price channels, passes binance through and sends none on price.polymarket', async () => {
    socket = new PolymarketPriceSocket({
      url: server.url(),
      subscriptions: [
        { channel: 'price.equity', filter: { symbol: 'aapl' } },
        {
          channel: 'price.crypto',
          filter: { symbol: 'btcusd', provider: 'binance' },
        },
        { channel: 'price.polymarket', filter: { assetId: '123' } },
      ],
    });
    await socket.connect();
    const conn = await server.connection();
    await conn.waitFor(() => conn.json().length === 1);
    assertEquals(conn.json()[0], {
      op: 'subscribe',
      rid: 's1',
      subscriptions: [
        {
          channel: 'price.equity',
          filter: { symbol: 'aapl', provider: 'chainlink' },
        },
        {
          channel: 'price.crypto',
          filter: { symbol: 'btcusd', provider: 'binance' },
        },
        { channel: 'price.polymarket', filter: { asset_id: '123' } },
      ],
    });
    // The default is part of the subscription's identity: unsubscribing
    // without a provider removes the defaulted one.
    socket.unsubscribe('price.equity', { symbol: 'aapl' });
    await conn.waitFor(() => conn.json().length === 2);
    assertEquals(conn.json()[1], {
      op: 'unsubscribe',
      subscriptions: [{
        channel: 'price.equity',
        filter: { symbol: 'aapl', provider: 'chainlink' },
      }],
    });
  });

  it('surfaces subscribed acks with the provider actually served', async () => {
    socket = new PolymarketPriceSocket({
      url: server.url(),
      includeRaw: true,
      subscriptions: [{
        channel: 'price.crypto',
        filter: { symbol: 'btcusd', provider: 'pyth' },
      }],
    });
    const it = socket[Symbol.asyncIterator]();
    await collectUntil(it, isType('connected'));
    const conn = await server.connection();
    await conn.waitFor((f) => f.includes('subscribe'));
    // The pin could not be served: the venue falls back and says so.
    conn.send({
      op: 'subscribed',
      channel: 'price.crypto',
      rid: 's1',
      provider: 'chainlink',
    });
    const events = await collectUntil(it, isType('subscribed'));
    const ack = events.at(-1);
    assert(ack?.type === 'subscribed');
    assertEquals(ack.data, {
      channel: 'price.crypto',
      provider: 'chainlink',
      rid: 's1',
      filters: [{ symbol: 'btcusd', provider: 'pyth' }],
    });
    assert(ack.raw?.includes('"provider":"chainlink"'));
  });

  it('delivers equity market_status, including a carried-forward status change with a repeated timestamp', async () => {
    socket = new PolymarketPriceSocket({
      url: server.url(),
      subscriptions: [{ channel: 'price.equity', filter: { symbol: 'aapl' } }],
    });
    const it = socket[Symbol.asyncIterator]();
    await collectUntil(it, isType('connected'));
    const conn = await server.connection();
    await conn.waitFor((f) => f.includes('subscribe'));
    const point = (seq: number, extra: Record<string, unknown>) => ({
      v: 1,
      channel: 'price.equity',
      seq,
      ts: 1792526399800,
      payload: {
        symbol: 'aapl',
        value: 262.71,
        full_accuracy_value: '262.71',
        timestamp: 1792526399800,
        received_at: 1792526401200,
        source: 'pyth',
        ...extra,
      },
    });
    conn.send({
      v: 1,
      channel: 'price.equity',
      seq: 1,
      ts: 1792526399800,
      snapshot: true,
      payload: {
        symbol: 'aapl',
        source: 'pyth',
        market_status: 'open',
        data: [{
          value: 262.71,
          full_accuracy_value: '262.71',
          timestamp: 1792526399800,
        }],
      },
    });
    conn.send(point(2, { market_status: 'open' }));
    conn.send(point(3, { market_status: 'closed', is_carried_forward: true }));
    const events = await collectUntil(
      it,
      (e) => e.type === 'price' && e.seq === 3,
    );
    const data = events.filter((e) =>
      e.type === 'price' || e.type === 'price_snapshot'
    );
    assertEquals(data.length, 3);
    const [snap, open, closed] = data;
    assert(snap?.type === 'price_snapshot');
    assertEquals(snap.data.marketStatus, 'open');
    assert(open?.type === 'price' && closed?.type === 'price');
    assertEquals(open.data.timestamp, closed.data.timestamp);
    assertEquals(closed.data.marketStatus, 'closed');
    assertEquals(closed.data.isCarriedForward, true);
  });

  it('records the settlement TWAP stream at full precision', async () => {
    socket = new PolymarketPriceSocket({
      url: server.url(),
      includeRaw: true,
      subscriptions: [{
        channel: 'price.crypto.twap',
        filter: { symbol: 'btcusd' },
      }],
    });
    const it = socket[Symbol.asyncIterator]();
    await collectUntil(it, isType('connected'));
    const conn = await server.connection();
    await conn.waitFor((f) => f.includes('subscribe'));
    conn.send({
      v: 1,
      channel: 'price.crypto.twap',
      seq: 1,
      ts: 1788973002000,
      payload: {
        symbol: 'btcusd',
        value: 64120.70000000001,
        full_accuracy_value: '64120.700000000012345678',
        timestamp: 1788973002000,
        window_seconds: 60,
        source: 'chainlink',
      },
    });
    const events = await collectUntil(it, isType('price'));
    const twap = events.at(-1);
    assert(twap?.type === 'price');
    assertEquals(twap.channel, 'price.crypto.twap');
    assertEquals(twap.data.fullAccuracyValue, '64120.700000000012345678');
    assertEquals(twap.data.windowSeconds, 60);
    assertEquals(twap.venueTimestamp, 1788973002000);
    assert(twap.raw?.includes('64120.700000000012345678'));
    assert(typeof twap.receivedAt === 'number');
  });

  it('parses snapshot batches and live points, and reports seq gaps and drops', async () => {
    socket = new PolymarketPriceSocket({
      url: server.url(),
      subscriptions: [{
        channel: 'price.crypto',
        filter: { symbol: 'btcusd' },
      }],
    });
    const it = socket[Symbol.asyncIterator]();
    await collectUntil(it, isType('connected'));
    const conn = await server.connection();
    await conn.waitFor((f) => f.includes('subscribe'));
    conn.send({ op: 'subscribed', channel: 'price.crypto' });
    conn.send({
      v: 1,
      channel: 'price.crypto',
      seq: 1,
      ts: 1788886177000,
      snapshot: true,
      payload: {
        symbol: 'btcusd',
        source: 'chainlink',
        data: [{ value: 1, full_accuracy_value: '1', timestamp: 1 }],
      },
    });
    conn.send(live(2));
    conn.send(live(4, { dropped: 3 }));
    const events = await collectUntil(
      it,
      (e) => e.type === 'price' && e.seq === 4,
    );
    const types = events.map((e) => e.type);
    assertEquals(types, [
      'subscribed',
      'price_snapshot',
      'price',
      'gap',
      'gap',
      'price',
    ]);
    const snapshot = events[1];
    assert(snapshot?.type === 'price_snapshot' && snapshot.snapshot);
    assertEquals(snapshot.data.data[0]?.fullAccuracyValue, '1');
    const price = events[2];
    assert(price?.type === 'price');
    assertEquals(price.data.fullAccuracyValue, '78794.15450441');
    const seqGap = events[3];
    assert(
      seqGap?.type === 'gap' && seqGap.expected === 3 && seqGap.received === 4,
    );
    const dropGap = events[4];
    assert(dropGap?.type === 'gap' && dropGap.missed === 3);
  });

  it('parses price.polymarket top-of-book', async () => {
    socket = new PolymarketPriceSocket({ url: server.url() });
    const it = socket[Symbol.asyncIterator]();
    await collectUntil(it, isType('connected'));
    (await server.connection()).send({
      v: 1,
      channel: 'price.polymarket',
      seq: 1,
      ts: 5,
      payload: {
        market: '0xc',
        asset_id: '1',
        best_bid: '0.4',
        best_ask: '0.41',
        hash: 'h',
        timestamp: 5,
      },
    });
    const events = await collectUntil(it, isType('best_bid_ask'));
    const bba = events.at(-1);
    assert(bba?.type === 'best_bid_ask');
    assertEquals([bba.data.bestBid, bba.data.bestAsk], [0.4, 0.41]);
  });

  it('auth_invalid is fatal', async () => {
    socket = new PolymarketPriceSocket({
      url: server.url(),
      auth: { apiCredentials: CREDS },
    });
    const it = socket[Symbol.asyncIterator]();
    await collectUntil(it, isType('connected'));
    (await server.connection()).send({
      op: 'error',
      code: 'auth_invalid',
      rid: 'auth',
    });
    const events = await collectUntil(it, () => false);
    const fatal = events.at(-1);
    assert(fatal?.type === 'error' && fatal.fatal);
    assertEquals(fatal.error.code, 'SOCKET_AUTH_FAILED');
  });

  it('close 4008 is fatal; close 4003 reconnects', async () => {
    socket = new PolymarketPriceSocket({
      url: server.url(),
      reconnect: { initialDelayMs: 5, maxDelayMs: 10 },
    });
    const it = socket[Symbol.asyncIterator]();
    await collectUntil(it, isType('connected'));
    (await server.connection(1)).close(4003, 'draining');
    await collectUntil(it, (e) => e.type === 'connected' && e.reconnected);
    (await server.connection(2)).close(4008, 'rate_limited');
    const events = await collectUntil(it, () => false);
    const fatal = events.at(-1);
    assert(fatal?.type === 'error' && fatal.fatal);
    assertEquals(fatal.error.code, 'SOCKET_VENUE_ERROR');
  });

  it('reports non-fatal venue error acks', async () => {
    socket = new PolymarketPriceSocket({ url: server.url() });
    const it = socket[Symbol.asyncIterator]();
    await collectUntil(it, isType('connected'));
    (await server.connection()).send({
      op: 'error',
      code: 'bad_filter',
      channel: 'price.crypto',
    });
    const events = await collectUntil(it, isType('error'));
    const err = events.at(-1);
    assert(err?.type === 'error' && !err.fatal);
    assertEquals(err.error.getContextValue('venueCode'), 'bad_filter');
    assertEquals(err.error.code, 'SOCKET_VENUE_ERROR');
  });

  it('reports a refused subscription as a typed, non-fatal error naming it, and keeps streaming the rest', async () => {
    socket = new PolymarketPriceSocket({
      url: server.url(),
      subscriptions: [
        { channel: 'price.crypto.twap', filter: { symbol: 'btcusd' } },
        {
          channel: 'price.crypto',
          filter: { symbol: 'btcusd', provider: 'pyth' },
        },
        {
          channel: 'price.crypto',
          filter: { symbol: 'hypeusd', provider: 'pyth' },
        },
      ],
    });
    const it = socket[Symbol.asyncIterator]();
    await collectUntil(it, isType('connected'));
    const conn = await server.connection();
    await conn.waitFor(() => conn.json().length === 2);
    // s1 carries the TWAP and btcusd; s2 carries hypeusd (one per channel).
    conn.send({
      op: 'error',
      code: 'chainlink_key_required',
      status: 4010,
      channel: 'price.crypto.twap',
      rid: 's1',
    });
    conn.send({
      op: 'subscribed',
      channel: 'price.crypto',
      rid: 's1',
      provider: 'pyth',
    });
    // hypeusd's pyth pin falls back to Chainlink, which needs the key.
    conn.send({
      op: 'error',
      code: 'chainlink_key_required',
      status: 4010,
      channel: 'price.crypto',
      rid: 's2',
    });
    conn.send(live(1));
    const events = await collectUntil(it, isType('price'));
    const refusals = events.filter((e) => e.type === 'error');
    assertEquals(refusals.length, 2);
    for (const e of refusals) {
      assert(e.type === 'error' && !e.fatal);
      assertEquals(e.error.code, 'SOCKET_SUBSCRIPTION_REFUSED');
      assertEquals(e.error.context.venueCode, 'chainlink_key_required');
      assertEquals(e.error.context.status, 4010);
    }
    const [twap, hype] = refusals;
    assert(twap?.type === 'error' && hype?.type === 'error');
    assertEquals(twap.error.context.channel, 'price.crypto.twap');
    assertEquals(twap.error.context.rid, 's1');
    assertEquals(twap.error.context.filters, [
      { symbol: 'btcusd', window_seconds: 60, provider: 'chainlink' },
    ]);
    assertEquals(hype.error.context.filters, [{
      symbol: 'hypeusd',
      provider: 'pyth',
    }]);
    assert(hype.error.message.includes('auth.chainlinkApiKey'));
    assert(events.some((e) => e.type === 'subscribed'));
    assertEquals(socket.state, 'open');
  });

  it('types provider_required too', async () => {
    socket = new PolymarketPriceSocket({
      url: server.url(),
      subscriptions: [{
        channel: 'price.crypto',
        filter: { symbol: 'btcusd' },
      }],
    });
    const it = socket[Symbol.asyncIterator]();
    await collectUntil(it, isType('connected'));
    const conn = await server.connection();
    await conn.waitFor((f) => f.includes('subscribe'));
    conn.send({
      op: 'error',
      code: 'provider_required',
      status: 4011,
      channel: 'price.crypto',
      rid: 's1',
    });
    const events = await collectUntil(it, isType('error'));
    const err = events.at(-1);
    assert(err?.type === 'error' && !err.fatal);
    assertEquals(err.error.code, 'SOCKET_SUBSCRIPTION_REFUSED');
    assertEquals(err.error.context.venueCode, 'provider_required');
    assertEquals(err.error.context.status, 4011);
  });
});

// ── Live ─────────────────────────────────────────────────────────────────────
// Needs CLOB L2 API credentials. Read-only: authenticates and streams one
// public reference price; never places or cancels an order.

const liveEnv = envArgs();
const apiCredentials = {
  apiKey: liveEnv.get('CONNECTOR_POLYMARKET_API_KEY') ?? '',
  secret: liveEnv.get('CONNECTOR_POLYMARKET_API_SECRET') ?? '',
  passphrase: liveEnv.get('CONNECTOR_POLYMARKET_API_PASSPHRASE') ?? '',
};
const liveTestsEnabled = Object.values(apiCredentials).every((v) => !!v);
/** Chainlink Data Streams key ("Username") — optional. */
const chainlinkApiKey = liveEnv.get('CONNECTOR_POLYMARKET_CHAINLINK_API_KEY');

describe({
  name: 'Polymarket sockets (authenticated) — live',
  ignore: !liveTestsEnabled,
  bun: false,
  node: false,
  fn: () => {
    it('PolyBolt: streams BTC pinned to Binance and to Pyth without a Chainlink key', async () => {
      const socket = new PolymarketPriceSocket({
        auth: { apiCredentials },
        subscriptions: [
          {
            channel: 'price.crypto',
            filter: { symbol: 'btcusd', provider: 'binance' },
          },
          {
            channel: 'price.crypto',
            filter: { symbol: 'btcusd', provider: 'pyth' },
          },
        ],
        signal: AbortSignal.timeout(20_000),
      });
      const served = new Set<string>();
      const sources = new Set<string>();
      for await (const event of socket) {
        if (event.type === 'error' || event.type === 'invalid') {
          throw event.error;
        }
        if (event.type === 'subscribed' && event.data.provider) {
          served.add(event.data.provider);
        }
        if (event.type === 'price' || event.type === 'price_snapshot') {
          sources.add(event.data.source);
        }
        if (sources.size === 2) break;
      }
      assertEquals([...served].sort(), ['binance', 'pyth']);
      assertEquals([...sources].sort(), ['binance', 'pyth']);
    });

    // Chainlink-served streams need a Chainlink key (documented from
    // 2026-11-30, not yet enforced on 2026-12-05). Without one, a typed
    // refusal is the other acceptable outcome.
    it(
      'PolyBolt: streams the Chainlink BTC 60s TWAP at full precision (or refuses it, typed, without a key) and names the served provider of a Pyth pin',
      async () => {
        const socket = new PolymarketPriceSocket({
          auth: {
            apiCredentials,
            ...(chainlinkApiKey && { chainlinkApiKey }),
          },
          subscriptions: [
            { channel: 'price.crypto.twap', filter: { symbol: 'btcusd' } },
            {
              channel: 'price.crypto',
              filter: { symbol: 'btcusd', provider: 'pyth' },
            },
          ],
          signal: AbortSignal.timeout(20_000),
        });
        let twap: string | undefined;
        let pinnedSource: string | undefined;
        const acks: string[] = [];
        for await (const event of socket) {
          if (
            event.type === 'error' && !chainlinkApiKey &&
            event.error.code === 'SOCKET_SUBSCRIPTION_REFUSED' &&
            event.error.context.venueCode === 'chainlink_key_required'
          ) {
            assert(!event.fatal);
            return;
          }
          if (event.type === 'error' || event.type === 'invalid') {
            throw event.error;
          }
          if (event.type === 'subscribed') acks.push(event.data.channel);
          if (event.type !== 'price' && event.type !== 'price_snapshot') {
            continue;
          }
          if (event.channel === 'price.crypto') {
            pinnedSource = event.data.source;
          }
          if (event.channel !== 'price.crypto.twap') continue;
          if (event.type === 'price') twap = event.data.fullAccuracyValue;
          else {
            assertEquals(event.data.windowSeconds, 60);
            twap = event.data.data.at(-1)?.fullAccuracyValue ?? twap;
          }
          if (twap && pinnedSource) break;
        }
        assert(twap && /^\d+\.\d+$/.test(twap), `twap ${twap}`);
        assert(pinnedSource, 'no price.crypto point');
        assertEquals(acks.sort(), ['price.crypto', 'price.crypto.twap']);
      },
    );

    it('user channel: authenticates and stays connected', async () => {
      const socket = new PolymarketUserSocket({
        auth: { apiCredentials },
        signal: AbortSignal.timeout(8_000),
      });
      const types: string[] = [];
      for await (const event of socket) {
        types.push(event.type);
        if (event.type === 'error' || event.type === 'invalid') {
          throw event.error;
        }
      }
      assertEquals(types.filter((t) => t === 'connected').length, 1);
    });
  },
});
