import * as asserts from '@asserts';
import { describe, it } from '@test';
import { ProgramSchemaObject } from './Program.ts';

const PROGRAM = {
  id: 'cm7xutqbb0001yfkcrnpextmp',
  name: 'Acme SaaS',
  slug: 'acme-saas',
  tagline: 'Manage projects effortlessly',
  description: 'The best project management tool for teams',
  website_url: 'https://acme.com',
  access_mode: 'public',
  status: 'active',
  affiliate_links_enabled: true,
  logo_url: 'https://cdn.affonso.io/logos/acme.png',
  customer_information_visibility: 'hidden',
  default_referral_parameter: 'ref',
  created_at: '2024-01-10T08:00:00.000Z',
  updated_at: '2024-06-15T14:30:00.000Z',
  plan: { tier: 'growth', postbacks: true, groups_limit: 5 },
};

describe('Affonso.schema.Program', () => {
  it('accepts the program, including an unlimited plan with no tier', () => {
    asserts.assertEquals(ProgramSchemaObject.safeParse(PROGRAM)[0], null);
    asserts.assertEquals(
      ProgramSchemaObject.safeParse({
        ...PROGRAM,
        plan: { tier: null, postbacks: false, groups_limit: null },
      })[0],
      null,
    );
  });

  it('rejects a program without its plan', () => {
    const { plan: _, ...noPlan } = PROGRAM;
    asserts.assert(ProgramSchemaObject.safeParse(noPlan)[0]);
  });
});
