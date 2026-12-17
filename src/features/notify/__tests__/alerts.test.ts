/** Which uploads the partner hears about, and which push groups a phone turns off. */
import { PUSH_GROUPS, tellsPartner } from '../alerts';

jest.mock('@/sync/supabase', () => ({ supabase: jest.fn(), syncConfigured: false }));
jest.mock('@/features/settings/store', () => ({ useSettings: { getState: jest.fn() } }));
jest.mock('@/sync/store', () => ({ useSync: { getState: () => ({ status: 'signed_out' }), subscribe: jest.fn() } }));

describe('alerts', () => {
  it('only new names, letters and visits tell the partner', () => {
    expect(tellsPartner([{ table_name: 'baby_name', deleted: false }])).toBe(true);
    expect(tellsPartner([{ table_name: 'letter', deleted: false }])).toBe(true);
    expect(tellsPartner([{ table_name: 'appointment', deleted: false }])).toBe(true);
    // A feed, kicks or a deleted name: nothing.
    expect(tellsPartner([{ table_name: 'baby_log', deleted: false }, { table_name: 'kick_session', deleted: false }])).toBe(false);
    expect(tellsPartner([{ table_name: 'baby_name', deleted: true }])).toBe(false);
  });

  it('turns every push group off with reminders off', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- loaded after the mocks
    const { pushOff } = require('../push') as typeof import('../push');
    expect(pushOff(false, [])).toEqual([...PUSH_GROUPS]);
    expect(pushOff(true, ['circle', 'diary'])).toEqual(['circle']);
    expect(pushOff(true, [])).toEqual([]);
  });
});
