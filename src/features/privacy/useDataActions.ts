import { useState } from 'react';
import { Alert } from 'react-native';

import { track } from '@/features/analytics/usage';
import { useBoot } from '@/features/app/boot';
import { authenticate } from '@/features/lock/lock';
import { useSettings } from '@/features/settings/store';
import { haptic } from '@/lib/haptics';
import { useSync } from '@/sync/store';
import { exportAllData } from './repo';

/** "Export my data" and "Delete everything". Also offered on the sign-in screen: an account is never needed for them. */
export function useDataActions() {
  const appLock = useSettings((s) => s.appLock);
  const wipe = useBoot((s) => s.wipe);
  const status = useSync((s) => s.status);
  const [exporting, setExporting] = useState(false);

  const onExport = () => {
    Alert.alert(
      'Export your data',
      'This creates a readable file with everything you have entered. The file itself is not encrypted, so save it somewhere private.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Export',
          onPress: async () => {
            setExporting(true);
            try {
              await exportAllData();
              track('export_made');
            } catch (e) {
              Alert.alert('Export failed', e instanceof Error ? e.message : String(e));
            } finally {
              setExporting(false);
            }
          },
        },
      ]
    );
  };

  const onDelete = () => {
    haptic.warning();
    Alert.alert(
      status === 'on' ? 'Delete everything for the entire family?' : 'Delete everything?',
      status === 'on'
        ? 'This will delete all the details for the entire family and the family circle: the shared copy, what relatives can see, your account, and everything on this phone. The other parent is told, and decides about the copy on their own phone.\n\nIt can’t be undone. Export first if you want a copy. Only want to step out? Use Profile → Partner → Leave this family.\n\nDo you wish to proceed?'
        : `This permanently erases all your Little Steps data and settings from this phone${status === 'signed_in' ? ', and deletes your account' : ''}. It can’t be undone. Export first if you want a copy.\n\nDo you wish to proceed?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Proceed',
          style: 'destructive',
          onPress: async () => {
            if (appLock && !(await authenticate('Confirm deletion'))) return;
            try {
              await wipe();
            } catch (e) {
              Alert.alert(
                'Couldn’t delete everything',
                `${e instanceof Error ? e.message : String(e)}\n\nNothing was deleted. Connect to the internet and try again.`
              );
            }
          },
        },
      ]
    );
  };

  return { exporting, onExport, onDelete };
}
