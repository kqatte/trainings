/**
 * Тренировки · энди в городе.
 * Прием данных из приложений подопечных.
 *
 * Приложение присылает отметки: подходы, веса,
 * повторы, заметки, ощущения, вес тела, рост, возраст.
 * Скрипт пишет их в таблицу этого подопечного:
 *  - лист «Дневник приложения» — тренировки по подходам;
 *  - лист «Профиль приложения» — вес тела, рост, возраст;
 *  - скрытый лист «_приложение» — резервная копия.
 * Листы с программой скрипт не трогает.
 *
 * Собирается из настроек: python3 tools/make_script.py
 */

const CLIENTS = {
  david: {
    name: "Давид",
    sheet: '1RjbYRj1FuKJqu0f3AlabY1z7UD8XjWwrH9eFarH3no4',
    token: '3ca17f665054f3c668f9bf23'
  },
  dima: {
    name: "Дима",
    sheet: '16T2JhxtmXjeqeHu9LRHCVquJ_9YKoC-y4fIrgWt5uIY',
    token: '09eb3ae3b92862d972b7a8ca'
  },
  egor: {
    name: "Егор",
    sheet: '1euG48XwpLK1605Bo5XTOjVdokfiNSYsQXApGg69uN3I',
    token: 'b1da9786a3b93bfe16ecef2e'
  },
  egork: {
    name: "Егор",
    sheet: '14q1BVmIsHwRFCyUGnGRNkrj4EdkhFOxn2_zhPt88Dlw',
    token: 'bd68d4adb17fc856070609ab'
  },
  ilya: {
    name: "Илья",
    sheet: '1NKLnxFTr_femGvEc5azsRsODt6UNdz-zbIAKgzQowcg',
    token: 'e3c634102ea1ef90debfaff4'
  },
  ivan: {
    name: "Иван",
    sheet: '1n75ht6jEMappAVEQ9pFr9IAQaKpBQ0R0vWvEP9sR3-I',
    token: '03414b9fdade71bb58f0023c'
  },
  makar: {
    name: "Макар",
    sheet: '1Aet0q2XHQoNWmcbjAfdm7k9N-hfu2nID7MDASopqlv8',
    token: '99dd314f7cf62a3c21c271d4'
  },
  mirali: {
    name: "Мирали",
    sheet: '1tEldU1869F51f7G6HZhgcIyxizFuSyvOGr8fE5TZzPM',
    token: '150ea9021498d16ae6a35adf'
  },
  stas: {
    name: "Стас",
    sheet: '1vtnouKre28HmYvnX0wMJkB6R7D3jLJHspQk5jZBacSI',
    token: '1b86babcf1822bb91000b002'
  },
  stepa: {
    name: "Степа",
    sheet: '13Jry4QzrDUO-M-OcOodB1ae-9nvEbRyTCVqWDYDuMW8',
    token: '7e856c69be072287e0041f52'
  }
};

const DIARY = 'Дневник приложения';
const PROFILE = 'Профиль приложения';
const BACKUP = '_приложение';
// ячейка вмещает до 50 000 символов
const CHUNK = 40000;

function doGet(e) {
  const c = client_(e.parameter);
  if (!c) {
    return json_({ok: false, error: 'unknown client'});
  }
  if (e.parameter.ping) {
    return json_({ok: true, name: c.name});
  }
  const ss = SpreadsheetApp.openById(c.sheet);
  const sh = ss.getSheetByName(BACKUP);
  if (!sh || sh.getLastRow() === 0) {
    return json_({ok: true, log: null});
  }
  const n = sh.getLastRow();
  const vals = sh.getRange(1, 1, n, 1).getValues();
  const text = vals.map(function (r) {
    return r[0];
  }).join('');
  return json_({ok: true, log: text ? JSON.parse(text) : null});
}

function doPost(e) {
  const d = JSON.parse(e.postData.contents);
  const c = client_(d);
  if (!c) {
    return json_({ok: false, error: 'unknown client'});
  }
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
  if (c && c.token === p.token) {
    return c;
  }
  return null;
}

function sheet_(ss, name) {
  return ss.getSheetByName(name) || ss.insertSheet(name);
}

function writeBackup_(ss, log) {
  const sh = sheet_(ss, BACKUP);
  const s = JSON.stringify(log || {});
  const parts = [];
  for (let i = 0; i < s.length; i += CHUNK) {
    parts.push([s.slice(i, i + CHUNK)]);
  }
  sh.clear();
  if (parts.length) {
    const r = sh.getRange(1, 1, parts.length, 1);
    r.setNumberFormat('@');
    r.setValues(parts);
  }
  if (!sh.isSheetHidden()) {
    sh.hideSheet();
  }
}

function writeDiary_(ss, rows, sentAt) {
  const sh = sheet_(ss, DIARY);
  const head = [
    'Неделя', 'День', 'Тренировка', 'Упражнение',
    'Подход', 'План', 'Вес', 'Раз', 'Сделано', 'Заметка'
  ];
  const w = head.length;
  const when = sentAt || new Date().toLocaleString('ru-RU');
  sh.clear();
  sh.getRange(1, 1).setValue('Обновлено из приложения: ' + when);
  sh.getRange(2, 1, 1, w).setValues([head]);
  sh.getRange(2, 1, 1, w).setFontWeight('bold');
  if (rows.length) {
    const data = rows.map(function (r) {
      return head.map(function (_, i) {
        return r[i] === undefined ? '' : r[i];
      });
    });
    sh.getRange(3, 1, data.length, w).setValues(data);
  }
  sh.setFrozenRows(2);
  sh.autoResizeColumns(1, w);
}

function writeProfile_(ss, p) {
  const sh = sheet_(ss, PROFILE);
  sh.clear();
  const out = [];
  out.push(['Рост, см', p.h || '']);
  out.push(['Возраст', p.age || '']);
  out.push(['', '']);
  out.push(['Дата', 'Вес тела, кг']);
  (p.weights || []).forEach(function (x) {
    out.push([x.d, x.kg]);
  });
  sh.getRange(1, 1, out.length, 2).setValues(out);
  sh.getRange(4, 1, 1, 2).setFontWeight('bold');
  sh.autoResizeColumns(1, 2);
}

function json_(o) {
  const t = ContentService.createTextOutput(JSON.stringify(o));
  return t.setMimeType(ContentService.MimeType.JSON);
}

/**
 * Запусти один раз вручную (кнопка «Выполнить»),
 * чтобы Google спросил разрешение на доступ к таблицам.
 */
function checkAccess() {
  Object.keys(CLIENTS).forEach(function (id) {
    const name = SpreadsheetApp.openById(CLIENTS[id].sheet).getName();
    Logger.log(id + ': ' + name);
  });
}
