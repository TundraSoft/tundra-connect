#!/usr/bin/env node
/**
 * Cloudflare Workers smoke test.
 *
 * Every connect's README says it is Web-APIs-only and so runs on Cloudflare
 * Workers. The unit suites cannot prove that — `@tundralibs/compat/test` has
 * no Workers backend yet — so this script checks the claim directly:
 *
 * 1. Bundle each connect's `mod.ts` with esbuild (browser platform, resolving
 *    the workspace import aliases through `tsconfig.json`).
 * 2. Load the bundle inside real workerd via Miniflare, WITHOUT the
 *    `nodejs_compat` flag — the strict form of "Web-APIs-only".
 * 3. Construct a client with a stub `fetch` option (RESTler's transport
 *    hook) that answers 429, and push one request through the whole
 *    pipeline (option validation, auth injection, request signing, send,
 *    response handling). Miniflare's outbound service is a tripwire: a
 *    connect that drops the option, or sends a request around it, reaches
 *    the network and fails. The specs pick
 *    the calls that exercise each connect's riskiest runtime surface: SigV4,
 *    Azure Shared Key, the GCS RS256 JWT, Kalshi's RSA-PSS, Polymarket's
 *    secp256k1/EIP-712 signing, and Ed25519/ECDSA webhook verification.
 *
 * A spec passes when the call reaches `fetch` (so everything before the wire
 * ran in workerd) and then rejects with the connect's own error class — or,
 * for a webhook spec, rejects with the expected code without any fetch.
 *
 * Usage: node .github/scripts/workers-smoke.mjs [connect ...]
 */
import { generateKeyPairSync, sign } from 'node:crypto';
import { build } from 'esbuild';
import { Miniflare } from 'miniflare';

const COMPATIBILITY_DATE = '2025-09-01';

// Throwaway keys, generated per run, for the connects that sign with them.
const rsaPem = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey
  .export({ type: 'pkcs8', format: 'pem' });
const ed25519Hex = generateKeyPairSync('ed25519').publicKey
  .export({ format: 'der', type: 'spki' }).subarray(-32).toString('hex');
// A genuine DER signature, but over different bytes: it parses, so ECDSA
// verification really runs in workerd — and then (correctly) fails.
const p256 = generateKeyPairSync('ec', { namedCurve: 'P-256' });
const p256Spki = p256.publicKey.export({ format: 'der', type: 'spki' })
  .toString('base64');
const p256WrongSig = sign('sha256', Buffer.from('not the payload'), p256.privateKey)
  .toString('base64');

const q = (value) => JSON.stringify(value);

/**
 * One entry per request/verification to smoke-test. `make` and `call` are
 * JavaScript source run inside the worker (`lib` is the bundle's namespace,
 * `c` the client); `webhook` specs expect a rejection with `code` and no
 * network access at all.
 */
