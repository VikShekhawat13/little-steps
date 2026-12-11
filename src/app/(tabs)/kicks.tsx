import { ComingSoon } from '@/components/ComingSoon';

export default function KicksTab() {
  return (
    <ComingSoon
      icon="footsteps"
      title="Kick counter"
      intro="Tap to count baby’s movements, add how they felt, and see when baby is most active."
      arriving="in the next update"
      features={[
        'One big button: tap for every kick, roll or flutter, with a gentle buzz',
        'Add the strength (gentle, moderate, strong), your position and a short note',
        'Log a single movement any time, even outside a session',
        'Weekly heatmap showing the times of day baby moves most',
        'Contraction timer with duration and gap between contractions',
      ]}
    />
  );
}
