/* Testing switch (Settings > "Ignore class time"): lifts the time locks on this device so check-in and the
   attendance sheet can be tried at any hour. Saved in localStorage, off by default. */
import { lsGet, lsSet } from './utils.js';

const KEY = 'attendxpress.unlock';

export const timeLockOff = () => lsGet('localStorage', KEY) === '1';
export const setTimeLockOff = on => lsSet('localStorage', KEY, on ? '1' : '0');
