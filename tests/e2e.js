// End-to-end checks for the Driver Clock web app, run in headless Chromium with a fake clock.
//   node tests/e2e.js            (needs Playwright with Chromium installed)
//   node tests/e2e.js shots/     (also saves screenshots there)
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const URL = 'file://' + path.resolve(__dirname, '..', 'index.html');
const SHOTS = process.argv[2];
let fails = 0, passes = 0;
const check = (name, cond, extra = '') => {
  if (cond) passes++; else fails++;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${!cond && extra ? '  -> ' + extra : ''}`);
};

// A stand-in for the Android app's window.AndroidApp bridge, recording every call.
const fakeBridge = () => {
  window.__calls = [];
  window.__notif = false;
  const rec = (...a) => window.__calls.push(a);
  window.AndroidApp = {
    version: () => '1.0.1',
    saveToDownloads: (n, m, c) => { rec('saveToDownloads', n, m, c); return true; },
    shareFile: (n, m, c) => { rec('shareFile', n, m, c); return true; },
    vibrate: p => rec('vibrate', p),
    setReminders: j => rec('setReminders', j),
    testReminder: s => rec('testReminder', s),
    reminderStatus: () => JSON.stringify({ notifications: window.__notif, exact: true }),
    requestNotificationPermission: () => { rec('requestNotificationPermission'); window.__notif = true; },
    openNotificationSettings: () => rec('openNotificationSettings'),
  };
};

async function fresh(b, time, { storage, app } = {}) {
  const ctx = await b.newContext({ timezoneId: 'Europe/London', viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const p = await ctx.newPage();
  p.on('pageerror', e => { fails++; console.log('FAIL  page error: ' + e.message); });
  await p.clock.install({ time: new Date(time) });
  if (storage) await p.addInitScript(s => {
    if (!sessionStorage.getItem('seeded')) { Object.entries(s).forEach(([k, v]) => localStorage.setItem(k, v)); sessionStorage.setItem('seeded', '1'); }
  }, storage);
  if (app) await p.addInitScript(fakeBridge);
  await p.goto(URL);
  await p.clock.runFor(1500);
  return { ctx, p };
}
const txt = (p, id) => p.textContent('#' + id);
const logText = p => p.evaluate(() => document.querySelector('#historyList').innerText);
const btnTexts = p => p.evaluate(() => [...document.querySelectorAll('#actionArea button')].map(b => b.textContent));
const clickBtn = (p, part) => p.evaluate(t => [...document.querySelectorAll('#actionArea button')].find(b => b.textContent.includes(t)).click(), part);
async function center(p, sel) {
  await p.evaluate(() => window.scrollTo(0, 0));
  return p.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, sel);
}
async function tap(p, sel) { const c = await center(p, sel); await p.mouse.move(c.x, c.y); await p.mouse.down(); await p.clock.runFor(120); await p.mouse.up(); await p.clock.runFor(300); }
async function hold(p, sel, ms = 1100) { const c = await center(p, sel); await p.mouse.move(c.x, c.y); await p.mouse.down(); await p.clock.runFor(ms); await p.mouse.up(); await p.clock.runFor(300); }
async function jump(p, iso) { await p.clock.fastForward(new Date(iso) - (await p.evaluate(() => Date.now()))); await p.clock.runFor(1500); }
const setTime = (p, field, v) => p.evaluate(([f, v]) => { openEdit(f); document.getElementById('editInput').value = v; applyEdit(); }, [field, v]);

const GRACE = JSON.stringify({ rotaStart: '07:00', rotaEnd: '19:00', breakStart: '12:30', breakMins: 60, autoBreak: true, autoBackup: false,
  maxStintMins: 360, minBreakMins: 45, amberMins: 30, redMins: 15, graceMins: 15, reminders: true });

(async () => {
  const b = await chromium.launch();
  let ctx, p, log;

  // ---- A normal 07:00-19:00 day ----
  ({ ctx, p } = await fresh(b, '2026-11-03T06:59:30'));
  check('idle: in at 07:00 means out by 19:00', (await txt(p, 'cardAValue')) === '19:00');
  await jump(p, '2026-11-03T07:00:00');
  await tap(p, '#actionArea .btn-start');
  check('clock in registers', (await txt(p, 'statusText')).includes('before break'));
  check('time until break ~5:30', /^5:(29|30)/.test(await txt(p, 'heroTimer')), await txt(p, 'heroTimer'));
  check('must clock out by 19:00', (await txt(p, 'cardAValue')) === '19:00');
  await jump(p, '2026-11-03T12:45:00');
  check('break starts automatically at 12:30', (await txt(p, 'heroLabel')) === 'Break remaining');
  await jump(p, '2026-11-03T13:30:30');
  check('after break: time until finish', (await txt(p, 'heroLabel')) === 'Time until finish');
  await jump(p, '2026-11-03T18:35:00');
  check('amber 30 min before finish', (await p.getAttribute('#heroCard', 'class')).includes('theme-amber'));
  await jump(p, '2026-11-03T18:50:00');
  check('red 15 min before finish', (await p.getAttribute('#heroCard', 'class')).includes('theme-red'));
  await tap(p, '#actionArea .btn-end');
  check('a short tap does not clock out', (await txt(p, 'statusText')).includes('after break'));
  await jump(p, '2026-11-03T18:58:00');
  await hold(p, '#actionArea .btn-end');
  check('press-and-hold clocks out, legal', (await txt(p, 'statusText')) === 'Shift complete' && (await txt(p, 'heroLabel')).includes('legal'));
  const c0 = await center(p, '#actionArea .btn-main');
  await p.mouse.click(c0.x, c0.y); await p.clock.runFor(200);
  check('tap straight after clock-out is ignored', (await txt(p, 'statusText')) === 'Shift complete');
  await p.click('#toastUndo'); await p.clock.runFor(300);
  check('undo reopens the shift', (await txt(p, 'statusText')).includes('after break') && (await p.evaluate(() => history.length)) === 0);
  await ctx.close();

  // ---- Taps always register ----
  ({ ctx, p } = await fresh(b, '2026-11-03T06:59:30'));
  let missed = 0;
  for (let i = 0; i < 10; i++) {
    await p.evaluate(() => { shift = null; save(); lastPhase = null; tick(); });
    await tap(p, '#actionArea .btn-start');
    if (!(await p.evaluate(() => shift && shift.clockIn))) missed++;
  }
  check('10/10 taps on Clock In register', missed === 0, `missed ${missed}`);
  await ctx.close();

  // ---- Early start + short break ----
  ({ ctx, p } = await fresh(b, '2026-11-03T06:45:00'));
  await tap(p, '#actionArea .btn-start');
  check('early start: out by 18:45', (await txt(p, 'cardAValue')) === '18:45');
  await jump(p, '2026-11-03T13:10:00');
  await tap(p, '#actionArea .btn-plain');
  check('back early after 40 min: out by 18:25', (await txt(p, 'cardAValue')) === '18:25');
  check('both reasons given', (await txt(p, 'heroNotes')).includes('early start + short break'));
  await ctx.close();

  // ---- Forgot to clock out ----
  ({ ctx, p } = await fresh(b, '2026-11-10T07:00:00'));
  await tap(p, '#actionArea .btn-start');
  await jump(p, '2026-11-11T06:50:00');
  check('next morning: shift still open, no breach', (await txt(p, 'statusText')) === 'Shift still open' && !(await p.getAttribute('#heroCard', 'class')).includes('breach'));
  check('one-tap fix offered for 19:00 yesterday', (await btnTexts(p)).some(t => t.includes('I CLOCKED OUT AT 19:00 (TUE 10 NOV)')));
  await clickBtn(p, 'I CLOCKED OUT AT'); await p.clock.runFor(500);
  check('logged as 19:00 on the 10th', await p.evaluate(() => history.length === 1 && hm(history[0].clockOut) === '19:00' && new Date(history[0].clockOut).getDate() === 10));
  await ctx.close();

  // ---- Edit and add logbook shifts ----
  ({ ctx, p } = await fresh(b, '2026-11-15T10:00:00'));
  await p.evaluate(() => {
    const ci = new Date(2026, 10, 12, 7, 0).getTime();
    history = [{ id: 'bad', clockIn: ci, breakStart: ci + 5.5 * 3600e3, breakEnd: ci + 6.5 * 3600e3, clockOut: ci + 23.8 * 3600e3, breakMins: 60 }];
    save(); renderHistory();
  });
  await p.click('.btn-edit-h'); await p.fill('#shOut', '19:00'); await p.dispatchEvent('#shOut', 'input');
  check('editor preview turns legal', (await txt(p, 'shiftPreview')).includes('legal'));
  await p.click('#shiftSave'); await p.clock.runFor(300);
  check('entry fixed in place', await p.evaluate(() => history.length === 1 && history[0].id === 'bad' && calc(history[0], history[0].clockOut).duty === 11 * 3600e3));
  await p.click('#addShiftBtn');
  check('add form: yesterday + rota', (await p.inputValue('#shDate')) === '2026-11-14' && (await p.inputValue('#shIn')) === '07:00' && (await p.inputValue('#shOut')) === '19:00');
  await p.click('#shiftSave'); await p.clock.runFor(300);
  check('missed shift added', (await p.evaluate(() => history.length)) === 2);
  await p.click('#addShiftBtn'); await p.fill('#shDate', '2026-11-16'); await p.dispatchEvent('#shDate', 'input');
  check('future date rejected', (await txt(p, 'shiftError')).includes('future'));
  await p.click('#shiftCancel');
  await ctx.close();

  // ---- Late-arrival adjustment and cover shifts ----
  ({ ctx, p } = await fresh(b, '2026-11-16T07:09:40', { storage: { dc_settings_v2: GRACE, dc_history_v2: '[]' } }));
  await tap(p, '#actionArea .btn-start');
  check('07:09 within adjustment: finish 19:00, green note', (await txt(p, 'cardAValue')) === '19:00' && (await txt(p, 'heroNotes')).includes('Arrived 07:09: within 15-min adjustment, duty counted from 07:00'));
  await ctx.close();
  ({ ctx, p } = await fresh(b, '2026-11-16T07:20:00', { storage: { dc_settings_v2: GRACE, dc_history_v2: '[]' } }));
  await tap(p, '#actionArea .btn-start');
  check('07:20: still from 07:00, "5 min past" note', (await txt(p, 'cardAValue')) === '19:00' && (await txt(p, 'heroNotes')).includes('5 min past 15-min adjustment'));
  await ctx.close();
  ({ ctx, p } = await fresh(b, '2026-11-16T13:05:10', { storage: { dc_settings_v2: GRACE, dc_history_v2: '[]' } }));
  await tap(p, '#actionArea .btn-start');
  check('cover shift in at 13:05: start 13:00, finish 01:00', (await txt(p, 'tlSched')) === '13:00' && (await txt(p, 'cardAValue')) === '01:00' && (await txt(p, 'heroNotes')).includes('within 15-min adjustment, duty counted from 13:00'));
  await setTime(p, 'schedStart', '12:30'); await p.clock.runFor(300);
  check('shift start set to 12:30: 20 min past', (await txt(p, 'heroNotes')).includes('20 min past 15-min adjustment, duty counted from 12:30'));
  await ctx.close();

  // ---- Notes ----
  ({ ctx, p } = await fresh(b, '2026-11-16T07:21:00', { storage: { dc_settings_v2: GRACE, dc_history_v2: '[]' } }));
  await tap(p, '#actionArea .btn-start');
  await p.click('#noteBtn'); await p.fill('#noteInput', 'Locked out at the gate <b>x</b>'); await p.click('#noteSave'); await p.clock.runFor(300);
  await jump(p, '2026-11-16T18:58:00'); await hold(p, '#actionArea .btn-end');
  log = await logText(p);
  check('note in logbook under arrival line, as plain text', log.includes('6 min past 15-min adjustment, duty counted from 07:00\nNote: Locked out at the gate <b>x</b>') && (await p.evaluate(() => !document.querySelector('#historyList b'))), log);
  await ctx.close();

  // ---- Backup and restore (browser) ----
  ({ ctx, p } = await fresh(b, '2026-11-03T07:00:00'));
  await tap(p, '#actionArea .btn-start');
  await jump(p, '2026-11-03T18:58:00');
  const autoDl = p.waitForEvent('download', { timeout: 5000 }).catch(() => null);
  await hold(p, '#actionArea .btn-end');
  const dl = await autoDl;
  check('browser: clock-out saves a backup download', !!dl);
  const bk = dl && await dl.path();
  await p.evaluate(() => localStorage.clear()); await p.reload(); await p.clock.runFor(800);
  check('after wipe: restore offered', (await btnTexts(p)).some(t => t.includes('Restore logbook')));
  p.on('dialog', d => d.accept());
  await p.setInputFiles('#restoreFile', bk); await p.clock.runFor(500); await p.waitForTimeout(300);
  check('restore brings the shift back', (await p.evaluate(() => history.length)) === 1);
  check('browser: no reminders section in Settings', await p.evaluate(() => document.getElementById('appReminders').style.display === 'none'));
  await ctx.close();

  // ---- Inside the Android app (bridge stand-in) ----
  const calls = (p, name) => p.evaluate(n => window.__calls.filter(c => c[0] === n), name);
  ({ ctx, p } = await fresh(b, '2026-11-03T06:59:50', { app: true }));
  check('app: no reminders while off duty', (await calls(p, 'setReminders')).every(c => c[1] === '[]'));
  await jump(p, '2026-11-03T07:00:00');
  await tap(p, '#actionArea .btn-start');
  check('app: asks for notification permission at first clock-in', (await calls(p, 'requestNotificationPermission')).length === 1);
  let sr = await calls(p, 'setReminders');
  let rem = JSON.parse(sr[sr.length - 1][1]);
  const at = r => new Date(r.at).toTimeString().slice(0, 5);
  check('app: reminders at 18:30, 18:45 and 19:00', rem.map(at).join(' ') === '18:30 18:45 19:00', JSON.stringify(rem));
  check('app: reminder wording', rem[0].title === '30 min to your legal finish' && rem[0].text === 'Clock out by 19:00 to stay within 11h duty.' && rem[2].title === '11h duty reached: clock out now', JSON.stringify(rem));
  const before = sr.length;
  await p.clock.runFor(5000);
  check('app: not re-sent every tick', (await calls(p, 'setReminders')).length === before);
  await jump(p, '2026-11-03T13:10:00');
  await tap(p, '#actionArea .btn-plain');
  sr = await calls(p, 'setReminders'); rem = JSON.parse(sr[sr.length - 1][1]);
  check('app: short break moves reminders to 18:10 / 18:25 / 18:40', rem.map(at).join(' ') === '18:10 18:25 18:40', JSON.stringify(rem));
  // settings
  await p.click('#settingsBtn');
  check('app: Settings shows lock-screen reminders', await p.evaluate(() => document.getElementById('appReminders').style.display === '' && document.getElementById('setReminders').checked));
  check('app: status says notifications on', !(await txt(p, 'reminderInfo')).includes('off') && (await p.evaluate(() => document.getElementById('notifBtn').style.display === 'none')), await txt(p, 'reminderInfo'));
  if (SHOTS) await p.screenshot({ path: path.join(SHOTS, 'app-settings.png') });
  await p.click('#testReminderBtn'); await p.clock.runFor(200);
  check('app: test reminder requested for 10 s', JSON.stringify(await calls(p, 'testReminder')) === '[["testReminder",10]]');
  check('app: info message has no Undo', (await txt(p, 'toastMsg')).includes('test reminder') && (await p.evaluate(() => document.getElementById('toastUndo').style.display === 'none')));
  check('app: back button closes Settings', await p.evaluate(() => appHandleBack() === true && !document.getElementById('settingsModal').classList.contains('open') && appHandleBack() === false));
  await p.click('#settingsBtn'); await p.uncheck('#setReminders'); await p.click('#settingsSave'); await p.clock.runFor(300);
  sr = await calls(p, 'setReminders');
  check('app: turning reminders off cancels them', sr[sr.length - 1][1] === '[]');
  await p.click('#settingsBtn'); await p.check('#setReminders'); await p.click('#settingsSave'); await p.clock.runFor(300);
  // finish
  await jump(p, '2026-11-03T18:12:00');
  check('app: vibrates on turning amber', (await calls(p, 'vibrate')).length >= 1);
  await jump(p, '2026-11-03T18:39:00');
  await hold(p, '#actionArea .btn-end');
  sr = await calls(p, 'setReminders');
  check('app: clocking out cancels reminders', sr[sr.length - 1][1] === '[]');
  const saved = await calls(p, 'saveToDownloads');
  check('app: clock-out backup saved through the app', saved.length === 1 && /^driver-clock-backup-2026-11-03\.json$/.test(saved[0][1]) && JSON.parse(saved[0][3]).history.length === 1, JSON.stringify(saved.map(s => s[1])));
  await p.click('#backupBtn'); await p.clock.runFor(200);
  await p.click('#csvBtn'); await p.clock.runFor(200);
  const shared = await calls(p, 'shareFile');
  check('app: Back up and CSV use the share sheet', shared.length === 2 && shared[0][2] === 'application/json' && shared[1][2] === 'text/csv' && shared[1][3].startsWith('"Date"'), JSON.stringify(shared.map(s => [s[1], s[2]])));
  check('app: footnote says data is safe in the app', (await p.textContent('.footnote')).includes('stored inside this app'));
  await ctx.close();

  // forgotten shift in the app: no reminders
  ({ ctx, p } = await fresh(b, '2026-11-10T07:00:00', { app: true }));
  await tap(p, '#actionArea .btn-start');
  await jump(p, '2026-11-11T06:50:00');
  sr = await calls(p, 'setReminders');
  check('app: forgotten shift cancels reminders', sr[sr.length - 1][1] === '[]');
  await ctx.close();

  // notifications refused: settings offers a way to fix it
  ({ ctx, p } = await fresh(b, '2026-11-03T10:00:00', { app: true }));
  await p.evaluate(() => { window.AndroidApp.requestNotificationPermission = () => window.__calls.push(['requestNotificationPermission']); });
  await p.click('#settingsBtn');
  check('app: notifications off is explained', (await txt(p, 'reminderInfo')).includes('Notifications are off') && (await txt(p, 'notifBtn')) === 'Allow notifications');
  await p.click('#notifBtn');
  check('app: second press opens notification settings', (await txt(p, 'notifBtn')) === 'Open notification settings');
  await p.click('#notifBtn');
  check('app: notification settings opened', (await calls(p, 'openNotificationSettings')).length === 1);
  await p.click('#testReminderBtn');
  check('app: test refused until notifications allowed', (await calls(p, 'testReminder')).length === 0 && (await txt(p, 'toastMsg')) === 'Allow notifications first');
  await ctx.close();

  await b.close();
  console.log(`\n${passes} passed, ${fails} failed`);
  process.exit(fails ? 1 : 0);
})();
