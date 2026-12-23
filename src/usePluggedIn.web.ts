/** expo-battery 58 can't be listened to in a browser, and a browser isn't left on a nightstand. */
export function usePluggedIn(): boolean {
  return true;
}
