import { Redirect } from 'expo-router';

/** Lists are part of Organise since 0.19.0. Reminders planned by an earlier version still open this address. */
export default function Lists() {
  return <Redirect href={{ pathname: '/calendar', params: { tab: 'lists' } }} />;
}
