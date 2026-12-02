import * as asserts from '@asserts';
import { describe, it } from '@test';
import { DodoPaymentsError } from './Base.ts';
import {
  DODO_PAYMENTS_TRANSIENT_CODES,
  DodoPaymentsErrorCodes,
} from './DodoPaymentsErrorCodes.ts';

describe('DodoPayments.errors.Base', () => {
  it('formats a known error code', () => {
    const error = new DodoPaymentsError('SERVICE_UNAVAILABLE', { status: 503 });
    asserts.assertStringIncludes(error.message, 'unavailable');
    asserts.assertEquals(error.getContextValue('vendor'), 'DodoPayments');
  });

  it('falls back to the unknown error code for an unregistered code', () => {
    const error = new DodoPaymentsError('NOT_A_REAL_CODE' as never);
    asserts.assertStringIncludes(
      error.message,
      DodoPaymentsErrorCodes.UNKNOWN_ERROR,
    );
    asserts.assertEquals(
      error.getContextValue('originalCode'),
      'NOT_A_REAL_CODE',
    );
    asserts.assertEquals(error.code, 'UNKNOWN_ERROR');
  });

  it('exposes the resolved code as a public, readonly property', () => {
    const error = new DodoPaymentsError('INVALID_REQUEST', { status: 400 });
    asserts.assertEquals(error.code, 'INVALID_REQUEST');
  });

  it('preserves the underlying cause', () => {
    const cause = new Error('network blip');
    const error = new DodoPaymentsError('RESPONSE_ERROR', {}, cause);
    asserts.assertEquals(error.cause, cause);
  });

  it('fills missing message-template placeholders with a marker', () => {
    const error = new DodoPaymentsError('INVALID_REQUEST');
    asserts.assertEquals(error.message.includes('${'), false);
    asserts.assertStringIncludes(error.message, '<status unavailable>');
  });

  it('flags exactly the transient codes', () => {
    for (const code of Object.keys(DodoPaymentsErrorCodes)) {
      const error = new DodoPaymentsError(code as never);
      asserts.assertEquals(
        error.transient,
        DODO_PAYMENTS_TRANSIENT_CODES.has(error.code),
        code,
      );
    }
    asserts.assertEquals(
      [...DODO_PAYMENTS_TRANSIENT_CODES].sort(),
      ['NETWORK_ERROR', 'RATE_LIMITED', 'SERVICE_UNAVAILABLE', 'TIMEOUT'],
    );
  });

  it('exposes the vendor code and HTTP status as typed getters', () => {
    const error = new DodoPaymentsError('UNKNOWN_ERROR', {
      status: 409,
      vendorCode: 'vendor_specific_code',
    });
    asserts.assertEquals(error.vendorCode, 'vendor_specific_code');
    asserts.assertEquals(error.status, 409);

    const local = new DodoPaymentsError('UNKNOWN_ERROR');
    asserts.assertEquals(local.vendorCode, undefined);
    asserts.assertEquals(local.status, undefined);

    // The constructor's filler for a missing template value is not a code.
    const filler = new DodoPaymentsError('UNKNOWN_ERROR', {
      vendorCode: '<vendorCode unavailable>',
      status: '<status unavailable>',
    });
    asserts.assertEquals(filler.vendorCode, undefined);
    asserts.assertEquals(filler.status, undefined);
  });
});
