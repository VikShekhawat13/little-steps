import * as LocalAuthentication from 'expo-local-authentication';

export async function canUseAppLock(): Promise<boolean> {
  const level = await LocalAuthentication.getEnrolledLevelAsync();
  return level !== LocalAuthentication.SecurityLevel.NONE;
}

/** Fingerprint / face, falling back to the phone's own PIN, pattern or password. */
export async function authenticate(promptMessage = 'Unlock Little Steps'): Promise<boolean> {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage,
    promptSubtitle: 'Your data stays private',
    cancelLabel: 'Cancel',
    disableDeviceFallback: false,
  });
  return result.success;
}
