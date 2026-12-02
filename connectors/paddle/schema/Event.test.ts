import * as asserts from '@asserts';
import { describe, it } from '@test';
import { EventSchemaObject } from './Event.ts';

describe('Paddle.schema.Event', () => {
  it('reads an event and keeps data open', () => {
    const event = EventSchemaObject.parse({
      event_id: 'evt_01',
      event_type: 'subscription.canceled',
      occurred_at: '2026-01-01T00:00:00Z',
      notification_id: 'ntf_01',
      data: { id: 'sub_01', anything: { nested: null } },
    });
    asserts.assertEquals(event.data.id, 'sub_01');
    asserts.assertEquals(event.notification_id, 'ntf_01');
  });

  it('rejects an event without a type or data', () => {
    const base = {
      event_id: 'evt_01',
      event_type: 'x.y',
      occurred_at: '2026-01-01T00:00:00Z',
      data: {},
    };
    asserts.assert(EventSchemaObject.safeParse({ ...base, event_type: '' })[0]);
    asserts.assert(EventSchemaObject.safeParse({ ...base, data: null })[0]);
  });
});
