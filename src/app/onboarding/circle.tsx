import { JoinCircle } from '@/features/circle/JoinCircle';
import { goBackOr } from '@/lib/nav';

/** First start, "I'm family": join a family's circle. */
export default function JoinCircleStep() {
  return <JoinCircle onBack={() => goBackOr('/onboarding/start')} />;
}
