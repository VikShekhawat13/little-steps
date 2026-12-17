import { JoinCircle } from '@/features/circle/JoinCircle';
import { goBackOr } from '@/lib/nav';

/** A relative who already follows a family joins one more. */
export default function JoinAnotherFamily() {
  return <JoinCircle more onBack={() => goBackOr('/family')} />;
}
