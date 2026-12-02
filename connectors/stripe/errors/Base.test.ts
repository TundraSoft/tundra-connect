import * as asserts from '@asserts';
import { describe, it } from '@test';
import { StripeError } from './Base.ts';
import {
  STRIPE_TRANSIENT_CODES,
  StripeErrorCodes,
} from './StripeErrorCodes.ts';

describe('Stripe.errors.Base', () => {
  it('formats a known vendor error code', () => {
    const error = new StripeError('CARD_DECLINED', {
      vendorMessage: 'Your card was declined.',
    });
    asserts.assertStringIncludes(error.message, 'card was declined');
    asserts.assertEquals(error.getContextValue('vendor'), 'Stripe');
    asserts.assertEquals(error.code, 'CARD_DECLINED');
  });

  it('interpolates contextual error metadata', () => {
    const error = new StripeError('INVALID_REQUEST', {
      reason: 'bogus',
    });
    asserts.assertStringIncludes(error.message, 'bogus');
  });

  it('never interpolates the raw secretKey into CONFIG_INVALID_SECRET_KEY (security: avoid leaking live credentials into a logged .message)', () => {
    const error = new StripeError('CONFIG_INVALID_SECRET_KEY', {});
    asserts.assertStringIncludes(
      error.message,
      "must be a non-empty string starting with 'sk_' or 'rk_'.",
    );
    asserts.assertEquals(error.message.includes('got '), false);
  });

  it('falls back to the unknown error code', () => {
    const error = new StripeError('NOT_A_REAL_CODE' as never);
    asserts.assertStringIncludes(error.message, StripeErrorCodes.UNKNOWN_ERROR);
    asserts.assertEquals(
      error.getContextValue('originalCode'),
      'NOT_A_REAL_CODE',
    );
    asserts.assertEquals(error.code, 'UNKNOWN_ERROR');
  });

  it('preserves an underlying cause', () => {
    const cause = new Error('network down');
    const error = new StripeError(
      'SERVICE_UNAVAILABLE',
      { status: 503 },
      cause,
    );
    asserts.assertEquals(error.cause, cause);
  });

  it('fills a missing template placeholder instead of rendering it literally', () => {
    const error = new StripeError('CARD_DECLINED', {});
    asserts.assertStringIncludes(error.message, '<vendorMessage unavailable>');
    asserts.assertEquals(error.message.includes('${'), false);
  });

  it('flags exactly the transient codes', () => {
    for (const code of Object.keys(StripeErrorCodes)) {
      const error = new StripeError(code as never);
      asserts.assertEquals(
        error.transient,
        STRIPE_TRANSIENT_CODES.has(error.code),
        code,
      );
    }
    asserts.assertEquals(
      [...STRIPE_TRANSIENT_CODES].sort(),
      ['NETWORK_ERROR', 'RATE_LIMITED', 'SERVICE_UNAVAILABLE', 'TIMEOUT'],
    );
  });

  it('exposes the vendor code and HTTP status as typed getters', () => {
    const error = new StripeError('UNKNOWN_ERROR', {
      status: 409,
      vendorCode: 'vendor_specific_code',
    });
    asserts.assertEquals(error.vendorCode, 'vendor_specific_code');
    asserts.assertEquals(error.status, 409);

    const local = new StripeError('UNKNOWN_ERROR');
    asserts.assertEquals(local.vendorCode, undefined);
    asserts.assertEquals(local.status, undefined);

    // The constructor's filler for a missing template value is not a code.
    const filler = new StripeError('UNKNOWN_ERROR', {
      vendorCode: '<vendorCode unavailable>',
      status: '<status unavailable>',
    });
    asserts.assertEquals(filler.vendorCode, undefined);
    asserts.assertEquals(filler.status, undefined);
  });
});