const SPECS = [
  { dir: 'affonso', error: 'AffonsoError', make: `new lib.Affonso({ auth: { type: 'BEARER', token: 'sk_live_test' } })`, call: `c.getProgram()` },
  { dir: 'affonso', error: 'AffonsoError', label: 'HMAC-SHA256 webhook', webhook: 'WEBHOOK_SIGNATURE_INVALID', make: `new lib.Affonso({ auth: { type: 'BEARER', token: 'sk_live_test' } })`, call: `c.verifyWebhook({ payload: '{"id":"evt_1"}', headers: { 'x-affonso-timestamp': String(Math.floor(Date.now() / 1000)), 'x-affonso-signature': 'ab'.repeat(32) }, secret: '0123456789abcdef'.repeat(4) })` },
  { dir: 'algolia', error: 'AlgoliaError', make: `new lib.Algolia({ auth: { type: 'CUSTOM', applicationId: 'TESTAPPID', apiKey: 'test-api-key' } })`, call: `c.getObject('products', '1')` },
  { dir: 'azure-blob', error: 'AzureBlobError', label: 'Shared Key', make: `new lib.AzureBlob({ auth: { type: 'CUSTOM', account: 'devstoreaccount1', accountKey: 'Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw==' } })`, call: `c.listObjects({ bucket: 'my-container' })` },
  { dir: 'azure-blob', error: 'AzureBlobError', label: 'streamed download', make: `new lib.AzureBlob({ auth: { type: 'CUSTOM', account: 'devstoreaccount1', accountKey: 'Eby8vdM02xNOcqFlqUwJPLlmEtlCDXJ1OUzFT50uSRZ6IFsuFq2UVErCz4I6tq/K1SZFPTOtr/KBHBeksoGMGw==' } })`, call: `c.getObjectStream({ bucket: 'my-container', key: 'k' })` },
  { dir: 'cloudflare-dns', error: 'CloudflareDNSError', make: `new lib.CloudflareDNS({ auth: { type: 'BEARER', token: 'cf-token' }, zoneId: 'zone123' })`, call: `c.listRecords({ type: 'A' })` },
  { dir: 'cloudflare-email', error: 'CloudflareEmailError', make: `new lib.CloudflareEmail({ accountId: 'acct-123', auth: { type: 'BEARER', token: 'cf-token' } })`, call: `c.send({ from: 'a@b.com', to: 'c@d.com', subject: 'S', text: 'hi' })` },
  { dir: 'cloudflare-kv', error: 'CloudflareKVRateLimitError', make: `new lib.CloudflareKV({ auth: { type: 'BEARER', token: 'cf-token' }, accountId: 'acct123', namespaceId: 'ns123', retry: false })`, call: `c.bulkPut([{ key: 'k', value: new Uint8Array([1, 2, 3]), metadata: { m: 1 } }])` },
  { dir: 'cloudflare-kv', error: 'CloudflareKVRateLimitError', label: 'multipart write', make: `new lib.CloudflareKV({ auth: { type: 'CUSTOM', email: 'a@b.com', key: 'global-key' }, accountId: 'acct123', namespaceId: 'ns123', retry: false })`, call: `c.put('k', new Uint8Array([1, 2, 3]), { metadata: { m: 1 }, expiration_ttl: 60 })` },
  { dir: 'cloudflare-saas', error: 'CloudflareSaaSError', make: `new lib.CloudflareSaaS({ auth: { type: 'BEARER', token: 'cf-token' }, zoneId: 'zone123' })`, call: `c.getQuota()` },
  { dir: 'cloudflare-turnstile', error: 'CloudflareTurnstileError', make: `new lib.CloudflareTurnstile({ auth: { type: 'CUSTOM', secretKey: 'test-secret-key' }, timeout: 1.5 })`, call: `c.verify({ response: 'XXXX.DUMMY.TOKEN.XXXX' })` },
  { dir: 'coingecko', error: 'CoinGeckoError', make: `new lib.CoinGecko({})`, call: `c.getPrice({ ids: 'bitcoin', vsCurrencies: 'usd' })` },
  { dir: 'discord', error: 'DiscordError', make: `new lib.Discord({ botToken: 'a-bot-token' })`, call: `c.sendChannelMessage('234567890123456789', { content: 'hi' })` },
  { dir: 'discord', error: 'DiscordError', label: 'Ed25519 interaction', webhook: 'WEBHOOK_SIGNATURE_INVALID', make: `new lib.Discord({ botToken: 'a-bot-token' })`, call: `c.verifyWebhook({ payload: '{"type":1}', headers: { 'x-signature-ed25519': 'ab'.repeat(64), 'x-signature-timestamp': String(Math.floor(Date.now() / 1000)) }, publicKey: ${q(ed25519Hex)} })` },
  { dir: 'dodo-payments', error: 'DodoPaymentsError', make: `new lib.DodoPayments({ auth: { type: 'BEARER', token: 'dodo-key', prefix: 'Bearer' } })`, call: `c.getPayment('pay_1')` },
  { dir: 'paddle', error: 'PaddleError', make: `new lib.Paddle({ auth: { type: 'BEARER', token: 'pdl_sdbx_apikey_test' } })`, call: `c.listTransactions({ status: ['completed'], createdAt: { gte: '2026-01-01T00:00:00Z' } })` },
  { dir: 'paddle', error: 'PaddleError', label: 'Paddle-Signature HMAC webhook', webhook: 'WEBHOOK_SIGNATURE_INVALID', make: `new lib.Paddle({ auth: { type: 'BEARER', token: 'pdl_sdbx_apikey_test' } })`, call: `lib.Paddle.verifyWebhook({ payload: '{}', headers: { 'paddle-signature': 'ts=' + Math.floor(Date.now() / 1000) + ';h1=' + 'ab'.repeat(32) }, secret: 'pdl_ntfset_test_secret' })` },
  { dir: 'gcs', error: 'GCSError', label: 'bearer', make: `new lib.GCS({ auth: { type: 'BEARER', token: 't' } })`, call: `c.listObjects({ bucket: 'my-bucket' })` },
  { dir: 'gcs', error: 'GCSError', label: 'service-account RS256 JWT', make: `new lib.GCS({ auth: { type: 'CUSTOM', clientEmail: 'svc@x.iam.gserviceaccount.com', privateKey: ${q(rsaPem)} } })`, call: `c.headObject({ bucket: 'b', key: 'a' })` },
  // These `verifyWebhook`s answer true or false. A valid signature must verify
  // before the second call, whose blank secret gives the expected rejection.
  { dir: 'github', error: 'GitHubError', make: `new lib.GitHub({ auth: { type: 'BEARER', token: 't' } })`, call: `c.createIssue({ repo: 'a/b', title: 'x' })` },
  { dir: 'github', error: 'GitHubError', label: 'HMAC-SHA256 webhook', webhook: 'CONFIG_INVALID_WEBHOOK_SECRET', make: `new lib.GitHub({ auth: { type: 'BEARER', token: 't' } })`, call: `c.verifyWebhook({ rawBody: 'Hello, World!', headers: { 'x-hub-signature-256': 'sha256=757107ea0eb2509fc211221cce984b8a37570b6d7586c22c46f4379c8b043e17' }, secret: "It's a Secret to Everybody" }).then((ok) => ok && c.verifyWebhook({ rawBody: '', headers: {}, secret: '' }))` },
  { dir: 'gitea', error: 'GiteaError', make: `new lib.Gitea({ auth: { type: 'BEARER', token: 't' }, baseURL: 'https://codeberg.org' })`, call: `c.createIssue({ repo: 'a/b', title: 'x' })` },
  { dir: 'gitea', error: 'GiteaError', label: 'HMAC-SHA256 webhook', webhook: 'CONFIG_INVALID_WEBHOOK_SECRET', make: `new lib.Gitea({ auth: { type: 'BEARER', token: 't' }, baseURL: 'https://codeberg.org' })`, call: `c.verifyWebhook({ rawBody: 'Hello, World!', headers: { 'x-gitea-signature': '757107ea0eb2509fc211221cce984b8a37570b6d7586c22c46f4379c8b043e17' }, secret: "It's a Secret to Everybody" }).then((ok) => ok && c.verifyWebhook({ rawBody: '', headers: {}, secret: '' }))` },
  { dir: 'gitlab', error: 'GitLabError', make: `new lib.GitLab({ auth: { type: 'BEARER', token: 't' } })`, call: `c.createIssue({ repo: 'a/b', title: 'x' })` },
  { dir: 'gitlab', error: 'GitLabError', label: 'Standard Webhooks signing token', webhook: 'CONFIG_INVALID_WEBHOOK_SECRET', make: `new lib.GitLab({ auth: { type: 'BEARER', token: 't' } })`, call: `c.verifyWebhook({ rawBody: '{"test": 2432232314}', headers: { 'webhook-id': 'msg_p5jXN8AQM9LWM0D4loKWxJek', 'webhook-timestamp': '1614265330', 'webhook-signature': 'v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE=' }, secret: 'whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw', nowMs: 1614265330000 }).then((ok) => ok && c.verifyWebhook({ rawBody: '', headers: {}, secret: '' }))` },
  { dir: 'google-analytics', error: 'GoogleAnalyticsError', make: `new lib.GoogleAnalytics({ auth: { type: 'CUSTOM', apiSecret: 'test-secret' }, measurementId: 'G-TEST123456' })`, call: `c.send({ client_id: 'c', events: [{ name: 'link_click' }] })` },
  { dir: 'google-certificate-manager', error: 'GoogleCertificateManagerError', label: 'bearer', make: `new lib.GoogleCertificateManager({ auth: { type: 'BEARER', token: 't' }, projectId: 'my-project', certificateMapId: 'customer-domains' })`, call: `c.getCertificateMapEntry('example-com')` },
  { dir: 'google-certificate-manager', error: 'GoogleCertificateManagerError', label: 'service-account RS256 JWT', make: `new lib.GoogleCertificateManager({ auth: { type: 'CUSTOM', clientEmail: 'svc@x.iam.gserviceaccount.com', privateKey: ${q(rsaPem)} }, projectId: 'my-project' })`, call: `c.getCertificate('example-com')` },
  { dir: 'google-web-risk', error: 'GoogleWebRiskError', make: `new lib.GoogleWebRisk({ auth: { type: 'CUSTOM', apiKey: 'test-api-key' }, timeout: 1.5 })`, call: `c.search({ uri: 'https://example.com/' })` },
  { dir: 'kalshi', error: 'KalshiError', label: 'RSA-PSS signed', make: `new lib.Kalshi({ auth: { type: 'CUSTOM', accessKey: 'key-id', privateKeyPem: ${q(rsaPem)} } })`, call: `c.getBalance()` },
  { dir: 'ntfy', error: 'NtfyError', make: `new lib.Ntfy({})`, call: `c.publish({ topic: 'mytopic', message: 'hi' })` },
  { dir: 'openexchange', error: 'OpenExchangeError', make: `new lib.OpenExchange({ auth: { type: 'CUSTOM', appId: 'test-app-id' } })`, call: `c.getRates()` },
  { dir: 'openweathermap', error: 'OpenWeatherMapError', make: `new lib.OpenWeatherMap({ auth: { type: 'CUSTOM', apiKey: 'test-api-key' } })`, call: `c.getCurrentWeather({ lat: 51.51, lon: -0.13 })` },
  { dir: 'paypal', error: 'PayPalError', label: 'OAuth2 token exchange', make: `new lib.PayPal({ auth: { type: 'CUSTOM', clientId: 'test-client-id', clientSecret: 'test-client-secret-value', environment: 'sandbox' } })`, call: `c.getOrder('5O190127TN364715T')` },
  { dir: 'polymarket', error: 'PolymarketError', label: 'secp256k1 EIP-712 (L1)', make: `new lib.Polymarket({ auth: { type: 'CUSTOM', privateKey: '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80' } })`, call: `c.deriveApiCredentials()` },
  { dir: 'razorpay', error: 'RazorpayError', make: `new lib.Razorpay({ auth: { type: 'BASIC', username: 'rzp_test_abc123', password: 'secretkeyvalue' } })`, call: `c.getPayment('pay_29QQoUBi66xm2f')` },
  { dir: 'resend', error: 'ResendError', make: `new lib.Resend({ auth: { type: 'BEARER', token: 're_test_key' } })`, call: `c.send({ from: 'Acme <a@b.com>', to: 'c@d.com', subject: 'S', text: 'hi' })` },
  { dir: 'resend', error: 'ResendError', label: 'Svix HMAC webhook', webhook: 'WEBHOOK_SIGNATURE_INVALID', make: `new lib.Resend({ auth: { type: 'BEARER', token: 're_test_key' } })`, call: `c.verifyWebhook({ payload: '{}', headers: { 'svix-id': 'msg_1', 'svix-timestamp': String(Math.floor(Date.now() / 1000)), 'svix-signature': 'v1,AAAA' }, secret: 'whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw' })` },
  { dir: 's3', error: 'S3Error', label: 'SigV4', make: `new lib.S3({ auth: { type: 'CUSTOM', accessKeyId: 'AKIAIOSFODNN7EXAMPLE', secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY', region: 'us-east-1' } })`, call: `c.listObjects({ bucket: 'examplebucket' })` },
  { dir: 's3', error: 'S3Error', label: 'SigV4 streamed download', make: `new lib.S3({ auth: { type: 'CUSTOM', accessKeyId: 'AKIAIOSFODNN7EXAMPLE', secretAccessKey: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY', region: 'us-east-1' } })`, call: `c.getObjectStream({ bucket: 'examplebucket', key: 'k' })` },
  { dir: 'sendgrid', error: 'SendGridError', make: `new lib.SendGrid({ auth: { type: 'BEARER', token: 'SG.test-key', prefix: 'Bearer' } })`, call: `c.sendMail({ personalizations: [{ to: [{ email: 'dest@example.com' }] }], from: { email: 'sender@example.com' }, subject: 'Hello', content: [{ type: 'text/plain', value: 'Hi there!' }] })` },
  { dir: 'sendgrid', error: 'SendGridError', label: 'ECDSA P-256 event webhook', webhook: 'WEBHOOK_SIGNATURE_INVALID', make: `new lib.SendGrid({ auth: { type: 'BEARER', token: 'SG.test-key', prefix: 'Bearer' } })`, call: `c.verifyWebhook({ payload: '[]', headers: { 'x-twilio-email-event-webhook-signature': ${q(p256WrongSig)}, 'x-twilio-email-event-webhook-timestamp': String(Math.floor(Date.now() / 1000)) }, publicKey: ${q(p256Spki)} })` },
  { dir: 'sentry', error: 'SentryError', make: `new lib.Sentry({ auth: { type: 'BEARER', token: 'sntrys_test' }, organization: 'my-org' })`, call: `c.getIssue('PUMP-STATION-1')` },
  { dir: 'slack', error: 'SlackError', make: `new lib.Slack({ auth: { type: 'BEARER', token: 'xoxb-test-token' } })`, call: `c.postMessage({ channel: 'C1', text: 'hi' })` },
  { dir: 'slack', error: 'SlackError', label: 'Incoming Webhook', make: `new lib.Slack({ webhookUrl: 'https://hooks.slack.com/services/T0000000/B0000000/smoketest' })`, call: `c.sendWebhookMessage({ text: 'hi', blocks: [{ type: 'divider' }] })` },
  { dir: 'stripe', error: 'StripeError', make: `new lib.Stripe({ auth: { type: 'BASIC', username: 'sk_test_abc123', password: '' } })`, call: `c.getPaymentIntent('pi_3Nx0aB2c3D4e5F6g')` },
  { dir: 'telegram', error: 'TelegramError', make: `new lib.Telegram({ botToken: '123456789:AAExampleTokenAABBCCDDEEFFGGHHIIJJKKLLMM' })`, call: `c.sendMessage({ chat_id: 1, text: 'hi' })` },
  { dir: 'twilio', error: 'TwilioError', make: `new lib.Twilio({ accountSid: 'AC' + '1'.repeat(32), authToken: 'token' })`, call: `c.getCall('CA' + '0'.repeat(32))` },
  { dir: 'upstash-redis', error: 'UpstashRedisError', make: `new lib.UpstashRedis({ auth: { type: 'BEARER', token: 'test-token', prefix: 'Bearer' }, baseURL: 'https://us1-merry-cat-32748.upstash.io' })`, call: `c.get('foo')` },
  { dir: 'urlhaus', error: 'URLhausError', make: `new lib.URLhaus({ auth: { type: 'CUSTOM', authKey: 'test-auth-key' }, timeout: 1.5 })`, call: `c.lookupUrl({ url: 'http://example.com/x.exe' })` },
  { dir: 'open-meteo', error: 'OpenMeteoError', label: 'paid host', make: `new lib.OpenMeteo({ auth: { type: 'CUSTOM', apiKey: 'test-key' } })`, call: `c.ensemble({ latitude: 40.78, longitude: -73.97, hourly: ['temperature_2m'], models: ['gfs_seamless'] })` },
  { dir: 'aviationweather', error: 'AviationWeatherError', make: `new lib.AviationWeather({})`, call: `c.getMetars({ ids: ['KNYC', 'KLGA'], hours: 3 })` },
  { dir: 'aviationweather', error: 'AviationWeatherError', label: 'gzipped METAR cache', make: `new lib.AviationWeather({})`, call: `c.getMetarCache({ stations: ['KNYC'] })` },
  { dir: 'eia', error: 'EIAError', make: `new lib.EIA({ auth: { type: 'CUSTOM', apiKey: 'test-key' } })`, call: `c.getSpotPrices({ start: '2026-10-01' })` },
  { dir: 'deribit', error: 'DeribitError', label: 'lossless JSON-RPC', make: `new lib.Deribit({})`, call: `c.getLastTradesByInstrument({ instrumentName: 'BTC-PERPETUAL', count: 10 })` },
  // WebSocket feeds (`./sockets`): driven through a fake WebSocket factory,
  // since the smoke test has no network. Proves the socket core, the
  // venue's handshake (Kalshi's RSA-PSS signature) and Guardian parsing all
  // run in workerd; `expect` is the first venue event type it must yield.
  { dir: 'polymarket', label: 'market socket', socket: true, make: `new lib.PolymarketMarketSocket({ assetIds: ['1'], webSocket: fake })`, frames: [q({ event_type: 'book', market: '0xm', asset_id: '1', timestamp: '1782753357257', hash: 'h', bids: [{ price: '0.4', size: '10' }], asks: [] })], expect: 'book' },
  { dir: 'polymarket', label: 'PolyBolt TWAP socket', socket: true, make: `new lib.PolymarketPriceSocket({ subscriptions: [{ channel: 'price.crypto.twap', filter: { symbol: 'btcusd' } }], webSocket: fake })`, frames: [q({ v: 1, channel: 'price.crypto.twap', seq: 1, ts: 1788973002000, payload: { symbol: 'btcusd', value: 64120.7, full_accuracy_value: '64120.700000000000000001', timestamp: 1788973002000, window_seconds: 60, source: 'chainlink' } })], expect: 'price' },
  { dir: 'kalshi', label: 'signed socket', socket: true, make: `new lib.KalshiSocket({ auth: { accessKey: 'key-id', privateKeyPem: ${q(rsaPem)} }, subscriptions: [{ channel: 'trade' }], webSocket: fake })`, frames: [q({ type: 'trade', sid: 1, seq: 1, msg: { trade_id: 't', market_ticker: 'M', yes_price_dollars: '0.36', no_price_dollars: '0.64', count_fp: '1.00' } })], expect: 'trade', header: 'KALSHI-ACCESS-SIGNATURE' },
  { dir: 'pyth', label: 'Pyth Pro socket', socket: true, make: `new lib.PythProSocket({ auth: { type: 'BEARER', token: 't' }, endpoints: ['wss://a/v1/stream'], subscriptions: [{ priceFeedIds: [1] }], webSocket: fake })`, frames: [q({ type: 'streamUpdated', subscriptionId: 1, parsed: { timestampUs: '1730986152400000', priceFeeds: [{ priceFeedId: 1, price: '100', exponent: -2 }] } })], expect: 'price', header: 'Authorization' },
  { dir: 'binance', label: 'market socket', socket: true, make: `new lib.BinanceMarketSocket({ streams: { trade: ['BTCUSDT'] }, webSocket: fake })`, frames: [q({ stream: 'btcusdt@trade', data: { e: 'trade', E: 1, s: 'BTCUSDT', t: 1, p: '1.5', q: '2', T: 1, m: false } })], expect: 'trade' },
  { dir: 'deribit', label: 'JSON-RPC socket', socket: true, make: `new lib.DeribitSocket({ subscriptions: [{ kind: 'trades', instrument: 'BTC-PERPETUAL' }], webSocket: fake })`, frames: ['{"jsonrpc":"2.0","method":"subscription","params":{"channel":"trades.BTC-PERPETUAL.100ms","data":[{"timestamp":1,"price":75947.5,"direction":"sell","index_price":75927.33,"instrument_name":"BTC-PERPETUAL","trade_seq":1,"amount":450,"mark_price":75947.52,"tick_direction":2,"trade_id":"1","starbase_match_id":244586781347950592,"starbase_timestamp":1794003632876548820}]}}'], expect: 'trade' },
];

