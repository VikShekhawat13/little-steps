import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';

import { Button, Card, showToast, Text } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { space } from '@/theme/tokens';

import { buyFamily, familyOffer, restoreFamily, type FamilyOffer } from './billing';

/** The price from Google Play, the launch offer if this person can have it, and the button. */
export function BuyFamily({ inTrial, onBought }: { inTrial: boolean; onBought?: () => void }) {
  const [offer, setOffer] = useState<FamilyOffer | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'none' | 'busy'>('loading');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    familyOffer()
      .then((o) => live && (setOffer(o), setState(o ? 'ready' : 'none')))
      .catch(() => live && setState('none'));
    return () => {
      live = false;
    };
  }, []);

  const buy = async () => {
    if (!offer) return;
    setState('busy');
    setError(null);
    try {
      const done = await buyFamily(offer);
      if (done === 'bought') {
        haptic.success();
        showToast('Thank you! The Family plan is yours.', 'heart');
        onBought?.();
      } else if (done === 'pending') {
        showToast('Paid. It can take a minute to show here.', 'time');
      }
    } catch (e) {
      haptic.warning();
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setState('ready');
    }
  };

  const restore = async () => {
    setError(null);
    try {
      const ok = await restoreFamily();
      showToast(ok ? 'Checked with Google Play.' : 'Couldn’t reach the server. Please try again later.', ok ? 'checkmark-circle' : 'cloud-offline');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  };

  if (state === 'none') {
    return (
      <Text variant="small" tone="muted" align="center">
        Google Play isn’t answering right now. Please try again later.
      </Text>
    );
  }
  return (
    <Card style={styles.points}>
      <Text variant="heading">Keep the Family plan</Text>
      {offer?.firstYear ? (
        <Text>
          <Text variant="bodyStrong">{offer.firstYear} for the first year</Text>, then {offer.price} a year. Launch price for new families.
        </Text>
      ) : offer ? (
        <Text variant="bodyStrong">{offer.price} a year</Text>
      ) : (
        <Text tone="muted">Asking Google Play for the price…</Text>
      )}
      <Text variant="small" tone="muted">
        One plan for your whole family: both parents and up to 6 relatives. Paid through Google Play, renews every year, cancel any time there.
        {inTrial ? ' Buying now starts your year today.' : ''}
      </Text>
      <Button label="Get the Family plan" icon="heart" loading={state === 'busy' || state === 'loading'} disabled={!offer} onPress={() => void buy()} />
      <Button label="I already bought it" variant="ghost" onPress={() => void restore()} />
      {error ? <Text tone="danger">{error}</Text> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  points: { gap: space.md },
});
