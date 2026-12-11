import { ComingSoon } from '@/components/ComingSoon';

export default function CalendarTab() {
  return (
    <ComingSoon
      icon="calendar"
      title="Calendar"
      intro="Doctor visits, vaccines and tests in one place, with reminders."
      arriving="in the next update"
      features={[
        'Add doctor visits with a reminder before each one',
        'Write down questions to ask, then tick them off during the visit',
        'Pregnancy vaccines and tests, from a ready-made list you can edit',
        'Baby’s vaccines, clearly marked National (UIP) or Recommended (IAP)',
      ]}
    />
  );
}