function socketWorkerSource(spec) {
  return `import * as lib from './lib.mjs';
const FRAMES = [${spec.frames.map((f) => JSON.stringify(f)).join(', ')}];
let opened;
class FakeWebSocket extends EventTarget {
  constructor(url, init) {
    super();
    this.url = url;
    this.headers = init?.headers;
    this.sent = [];
    this.readyState = 0;
    opened = this;
    setTimeout(() => {
      this.readyState = 1;
      this.dispatchEvent(new Event('open'));
      for (const data of FRAMES) this.dispatchEvent(new MessageEvent('message', { data }));
    }, 0);
  }
  send(data) { this.sent.push(data); }
  close() { this.readyState = 3; }
}
const fake = (url, init) => new FakeWebSocket(url, init);
export default {
  async fetch() {
    const out = {};
    try {
      const s = ${spec.make};
      for await (const e of s) {
        if (e.type === 'connected' || e.type === 'health') continue;
        out.type = e.type;
        if (e.type === 'error' || e.type === 'invalid') out.message = String(e.error?.message).slice(0, 400);
        break;
      }
      out.sent = opened?.sent?.length ?? 0;
      out.header = ${spec.header ? `!!opened?.headers?.[${JSON.stringify(spec.header)}]` : 'true'};
    } catch (e) {
      out.type = 'threw';
      out.message = String(e?.message ?? e).slice(0, 400);
    }
    return Response.json(out);
  },
};`;
}

