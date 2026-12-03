/**
 * Тренировки · энди в городе — прием данных из приложений подопечных.
 *
 * Приложение подопечного присылает сюда свои отметки (подходы, веса, повторы, заметки,
 * ощущения, вес тела, рост, возраст). Скрипт записывает их в таблицу этого подопечного:
 *   • лист «Дневник приложения» — все тренировки, которые он отмечал, по подходам;
 *   • лист «Профиль приложения» — вес тела по датам, рост, возраст;
 *   • скрытый лист «_приложение» — резервная копия, чтобы на новом телефоне всё вернулось.
 * Твои листы с программой скрипт не трогает.
 *
 * Этот файл собирается из настроек подопечных: python3 tools/make_script.py
 */

const CLIENTS = {
  "david": {
    "name": "Давид",
    "sheet": "1RjbYRj1FuKJqu0f3AlabY1z7UD8XjWwrH9eFarH3no4",
    "token": "3ca17f665054f3c668f9bf23"
  },
  "dima": {
    "name": "Дима",
    "sheet": "16T2JhxtmXjeqeHu9LRHCVquJ_9YKoC-y4fIrgWt5uIY",
    "token": "09eb3ae3b92862d972b7a8ca"
  },
  "egor": {
    "name": "Егор",
    "sheet": "1euG48XwpLK1605Bo5XTOjVdokfiNSYsQXApGg69uN3I",
    "token": "b1da9786a3b93bfe16ecef2e"
  },
  "ilya": {
    "name": "Илья",
    "sheet": "1NKLnxFTr_femGvEc5azsRsODt6UNdz-zbIAKgzQowcg",
    "token": "e3c634102ea1ef90debfaff4"
  },
  "stepa": {
    "name": "Степа",
    "sheet": "13Jry4QzrDUO-M-OcOodB1ae-9nvEbRyTCVqWDYDuMW8",
    "token": "7e856c69be072287e0041f52"
  }
};

const DIARY = 'Дневник приложения';
const PROFILE = 'Профиль приложения';
const BACKUP = '_приложение';
const CHUNK = 40000; // ячейка Google Таблиц вмещает до 50 000 символов

function doGet(e) {
  const c = client_(e.parameter);
  if (!c) return json_({ok: false, error: 'unknown client'});
  if (e.parameter.ping) return json_({ok: true, name: c.name});
  const sh = SpreadsheetApp.openById(c.sheet).getSheetByName(BACKUP);
  if (!sh || sh.getLastRow() === 0) return json_({ok: true, log: null});
  const parts = sh.getRange(1, 1, sh.getLastRow(), 1).getValues().map(r => r[0]).join('');
  return json_({ok: true, log: parts ? JSON.parse(parts) : null});
}

function doPost(e) {
  const d = JSON.parse(e.postData.contents);
  const c = client_(d);
  if (!c) return json_({ok: false, error: 'unknown client'});
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.openById(c.sheet);
    writeBackup_(ss, d.log);
    writeDiary_(ss, d.rows || [], d.sentAt);
    writeProfile_(ss, d.profile || {});
  } finally {
    lock.releaseLock();
  }
  return json_({ok: true});
}

function client_(p) {
  const c = CLIENTS[p.id];
  return c && c.token === p.token ? c : null;
}

function sheet_(ss, name) {
  return ss.getSheetByName(name) || ss.insertSheet(name);
}

function writeBackup_(ss, log) {
  const sh = sheet_(ss, BACKUP);
  const s = JSON.stringify(log || {});
  const parts = [];
  for (let i = 0; i < s.length; i += CHUNK) parts.push([s.slice(i, i + CHUNK)]);
  sh.clear();
  if (parts.length) sh.getRange(1, 1, parts.length, 1).setNumberFormat('@').setValues(parts);
  if (!sh.isSheetHidden()) sh.hideSheet();
}

function writeDiary_(ss, rows, sentAt) {
  const sh = sheet_(ss, DIARY);
  const head = ['Неделя', 'День', 'Тренировка', 'Упражнение', 'Подход', 'План', 'Вес', 'Раз', 'Сделано', 'Заметка'];
  sh.clear();
  sh.getRange(1, 1).setValue('Обновлено из приложения: ' + (sentAt || new Date().toLocaleString('ru-RU')));
  sh.getRange(2, 1, 1, head.length).setValues([head]).setFontWeight('bold');
  if (rows.length) sh.getRange(3, 1, rows.length, head.length).setValues(rows.map(r => head.map((_, i) => r[i] === undefined ? '' : r[i])));
  sh.setFrozenRows(2);
  sh.autoResizeColumns(1, head.length);
}

function writeProfile_(ss, p) {
  const sh = sheet_(ss, PROFILE);
  sh.clear();
  const out = [['Рост, см', p.h || ''], ['Возраст', p.age || ''], ['', ''], ['Дата', 'Вес тела, кг']];
  (p.weights || []).forEach(w => out.push([w.d, w.kg]));
  sh.getRange(1, 1, out.length, 2).setValues(out);
  sh.getRange(4, 1, 1, 2).setFontWeight('bold');
  sh.autoResizeColumns(1, 2);
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/** Запусти один раз вручную (кнопка «Выполнить»), чтобы Google спросил разрешение на доступ к таблицам. */
function checkAccess() {
  Object.keys(CLIENTS).forEach(id => Logger.log(id + ': ' + SpreadsheetApp.openById(CLIENTS[id].sheet).getName()));
}
