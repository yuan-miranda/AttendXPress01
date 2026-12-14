/* All click actions (data-act="...") and form handlers (data-form="..."), merged from each feature. */
import * as app from './app.js';
import * as student from './student.js';
import * as sheet from './sheet.js';
import * as instructor from './instructor.js';
import * as admin from './admin.js';

export const actions = Object.assign({}, app.actions, student.actions, sheet.actions, instructor.actions, admin.actions);
export const forms = Object.assign({}, app.forms, student.forms, sheet.forms, instructor.forms, admin.forms);
export { rosterKey } from './sheet.js';