function workerSource(spec) {
  return `import * as lib from './lib.mjs';
export default {
  async fetch() {
    const out = { fetched: 0 };
    const transport = async () => {
      out.fetched++;
      return new Response('{}', {
        status: 429,
        headers: { 'content-type': 'application/json', 'retry-after': '1' },
      });
    };
    try {
      const c = ${injectFetch(spec.make)};
      await ${spec.call};
      out.outcome = 'resolved';
    } catch (e) {
      out.outcome = 'rejected';
      out.error = e?.constructor?.name;
      out.code = e?.code;
      out.message = String(e?.message ?? e).slice(0, 400);
    }
    return Response.json(out);
  },
};`;
}

// Adds `fetch: transport` to the constructor's options object.
function injectFetch(make) {
  const at = make.indexOf('({');
  if (at < 0) throw new Error(`cannot inject fetch into: ${make}`);
  return `${make.slice(0, at + 2)} fetch: transport,${make.slice(at + 2)}`;
}

const bundles = new Map();
async function bundle(dir) {
  if (!bundles.has(dir)) {
    const result = await build({
      entryPoints: [`connectors/${dir}/mod.ts`],
      bundle: true,
      write: false,
      format: 'esm',
      platform: 'browser',
      target: 'es2022',
      tsconfig: 'tsconfig.json',
      logLevel: 'silent',
    });
    bundles.set(dir, result.outputFiles[0].text);
  }
  return bundles.get(dir);
}

