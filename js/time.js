/* The app's clock. Normally the real time; Settings > "Pretend it is" shifts it by a saved offset
   (S.settings.timeOffset, shared by every device) so time-based features can be tried at any hour.
   Use nowDate() / nowMs() instead of new Date() / Date.now() for anything about classes. */
let offset = 0;

export const getTimeOffset = () => offset;
export const setTimeOffset = ms => { offset = +ms || 0; };
export const nowMs = () => Date.now() + offset;
export const nowDate = () => new Date(nowMs());
