import { ComingSoon } from '@/components/ComingSoon';

export default function ListsTab() {
  return (
    <ComingSoon
      icon="checkbox"
      title="Checklists"
      intro="Ready-made lists you can edit, plus your own."
      arriving="in the next update"
      features={[
        'Hospital bag and delivery preparation',
        'Baby essentials to buy, with planned vs bought and a running total',
        'Paperwork: leave, insurance, birth registration (within 21 days)',
        'Post-delivery care checklist for mom',
        'Create your own lists in seconds',
      ]}
    />
  );
}