function verdict(spec, out) {
  if (spec.socket) {
    if (out.type !== spec.expect) return `expected a ${spec.expect} event`;
    if (out.sent < 1) return 'sent no subscription';
    return out.header ? null : `no ${spec.header} handshake header`;
  }
  if (spec.webhook) {
    return out.outcome === 'rejected' && out.code === spec.webhook &&
        out.fetched === 0 && !out.leaked
      ? null
      : `expected ${spec.webhook} with no fetch`;
  }
  if (out.leaked > 0) return `bypassed the fetch option (${out.leaked} real request(s))`;
  if (out.fetched < 1) return 'never reached fetch';
  if (out.outcome !== 'rejected' || out.error !== spec.error) {
    return `expected a ${spec.error}`;
  }
  return null;
}

const only = new Set(process.argv.slice(2));
const specs = only.size ? SPECS.filter((s) => only.has(s.dir)) : SPECS;
let failures = 0;
for (const spec of specs) {
  const name = spec.label ? `${spec.dir} (${spec.label})` : spec.dir;
  let problem;
  let out = {};
  // Any request that leaves the worker for the network lands here instead.
  let leaked = 0;
  const mf = new Miniflare({
    modules: [
      { type: 'ESModule', path: 'worker.mjs', contents: spec.socket ? socketWorkerSource(spec) : workerSource(spec) },
      { type: 'ESModule', path: 'lib.mjs', contents: await bundle(spec.dir) },
    ],
    compatibilityDate: COMPATIBILITY_DATE,
    outboundService: () => {
      leaked++;
      return new Response('outbound network blocked by workers-smoke', { status: 599 });
    },
  });
  try {
    const res = await mf.dispatchFetch('http://smoke.test/');
    out = { ...(await res.json()), leaked };
    problem = verdict(spec, out);
  } catch (e) {
    problem = `worker failed to load or run: ${String(e?.message ?? e).slice(0, 400)}`;
  } finally {
    await mf.dispose();
  }
  if (problem) {
    failures++;
    console.log(`✗ ${name} — ${problem}`);
    console.log(`    ${JSON.stringify(out)}`);
  } else {
    const detail = spec.socket
      ? `${out.type} event, ${out.sent} frame(s) sent`
      : spec.webhook
      ? `${out.code}, no fetch`
      : `fetch reached, ${out.error} ${out.code}`;
    console.log(`✓ ${name} — ${detail}`);
  }
}
console.log(
  `\n${specs.length - failures}/${specs.length} passed in workerd (no nodejs_compat)`,
);
process.exit(failures ? 1 : 0);
