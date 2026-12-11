/**
 * Separate, optional consent for backup & partner sync (GDPR Art. 7 / DPDPA s.6: specific,
 * separate from the main notice). Shown before sync is turned on. Keep in step with docs/PRIVACY.md.
 */
export const SYNC_NOTICE_VERSION = 'sync-2026-12-11';

export const syncNoticePoints: { icon: 'mail' | 'lock-closed' | 'server' | 'trash' | 'people'; title: string; body: string }[] = [
  {
    icon: 'lock-closed',
    title: 'Encrypted before it leaves the phone',
    body: 'Your family data is locked with a key that only your phones have. The server stores scrambled data it cannot read, not even the app’s maker.',
  },
  {
    icon: 'server',
    title: 'Stored in India',
    body: 'The encrypted copy is kept by Supabase (our hosting provider) in its Mumbai data centre.',
  },
  {
    icon: 'mail',
    title: 'Your email, only to sign in',
    body: 'We use your email address only to send sign-in links and to know which family you belong to. Never for marketing.',
  },
  {
    icon: 'people',
    title: 'Shared with your partner only',
    body: 'Only people you invite by scanning a QR code can join your family and read its data.',
  },
  {
    icon: 'trash',
    title: 'Stop any time',
    body: 'Turn sync off, delete the cloud copy, or delete everything (including your sign-in) from More → Backup & partner sync.',
  },
];
