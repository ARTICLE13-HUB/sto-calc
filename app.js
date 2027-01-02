'use strict';

var IDB_NAME = 'autoservice_db';
var IDB_STORE = 'kv';
var _idb = null;

function openDB() {
  return new Promise(function (resolve, reject) {
    if (_idb) { resolve(_idb); return; }
    var req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = function () {
      var db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = function () { _idb = req.result; resolve(_idb); };
    req.onerror = function () { reject(req.error); };
  });
}

function idbSet(key, value) {
  return openDB().then(function (db) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, key);
      tx.oncomplete = function () { resolve(); };
      tx.onerror = function () { reject(tx.error); };
    });
  });
}

function idbGet(key) {
  return openDB().then(function (db) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(IDB_STORE, 'readonly');
      var req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(req.error); };
    });
  });
}

function idbDelete(key) {
  return openDB().then(function (db) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = function () { resolve(); };
      tx.onerror = function () { reject(tx.error); };
    });
  });
}

(function () {
  var STORAGE_KEY = 'autoservice_v3';

  var DEFAULT_BRANDS = {
    'Lada': {
      'Vesta': [{ name: '1.6 8V', k: 1.0 }, { name: '1.6 16V', k: 1.1 }, { name: '1.8 16V', k: 1.2 }],
      'Granta': [{ name: '1.6 8V', k: 1.0 }, { name: '1.6 16V', k: 1.1 }]
    },
    'Toyota': {
      'Camry': [{ name: '2.0', k: 1.2 }, { name: '2.5', k: 1.3 }, { name: '3.5', k: 1.5 }],
      'Corolla': [{ name: '1.6', k: 1.1 }, { name: '1.8', k: 1.15 }]
    },
    'Kia': {
      'Rio': [{ name: '1.4', k: 1.05 }, { name: '1.6', k: 1.1 }],
      'Ceed': [{ name: '1.6', k: 1.1 }, { name: '2.0', k: 1.2 }]
    },
    'Hyundai': {
      'Solaris': [{ name: '1.4', k: 1.05 }, { name: '1.6', k: 1.1 }],
      'Creta': [{ name: '1.6', k: 1.15 }, { name: '2.0', k: 1.25 }]
    }
  };

  var DEFAULT_PRICES = {
    'Автоэлектрика': [
      { name: 'Переборка генератора', price: 0 },
      { name: 'Переборка стартера', price: 0 },

      // Диагностика и поиск КЗ
      { name: 'Компьютерная диагностика (чтение / сброс ошибок сканером)', price: 800, fixedByK: { '*': 800 } },
      { name: 'Диагностика электрооборудования / проверка цепей (до 30 мин)', price: 1000, fixedByK: { '*': 1000 } },
      { name: 'Диагностика электропроводки (углублённая, осциллограф, CAN-шина, утечка тока)', price: 1800, fixedByK: { '*': 1800 } },
      { name: 'Поиск КЗ на поверхности (экспресс-проверка цепей и предохранителей, до 30 мин)', price: 1000, fixedByK: { '*': 1000 } },
      { name: 'Поиск КЗ в открытых цепях и подкапотном пространстве (1 н/ч)', price: 1200, fixedByK: { '*': 1200 } },
      { name: 'Поиск КЗ в труднодоступных жгутах (с демонтажем элементов салона / порогов / ковролина)', price: 3000, fixedByK: { '*': 3000 } },

      // Ремонт проводки и ЭБУ
      { name: 'Ремонт провода / разъёма в доступе (1–3 провода, термоусадка / пайка)', price: 1000, fixedByK: { '*': 1000 } },
      { name: 'Ремонт жгута проводки (в гофре двери / багажника, со снятием)', price: 2000, fixedByK: { '*': 2000 } },
      { name: 'Ремонт подкапотного / салонного жгута (со вскрытием косы)', price: 3500, fixedByK: { '*': 3500 } },
      { name: 'Ремонт ЭБУ (перепайка силового ключа / дорожек, без учёта диагностики)', price: 2000, fixedByK: { '*': 2000 } },

      // Отопитель (печка) и климат
      { name: 'Ремонт печки: замена резистора / реле / предохранителя отопителя', price: 800, fixedByK: { '*': 800 } },
      { name: 'Ремонт печки: снятие / установка моторчика отопителя (в доступе / за бардачком)', price: 1500, fixedByK: { '*': 1500 } },
      { name: 'Ремонт печки: снятие / установка моторчика отопителя (со сложным разбором / педального узла)', price: 3000, fixedByK: { '*': 3000 } },
      { name: 'Ремонт печки: замена моторчика заслонки климата (актуатора)', price: 1800, fixedByK: { '*': 1800 } },

      // Сигнализации и брелоки
      { name: 'Пропись брелока сигнализации (базовая, кнопка Valet в доступе)', price: 700, fixedByK: { '*': 700 } },
      { name: 'Пропись брелока сигнализации (со сложным доступом к Valet / разбором)', price: 1200, fixedByK: { '*': 1200 } },
      { name: 'Пропись брелока / метки GSM (StarLine S96 / Pandora через ПО)', price: 1500, fixedByK: { '*': 1500 } },
      { name: 'Демонтаж старой сигнализации (базовый)', price: 1500, fixedByK: { '*': 1500 } },
      { name: 'Демонтаж старой сигнализации (со сложными блокировками / разбором)', price: 2500, fixedByK: { '*': 2500 } },
      { name: 'Установка сигнализации без автозапуска (обычная, подключение к штатному ЦЗ)', price: 4000, fixedByK: { '*': 4000 } },
      { name: 'Установка электропривода (активатора) замка двери с протяжкой проводки (1 дверь)', price: 700, fixedByK: { '*': 700 } },
      { name: 'Установка сигнализации с автозапуском (стандарт, без CAN / без обходчика)', price: 6500, fixedByK: { '*': 6500 } },
      { name: 'Установка сигнализации с автозапуском 2CAN+2LIN (StarLine A93 / E96 / Pandora)', price: 8500, fixedByK: { '*': 8500 } },
      { name: 'Установка сигнализации GSM / GPS (StarLine S96 / Pandora с метками и настройкой ПО)', price: 11000, fixedByK: { '*': 11000 } },

      // Доп. оборудование (магнитолы, камеры, парктроники, свет)
      { name: 'Установка магнитолы 1DIN (в штатное место)', price: 1000, fixedByK: { '*': 1000 } },
      { name: 'Установка магнитолы 2DIN / Android (без камеры, с переходной рамкой)', price: 2000, fixedByK: { '*': 2000 } },
      { name: 'Установка камеры заднего вида (с протяжкой провода через салон)', price: 2500, fixedByK: { '*': 2500 } },
      { name: 'Установка видеорегистратора (скрытая проводка к блоку предохранителей / плафону)', price: 1200, fixedByK: { '*': 1200 } },
      { name: 'Установка парктроника (4 датчика в задний бампер, без снятия бампера)', price: 2500, fixedByK: { '*': 2500 } },
      { name: 'Установка парктроника (4 датчика, со снятием / установкой бампера)', price: 3500, fixedByK: { '*': 3500 } },
      { name: 'Установка ПТФ (противотуманных фар, протяжка проводки + реле + кнопка)', price: 2500, fixedByK: { '*': 2500 } }
    ],
    'Пользовательские': new Array()
  };

  var GENERATOR_PRICES = {
    'КФ 1.0 (простые)': {
      'Разборка / сборка генератора': 550,
      'Замена обоих подшипников (передний и задний + втулка)': 500,
      'Замена токосъемных колец (перепрессовка и пайка)': 450,
      'Замена реле-регулятора со щетками (на винтах снаружи)': 250,
      'Замена диодного моста (на винтах / простая пайка)': 350,
      'Замена шкива (обычный клиновой / поликлиновой)': 300,
      'Закисший корпус / срыв стяжных болтов (высверливание, нагрев)': 500
    },
    'КФ 1.3–1.5 (средней сложности)': {
      'Разборка / сборка генератора': 550,
      'Замена обоих подшипников': 700,
      'Замена токосъемных колец (с вычищением компаунда)': 650,
      'Замена реле-регулятора (со снятием задней крышки)': 350,
      'Замена диодного моста (распайка 3–6 выводов статора)': 500,
      'Замена шкива (обгонная муфта спецключом)': 450,
      'Закисший корпус / срыв стяжных болтов (высверливание, нагрев)': 500
    },
    'КФ 1.8–2.2 (сложные)': {
      'Разборка / сборка генератора': 550,
      'Замена обоих подшипников': 950,
      'Замена токосъемных колец (сложный доступ / нестандартный ротор)': 850,
      'Замена реле-регулятора (интегрированный, сложная распайка)': 500,
      'Замена диодного моста (многофазные обмотки, точечная сварка)': 700,
      'Замена шкива (закисшая обгонная муфта / демпферный шкив)': 650,
      'Закисший корпус / срыв стяжных болтов (высверливание, нагрев)': 500
    },
    'КФ 2.5–3.0+ (спецгенераторы)': {
      'Разборка / сборка генератора (жидкостное охлаждение / вакуумный насос / 48V)': 1600,
      'Комплексная переборка (подшипники, кольца, уплотнители корпуса)': 2200,
      'Замена реле-регулятора / электронного блока': 950,
      'Замена диодного моста / силового модуля': 1300,
      'Замена шкива / муфты': 850,
      'Закисший корпус / срыв стяжных болтов (высверливание, нагрев)': 600
    }
  };

  var STARTER_PRICES = {
    'КФ 1.0 (простые)': {
      'Разборка / сборка стартера': 550,
      'Замена втягивающего реле (на винтах снаружи)': 350,
      'Замена бендикса': 450,
      'Замена щёточного узла в сборе': 400,
      'Замена втулок стартера (комплект)': 450,
      'Закисший корпус / срыв стяжных болтов (высверливание, нагрев)': 500
    },
    'КФ 1.3–1.5 (средней сложности)': {
      'Разборка / сборка стартера': 550,
      'Замена втягивающего реле (со снятием / распайкой)': 500,
      'Замена бендикса (редукторный стартер)': 600,
      'Замена щёток с перепайкой / точечной сваркой': 750,
      'Замена втулок / планетарного редуктора': 650,
      'Закисший корпус / срыв стяжных болтов (высверливание, нагрев)': 500
    },
    'КФ 1.8–2.2 (сложные / иномарки / дизель)': {
      'Разборка / сборка стартера': 550,
      'Замена втягивающего реле (интегрированное / сложная распайка)': 700,
      'Замена бендикса (сложный редуктор / стопорное кольцо)': 850,
      'Замена щёток с перепайкой / точечной сваркой (сложный доступ)': 1000,
      'Замена втулок / планетарного редуктора / вилки': 900,
      'Закисший корпус / срыв стяжных болтов (высверливание, нагрев)': 500
    },
    'КФ 2.5–3.0+ (спецстартеры / коммерческий / Start-Stop)': {
      'Разборка / сборка стартера (усиленный / Start-Stop / 24V)': 1200,
      'Комплексная переборка (щётки, бендикс, редуктор, втулки)': 2500,
'Замена втягивающего реле / соленоида': 950,
'Замена щёточного узла / перепайка': 1200,
'Закисший корпус / срыв стяжных болтов (высверливание, нагрев)': 600
}
};
function elCreate(tag, className, text) {
var node = document.createElement(tag);
if (className) node.className = className;
if (text !== undefined && text !== null) node.textContent = String(text);
return node;
}
  function formatWorkName(name, isModelPart) {
    var s = String(name || '').trim();
    if (!s) return '';
    if (/переборка генератора/i.test(s)) return 'Переборка генератора';
    if (/переборка стартера/i.test(s)) return 'Переборка стартера';
    if (/^снятие/i.test(s)) return s;
    if (/^замена\b/i.test(s)) {
      return s.replace(/^замена\b/i, 'Снятие / установка / замена');
    }
    if (isModelPart) {
      return 'Снятие / установка / замена: ' + s;
    }
    return s;
  }

function clone(o) { return JSON.parse(JSON.stringify(o)); }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
function round50(v) { return Math.round(v / 50) * 50; }
function norm(s) { return String(s == null ? '' : s).toLowerCase().replace(/ё/g, 'е').trim(); }
function normPlate(s) { return String(s || '').toLowerCase().replace(/\s+/g, '').replace(/[^a-zа-я0-9]/g, ''); }
function fmt(n) { return Math.round(Number(n) || 0).toLocaleString('ru-RU') + ' ₽'; }
function monthKey(ts) {
var d = new Date(ts);
return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
}
function monthLabel(key) {
var p = String(key).split('-');
var n = ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'];
return (n.at(parseInt(p.at(1), 10) - 1) || '') + ' ' + p.at(0);
}
function dateLabel(ts) {
return new Date(ts).toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
function genKey(brandId, modId) { return String(brandId) + '_' + String(modId); }
function genLabel(m) {
var y = String(m.years || '').replace('0000', 'н.в.');
return m.model_name + (y ? ' ' + y : '');
}
function yearsLabel(y) { return String(y || '').replace('0000', 'н.в.'); }
function findModelByGenKey(key) {
for (var i = 0; i < state.models.length; i++) {
var m = state.models.at(i);
if (genKey(m.brand_id, m.mod_id) === key) return m;
}
return null;
}
function brandsFromModels() {
var seen = {}, out = new Array();
state.models.forEach(function (m) {
if (!seen[m.brand_name]) { seen[m.brand_name] = true; out.push(m.brand_name); }
});
return out.sort();
}
function modelsByBrand(brand) {
var seen = {}, out = new Array();
state.models.forEach(function (m) {
if (m.brand_name === brand && !seen[m.model_name]) {
seen[m.model_name] = true;
out.push(m.model_name);
}
});
return out.sort();
}
function gensByModel(brand, model) {
return state.models
.filter(function (m) { return m.brand_name === brand && m.model_name === model; })
.sort(function (a, b) { return String(a.years).localeCompare(String(b.years)); });
}
function enginesForGen(gen) {
if (!gen) return new Array();
return DEFAULT_BRANDS[gen.brand_name] && DEFAULT_BRANDS[gen.brand_name][gen.model_name]
? DEFAULT_BRANDS[gen.brand_name][gen.model_name]
: new Array();
}
var state = null;
var currentCar = null;
var modalCarId = null;
var searchTimer = null;
var currentAggregateType = 'generator';
var el = {};
function $(id) { return document.getElementById(id); }
function migratePrices(prices) {
var userWorks = (prices && Array.isArray(prices['Пользовательские'])) ? prices['Пользовательские'] : new Array();
var out = clone(DEFAULT_PRICES);
out['Пользовательские'] = userWorks
.filter(function (w) {
var n = norm(w.name);
return n.indexOf('переборка генератора') === -1 && n.indexOf('переборка стартера') === -1;
})
.map(function (w) {
return { name: w.name, price: Number(w.price) || 0 };
});
return out;
}
function loadState() {
var sync = null;
try {
var raw = localStorage.getItem(STORAGE_KEY);
if (raw) {
var p = JSON.parse(raw);
sync = {
prices: migratePrices(p.prices),
models: p.models || new Array(),
cars: p.cars || new Array(),
history: p.history || new Array(),
bookings: p.bookings || new Array(),
settings: Object.assign({ regionPercent: -25, sharePercent: 50, theme: 'auto' }, p.settings || {})
};
}
} catch (e) { console.warn('loadState error', e); }
if (!sync) {
sync = {
prices: clone(DEFAULT_PRICES),
models: new Array(),
cars: new Array(),
history: new Array(),
bookings: new Array(),
settings: { regionPercent: -25, sharePercent: 50, theme: 'auto' }
};
}
state = sync;
state.modelPrices = {};
return idbGet('modelPrices').then(function (mp) {
if (mp && typeof mp === 'object') state.modelPrices = mp;
return state;
}).catch(function (e) {
console.warn('IndexedDB read error', e);
return state;
});
}
function saveState() {
try {
var toSave = {
prices: state.prices,
models: state.models,
cars: state.cars,
history: state.history,
bookings: state.bookings,
settings: state.settings
};
localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
} catch (e) {
console.warn('saveState error', e);
}
}
function regionFactor() {
return 1 + (Number(state.settings.regionPercent) || 0) / 100;
}
function finalPrice(work, k) {
var kk = Number(k) || 1;
if (work && work.fixedByK) {
var byK = work.fixedByK[String(kk)];
if (byK !== undefined && byK !== null && byK !== '') return Math.round(Number(byK) || 0);
var wild = work.fixedByK['*'];
if (wild !== undefined && wild !== null && wild !== '') return Math.round(Number(wild) || 0);
}
return round50((Number(work && work.price) || 0) * kk * regionFactor());
}
function getCurrentCar() {
if (currentCar && state.cars.indexOf(currentCar) !== -1) return currentCar;
if (state.cars.length) {
currentCar = state.cars.at(state.cars.length - 1);
return currentCar;
}
return null;
}
function createCar() {
var car = {
id: uid(),
brand: '',
model: '',
years: '',
genKey: '',
engine: '',
k: 1,
plate: '',
mileage: '',
works: new Array(),
discount: 0,
status: 'work',
createdAt: Date.now(),
finishedAt: null
};
state.cars.push(car);
currentCar = car;
saveState();
return car;
}
function initCurrentCar() {
if (state.cars.length) currentCar = state.cars.at(state.cars.length - 1);
else createCar();
}
function carTitle(car) {
var parts = new Array();
if (car.brand) parts.push(car.brand);
if (car.model) parts.push(car.model);
if (car.years) parts.push(yearsLabel(car.years));
return parts.join(' ').trim() || 'Автомобиль';
}
function carTotal(car) {
var sum = 0;
(car.works || new Array()).forEach(function (w) { sum += (Number(w.price) || 0) * (Number(w.qty) || 0); });
return Math.round(sum * (1 - (Number(car.discount) || 0) / 100));
}
document.addEventListener('DOMContentLoaded', init);
  function init() {
    cacheEls();
    loadState().then(function () {
      applyTheme();
      initCurrentCar();
      bindEvents();
      renderAll();
      renderModelsCount();
      loadRemoteDatabases();
    });
  }

  function loadRemoteDatabases() {
    if (!state.models.length) {
      fetch('./models.json').then(function (r) {
        return r.ok ? r.json() : null;
      }).then(function (data) {
        if (Array.isArray(data) && data.length) {
          state.models = data.map(function (m) {
            return {
              brand_id: String(m.brand_id || ''),
              brand_name: String(m.brand_name || ''),
              mod_id: String(m.mod_id || ''),
              model_name: String(m.model_name || ''),
              years: String(m.years || '')
            };
          }).filter(function (m) { return m.brand_id && m.mod_id && m.model_name; });
          saveState();
          renderModelsCount();
          renderCarSelectors();
        }
      }).catch(function () {});
    }

    if (!Object.keys(state.modelPrices).length) {
      fetch('./modelPrices_full.json').then(function (r) {
        return r.ok ? r.json() : null;
      }).then(function (data) {
        if (data && typeof data === 'object' && data.modelPrices) {
          state.modelPrices = data.modelPrices;
          return idbSet('modelPrices', state.modelPrices).then(function () {
            renderWorksList();
          });
        }
      }).catch(function () {});
    }
  }

function cacheEls() {
el.screenTitle = $('screenTitle');
el.brandSelect = $('brandSelect');
el.modelSelect = $('modelSelect');
el.genSelect = $('genSelect');
el.engineSelect = $('engineSelect');
el.plateInput = $('plateInput');
el.mileageInput = $('mileageInput');
el.carHistoryBtn = $('carHistoryBtn');
el.newCarBtn = $('newCarBtn');
el.carsInWork = $('carsInWork');
el.worksList = $('worksList');
el.searchInput = $('searchInput');
el.searchResults = $('searchResults');
el.carWorks = $('carWorks');
el.discountInput = $('discountInput');
el.carTotal = $('carTotal');
el.copyBtn = $('copyBtn');
el.finishBtn = $('finishBtn');
el.monthSelect = $('monthSelect');
el.statusFilter = $('statusFilter');
el.historySearchInput = $('historySearchInput');
el.monthSummary = $('monthSummary');
el.historyList = $('historyList');
el.incomeCarsTotal = $('incomeCarsTotal');
el.incomeCarsWork = $('incomeCarsWork');
el.incomeCarsDone = $('incomeCarsDone');
el.incomeTotal = $('incomeTotal');
el.incomeDone = $('incomeDone');
el.incomeShare = $('incomeShare');
el.incomeShareLabel = $('incomeShareLabel');
el.incomeList = $('incomeList');
el.regionPercentInput = $('regionPercentInput');
el.sharePercentInput = $('sharePercentInput');
el.themeLight = $('themeLight');
el.themeDark = $('themeDark');
el.themeAuto = $('themeAuto');
el.modelsCount = $('modelsCount');
el.importModelsBtn = $('importModelsBtn');
el.importModelsFile = $('importModelsFile');
el.clearModelsBtn = $('clearModelsBtn');
el.exportBtn = $('exportBtn');
el.importBtn = $('importBtn');
el.importFile = $('importFile');
el.resetPriceBtn = $('resetPriceBtn');
el.modal = $('modal');
el.modalTitle = $('modalTitle');
el.modalBody = $('modalBody');
el.modalClose = $('modalClose');
el.modalCopy = $('modalCopy');
el.modalRestore = $('modalRestore');
el.modalDelete = $('modalDelete');
el.genModal = $('genModal');
el.genModalClose = $('genModalClose');
el.genCategorySelect = $('genCategorySelect');
el.genWorksList = $('genWorksList');
el.genAddBtn = $('genAddBtn');
el.genBrandsHint = $('genBrandsHint');
}
function onSearchInput() {
clearTimeout(searchTimer);
searchTimer = setTimeout(function () {
renderSearchResults();
}, 180);
}
function bindEvents() {
document.querySelectorAll('.tab-btn').forEach(function (btn) {
btn.addEventListener('click', function () { switchTab(btn.dataset.tab); });
});
el.brandSelect.addEventListener('change', onBrandChange);
el.modelSelect.addEventListener('change', onModelChange);
el.genSelect.addEventListener('change', onGenChange);
el.engineSelect.addEventListener('change', onEngineChange);
el.plateInput.addEventListener('input', onPlateInput);
el.mileageInput.addEventListener('input', onMileageInput);
el.carHistoryBtn.addEventListener('click', openCarHistory);
el.newCarBtn.addEventListener('click', onNewCar);
el.searchInput.addEventListener('input', onSearchInput);
el.discountInput.addEventListener('input', onDiscountInput);
el.copyBtn.addEventListener('click', copyCheck);
el.finishBtn.addEventListener('click', finishCar);
$('bookForm').addEventListener('submit', addBooking);
$('appendBtn').addEventListener('click', function () { $('appendFile').click(); });
$('appendFile').addEventListener('change', appendHistory);
$('bookFromCardBtn').addEventListener('click', bookFromCard);
$('bookBrand').addEventListener('change', function () { draft.brand = this.value; draft.model = ''; draft.genKey = ''; draft.years = ''; renderDraft(); });
$('bookModel').addEventListener('change', function () { draft.model = this.value; draft.genKey = ''; draft.years = ''; renderDraft(); });
$('bookGen').addEventListener('change', function () { var g = this.value ? findModelByGenKey(this.value) : null; draft.genKey = this.value; draft.years = g ? g.years : ''; renderDraft(); });
$('bookSearch').addEventListener('input', renderDraftResults);
$('bookDate').addEventListener('change', function () { if (this.value) { bookDay = this.value; if (draft.id) draft.date = bookDay; renderBookings(); } });
document.querySelectorAll('.pay-row .seg-btn').forEach(function (b) {
b.addEventListener('click', function () {
var inModal = b.parentNode.id === 'modalPay';
var found = inModal ? findAnyCar(modalCarId) : null;
var car = inModal ? found && found.car : getCurrentCar();
if (!car) return;
car.payment = b.dataset.pay;
saveState(); renderPay(b.parentNode.id, car);
if (inModal) { renderPay('cardPay', getCurrentCar()); renderIncome(); renderHistory(); }
});
});
document.querySelectorAll('#periodRow .seg-btn').forEach(function (b) {
b.addEventListener('click', function () { incomePeriod = b.dataset.period; incomeDate = new Date(); renderIncome(); });
});
$('periodPrev').addEventListener('click', function () { shiftPeriod(-1); });
$('periodNext').addEventListener('click', function () { shiftPeriod(1); });
el.monthSelect.addEventListener('change', renderHistory);
el.historySearchInput.addEventListener('input', renderHistory);
el.statusFilter.addEventListener('change', renderHistory);
el.regionPercentInput.addEventListener('input', onRegionPercentChange);
el.sharePercentInput.addEventListener('input', onSharePercentChange);
el.themeLight.addEventListener('click', function () { setTheme('light'); });
el.themeDark.addEventListener('click', function () { setTheme('dark'); });
el.themeAuto.addEventListener('click', function () { setTheme('auto'); });
$('themeFire').addEventListener('click', function () { setTheme('fire'); });
document.querySelectorAll('#colorRow .seg-btn').forEach(function (b) {
b.addEventListener('click', function () { state.settings.color = b.dataset.color; saveState(); applyTheme(); });
});
el.importModelsBtn.addEventListener('click', function () { el.importModelsFile.click(); });
el.importModelsFile.addEventListener('change', importModels);
el.clearModelsBtn.addEventListener('click', clearModels);
el.exportBtn.addEventListener('click', exportData);
el.importBtn.addEventListener('click', function () { el.importFile.click(); });
el.importFile.addEventListener('change', importData);
el.resetPriceBtn.addEventListener('click', resetPrices);
el.modalClose.addEventListener('click', closeModal);
el.modal.addEventListener('click', function (e) { if (e.target === el.modal) closeModal(); });
el.modalCopy.addEventListener('click', modalCopy);
el.modalRestore.addEventListener('click', modalRestore);
el.modalDelete.addEventListener('click', modalDelete);
el.genModalClose.addEventListener('click', function () { el.genModal.classList.add('hidden'); });
el.genModal.addEventListener('click', function (e) { if (e.target === el.genModal) el.genModal.classList.add('hidden'); });
el.genCategorySelect.addEventListener('change', renderGenWorks);
el.genAddBtn.addEventListener('click', addGenWorks);
}
function switchTab(tab) {
document.querySelectorAll('.tab').forEach(function (s) { s.classList.toggle('active', s.id === 'tab-' + tab); });
document.querySelectorAll('.tab-btn').forEach(function (b) { b.classList.toggle('active', b.dataset.tab === tab); });
var titles = { card: 'Карточка', history: 'История', income: 'Доход', book: 'Запись', settings: 'Настройки' };
if (el.screenTitle) el.screenTitle.textContent = titles[tab] || '';
if (tab === 'history') renderHistory();
if (tab === 'book') renderBookings();
if (tab === 'income') renderIncome();
if (tab === 'card') renderCard();
}
function renderAll() {
renderCard();
renderHistory();
renderIncome();
renderSettings();
}
function renderCard() {
var car = getCurrentCar();
if (!car) return;
renderCarSelectors();
renderCarsInWork();
el.plateInput.value = car.plate || '';
el.mileageInput.value = car.mileage || '';
el.discountInput.value = car.discount || 0;
renderWorksList();
renderCarWorks();
renderSearchResults();
renderPay('cardPay', car);
$('mileageInput').placeholder = '45000';
renderPlateHints();
}
function fillSelect(selectEl, placeholder, items) {
selectEl.innerHTML = '';
if (placeholder !== null) {
var defOpt = elCreate('option', '', placeholder);
defOpt.value = '';
selectEl.appendChild(defOpt);
}
items.forEach(function (item) {
var opt = elCreate('option', '', item.label);
opt.value = item.value;
selectEl.appendChild(opt);
});
}
function renderHero() {
var car = getCurrentCar(); if (!car) return;
$('heroTitle').textContent = car.brand ? [car.brand, car.model].filter(Boolean).join(' ') : 'Новая машина';
$('heroSub').textContent = [car.plate || 'Без номера', 'в работе'].join(' · ');
}
function renderCarSelectors() {
var car = getCurrentCar();
renderHero();
var brands = state.models.length ? brandsFromModels() : Object.keys(DEFAULT_BRANDS);
fillSelect(el.brandSelect, '— марка —', brands.map(function (b) { return { value: b, label: b }; }));
el.brandSelect.value = car.brand || '';
var models = state.models.length
? modelsByBrand(car.brand || '')
: (car.brand && DEFAULT_BRANDS[car.brand] ? Object.keys(DEFAULT_BRANDS[car.brand]) : new Array());
fillSelect(el.modelSelect, '— модель —', models.map(function (m) { return { value: m, label: m }; }));
el.modelSelect.value = car.model || '';
var gens = state.models.length ? gensByModel(car.brand || '', car.model || '') : new Array();
if (gens.length) {
fillSelect(el.genSelect, '— поколение —', gens.map(function (g) {
return { value: genKey(g.brand_id, g.mod_id), label: genLabel(g) };
}));
el.genSelect.value = car.genKey || '';
} else {
fillSelect(el.genSelect, '—', new Array());
el.genSelect.value = '';
}
var gen = car.genKey ? findModelByGenKey(car.genKey) : null;
var engines = gen ? enginesForGen(gen) : new Array();
if (!engines.length && car.brand && car.model && DEFAULT_BRANDS[car.brand] && DEFAULT_BRANDS[car.brand][car.model]) {
engines = DEFAULT_BRANDS[car.brand][car.model];
}
if (engines.length) {
fillSelect(el.engineSelect, '— двигатель —', engines.map(function (e, i) {
return { value: String(i), label: e.name + ' (k=' + e.k + ')' };
}));
var idx = -1;
for (var i = 0; i < engines.length; i++) if (engines.at(i).name === car.engine) { idx = i; break; }
el.engineSelect.value = idx === -1 ? '' : String(idx);
} else {
fillSelect(el.engineSelect, '—', new Array());
el.engineSelect.value = '';
}
}
function renderCarsInWork() {
var list = state.cars.filter(function (c) { return c.status === 'work'; });
el.carsInWork.innerHTML = '';
if (!list.length) {
el.carsInWork.appendChild(elCreate('div', 'hint', 'Нет машин в работе'));
return;
}
list.forEach(function (c) {
var active = currentCar && c.id === currentCar.id ? ' active' : '';
var label = (c.plate || carTitle(c) || 'Машина') + ' · ' + fmt(carTotal(c));
var btn = elCreate('button', 'chip' + active, label);
btn.type = 'button';
btn.addEventListener('click', function () {
currentCar = c;
renderCard();
});
el.carsInWork.appendChild(btn);
});
}
function getItronikWorks(car) {
var list = new Array();
var rf = regionFactor();
if (car.genKey && state.modelPrices[car.genKey] && state.modelPrices[car.genKey].works) {
list = state.modelPrices[car.genKey].works.map(function (w) {
var base = Number(w.price) || 0;
return {
name: formatWorkName(w.name, true),
price: round50(base * rf)
};
});
}
if (!list.some(function (w) { return norm(w.name).indexOf('переборка генератора') !== -1; })) {
list.push({ name: 'Переборка генератора', price: 0 });
}
if (!list.some(function (w) { return norm(w.name).indexOf('переборка стартера') !== -1; })) {
list.push({ name: 'Переборка стартера', price: 0 });
}
list.sort(function (a, b) {
return String(a.name).localeCompare(String(b.name), 'ru');
});
return list;
}
function getCustomWorks(car) {
var list = new Array();
Object.keys(state.prices).forEach(function (node) {
(state.prices[node] || new Array()).forEach(function (w) {
list.push({
name: formatWorkName(w.name, false),
price: finalPrice(w, car.k)
});
});
});
return list;
}
function getAllSearchWorks(car) {
var itronik = getItronikWorks(car);
var custom = getCustomWorks(car);
var seen = {};
var out = new Array();
itronik.concat(custom).forEach(function (w) {
var cleanName = norm(w.name);
var key = cleanName.indexOf('переборка генератора') !== -1
? 'gen_rebuild'
: (cleanName.indexOf('переборка стартера') !== -1 ? 'starter_rebuild' : cleanName + '_' + w.price);
if (!seen[key]) {
seen[key] = true;
out.push(w);
}
});
out.sort(function (a, b) {
var baseA = String(a.name).split('(')[0].trim();
var baseB = String(b.name).split('(')[0].trim();
var cmp = baseA.localeCompare(baseB, 'ru');
if (cmp !== 0) return cmp;
return (Number(a.price) || 0) - (Number(b.price) || 0);
});
return out;
}
function addWorkToCar(w) {
var car = getCurrentCar();
if (!car || !w) return;
if (norm(w.name).indexOf('переборка генератора') !== -1) {
openGenModal('generator');
return;
}
if (norm(w.name).indexOf('переборка стартера') !== -1) {
openGenModal('starter');
return;
}
var displayName = w.name;
var existing = null;
for (var i = 0; i < car.works.length; i++) {
if (car.works.at(i).name === displayName) { existing = car.works.at(i); break; }
}
if (existing) existing.qty = (Number(existing.qty) || 1) + 1;
else car.works.push({ name: displayName, price: w.price, qty: 1 });
saveState();
renderCarWorks();
renderCarsInWork();
}
function buildWorkRow(w) {
var row = elCreate('div', 'work-item');
row.appendChild(elCreate('div', 'name', w.name));
var isAggregate = norm(w.name).indexOf('переборка генератора') !== -1 || norm(w.name).indexOf('переборка стартера') !== -1;
row.appendChild(elCreate('div', 'price', isAggregate ? 'выбор КФ' : fmt(w.price)));
var btn = elCreate('button', 'icon-btn', '+');
btn.type = 'button';
btn.addEventListener('click', function () { addWorkToCar(w); });
row.appendChild(btn);
return row;
}
function renderWorksList() {
var car = getCurrentCar();
if (!car) return;
var list = getItronikWorks(car);
el.worksList.innerHTML = '';
if (!car.genKey || !state.modelPrices[car.genKey] || !state.modelPrices[car.genKey].works || !state.modelPrices[car.genKey].works.length) {
var hintText = Object.keys(state.modelPrices).length
? 'Выберите марку, модель и поколение для прайса itronik'
: 'Загрузите прайс itronik в Настройках';
el.worksList.appendChild(elCreate('div', 'hint', hintText));
}
list.forEach(function (w) {
el.worksList.appendChild(buildWorkRow(w));
});
if (!el.searchInput.value.trim()) {
el.worksList.style.display = '';
el.searchResults.style.display = 'none';
}
}
function onBrandChange() {
var car = getCurrentCar(); if (!car) return;
car.brand = el.brandSelect.value;
car.model = ''; car.years = ''; car.genKey = ''; car.engine = ''; car.k = 1;
saveState();
renderCarSelectors(); renderCarsInWork(); renderWorksList(); renderSearchResults();
}
function onModelChange() {
var car = getCurrentCar(); if (!car) return;
car.model = el.modelSelect.value;
car.years = ''; car.genKey = ''; car.engine = ''; car.k = 1;
saveState();
renderCarSelectors(); renderCarsInWork(); renderWorksList(); renderSearchResults();
}
function onGenChange() {
var car = getCurrentCar(); if (!car) return;
var key = el.genSelect.value;
car.genKey = key;
var g = key ? findModelByGenKey(key) : null;
car.years = g ? g.years : '';
car.engine = ''; car.k = 1;
saveState();
renderCarSelectors(); renderCarsInWork(); renderWorksList(); renderSearchResults();
}
function onEngineChange() {
var car = getCurrentCar(); if (!car) return;
var v = el.engineSelect.value;
if (v === '') { car.engine = ''; car.k = 1; }
else {
var gen = car.genKey ? findModelByGenKey(car.genKey) : null;
var engines = gen ? enginesForGen(gen) : (DEFAULT_BRANDS[car.brand] && DEFAULT_BRANDS[car.brand][car.model]) || new Array();
var e = engines.at(Number(v));
if (e) { car.engine = e.name; car.k = e.k; }
}
saveState();
renderWorksList(); renderSearchResults(); renderCarsInWork();
}
// одинаковые на вид русские и латинские буквы считаем одной
function plateKey(s) {
return normPlate(s).replace(/[авекмнорстух]/g, function (ch) { return 'abekmhopctyx'.charAt('авекмнорстух'.indexOf(ch)); });
}
function findPastCars(query) {
var q = plateKey(query), seen = {}, car = getCurrentCar();
if (q.length < 2) return new Array();
return state.history.concat(state.cars)
.filter(function (c) { return c !== car && c.brand && plateKey(c.plate).indexOf(q) !== -1; })
.sort(function (a, b) { return (b.finishedAt || b.createdAt) - (a.finishedAt || a.createdAt); })
.filter(function (c) { var k = plateKey(c.plate); if (seen[k]) return false; seen[k] = true; return true; })
.slice(0, 5);
}
function fillFromPast(past) {
var car = getCurrentCar(); if (!car) return;
['plate', 'brand', 'model', 'years', 'genKey', 'engine', 'client', 'phone'].forEach(function (f) { car[f] = past[f] || ''; });
car.k = past.k || 1;
saveState(); renderCard();
$('mileageInput').placeholder = past.mileage ? 'было ' + past.mileage : '45000';
}
function renderPlateHints() {
var box = $('plateHints'); box.innerHTML = '';
var car = getCurrentCar(); if (!car) return;
findPastCars(car.plate).forEach(function (c) {
if (plateKey(c.plate) === plateKey(car.plate) && c.brand === car.brand && c.model === car.model) return;
var btn = elCreate('button', 'plate-hint', c.plate + ' · ' + carTitle(c));
btn.type = 'button';
btn.addEventListener('click', function () { fillFromPast(c); });
box.appendChild(btn);
});
}
function onPlateInput() {
setTimeout(function () {
var car = getCurrentCar(); if (!car) return;
// номер введён полностью и марка ещё не выбрана: подставляем сами
var full = plateKey(car.plate);
var exact = findPastCars(car.plate).filter(function (c) { return plateKey(c.plate) === full; }).at(0);
if (!car.brand && full.length >= 8 && exact) fillFromPast(exact); else renderPlateHints();
}, 0);
setTimeout(renderHero, 0);
var car = getCurrentCar(); if (!car) return;
car.plate = el.plateInput.value;
saveState();
renderCarsInWork();
}
function onMileageInput() {
var car = getCurrentCar(); if (!car) return;
car.mileage = el.mileageInput.value;
saveState();
}
function buildHistoryVisitBlock(c, clickable) {
var card = elCreate('div', 'history-card');
card.style.cursor = clickable ? 'pointer' : 'default';
if (!clickable) card.style.background = 'var(--input-bg)';
var ts = c.finishedAt || c.createdAt;
var statusLabel = c.status === 'done' ? 'завершён' : 'в работе';
var head = elCreate('div', 'hc-head');
var left = elCreate('div');
var title = elCreate('div', 'hc-title');
title.appendChild(document.createTextNode(dateLabel(ts) + ' · '));
var badge = elCreate('span', 'status-badge ' + (c.status === 'done' ? 'done' : 'work'), statusLabel);
title.appendChild(badge);
left.appendChild(title);
left.appendChild(elCreate('div', 'hc-sub', carTitle(c) + ' · Пробег: ' + (c.mileage || '—') + ' км'));
head.appendChild(left);
head.appendChild(elCreate('div', 'hc-sum', fmt(carTotal(c))));
card.appendChild(head);
var worksBox = elCreate('div', 'works-list');
worksBox.style.marginTop = '8px';
if (c.works && c.works.length) {
c.works.forEach(function (w) {
var row = elCreate('div', 'work-item');
row.appendChild(elCreate('div', 'name', w.name));
row.appendChild(elCreate('div', 'price', w.qty + ' × ' + fmt(w.price) + ' = ' + fmt(w.price * w.qty)));
worksBox.appendChild(row);
});
} else {
worksBox.appendChild(elCreate('div', 'hint', 'Нет работ'));
}
card.appendChild(worksBox);
return card;
}
function openCarHistory() {
var car = getCurrentCar(); if (!car) return;
var plate = normPlate(car.plate);
if (!plate) { alert('Введите госномер'); return; }
var all = state.cars.concat(state.history);
var list = all.filter(function (c) {
return normPlate(c.plate) === plate;
}).sort(function (a, b) {
return (b.finishedAt || b.createdAt) - (a.finishedAt || a.createdAt);
});
if (!list.length) {
alert('По этому номеру записей нет');
return;
}
el.modalTitle.textContent = 'История по номеру ' + (car.plate || '');
el.modalBody.innerHTML = '';
list.forEach(function (c) { el.modalBody.appendChild(buildHistoryVisitBlock(c, false)); });
el.modalRestore.style.display = 'none';
el.modalCopy.style.display = 'none';
el.modalDelete.style.display = 'none';
el.modal.classList.remove('hidden');
}
function renderSearchResults() {
var q = norm(el.searchInput.value);
var car = getCurrentCar(); if (!car) return;
if (!q) {
el.searchResults.innerHTML = '';
el.worksList.style.display = '';
el.searchResults.style.display = 'none';
return;
}
el.worksList.style.display = 'none';
el.searchResults.style.display = '';
el.searchResults.innerHTML = '';
var list = getAllSearchWorks(car);
var results = list.filter(function (w) {
return norm(w.name).indexOf(q) !== -1;
});
if (!results.length) {
el.searchResults.appendChild(elCreate('div', 'hint', 'Ничего не найдено. Добавить работу?'));
var f1 = elCreate('div', 'field');
var nameInp = elCreate('input');
nameInp.type = 'text';
nameInp.value = el.searchInput.value.trim();
nameInp.placeholder = 'Название работы';
f1.appendChild(nameInp);
el.searchResults.appendChild(f1);
var f2 = elCreate('div', 'field');
var priceInp = elCreate('input');
priceInp.type = 'number';
priceInp.inputMode = 'decimal';
priceInp.placeholder = 'Цена, ₽';
f2.appendChild(priceInp);
el.searchResults.appendChild(f2);
var addBtn = elCreate('button', 'btn primary', 'Добавить в прайс');
addBtn.type = 'button';
addBtn.addEventListener('click', function () {
var name = formatWorkName(nameInp.value.trim(), false);
var price = Number(priceInp.value);
if (!name || !price || price <= 0) { alert('Укажите название и цену'); return; }
var cur = getCurrentCar(); if (!cur) return;
if (cur.genKey) {
if (!state.modelPrices[cur.genKey]) state.modelPrices[cur.genKey] = { works: new Array() };
state.modelPrices[cur.genKey].works.push({ name: name, price: price });
idbSet('modelPrices', state.modelPrices).catch(function (e) { console.warn('IDB save error', e); });
} else {
if (!state.prices['Пользовательские']) state.prices['Пользовательские'] = new Array();
state.prices['Пользовательские'].push({ name: name, price: price });
saveState();
}
addWorkToCar({ name: name, price: price });
el.searchInput.value = '';
renderWorksList();
renderSearchResults();
});
el.searchResults.appendChild(addBtn);
return;
}
results.slice(0, 40).forEach(function (w) {
el.searchResults.appendChild(buildWorkRow(w));
});
}
function renderCarWorks() {
var car = getCurrentCar(); if (!car) return;
el.carWorks.innerHTML = '';
if (!car.works.length) {
el.carWorks.appendChild(elCreate('div', 'hint', 'Работы не добавлены'));
} else {
car.works.forEach(function (w, i) {
var row = elCreate('div', 'work-item');
row.appendChild(elCreate('div', 'name', w.name));
var qtyInp = elCreate('input', 'qty');
qtyInp.type = 'number';
qtyInp.min = '1';
qtyInp.step = '1';
qtyInp.value = String(w.qty);
qtyInp.addEventListener('change', function () {
w.qty = Math.max(1, parseInt(qtyInp.value, 10) || 1);
saveState(); updateTotal(); renderCarsInWork();
});
row.appendChild(qtyInp);
var priceInp = elCreate('input', 'edit-price');
priceInp.type = 'number';
priceInp.min = '0';
priceInp.step = '50';
priceInp.value = String(w.price);
priceInp.addEventListener('change', function () {
w.price = Math.max(0, Number(priceInp.value) || 0);
saveState(); updateTotal(); renderCarsInWork();
});
row.appendChild(priceInp);
var delBtn = elCreate('button', 'icon-btn remove', '✕');
delBtn.type = 'button';
delBtn.addEventListener('click', function () { removeWorkFromCar(i); });
row.appendChild(delBtn);
el.carWorks.appendChild(row);
});
}
updateTotal();
}
function openGenModal(type) {
currentAggregateType = type || 'generator';
var priceBook = currentAggregateType === 'starter' ? STARTER_PRICES : GENERATOR_PRICES;
var titleEl = el.genModal.querySelector('.modal-title, h2, h3');
if (titleEl) {
titleEl.textContent = currentAggregateType === 'starter' ? 'Переборка стартера' : 'Переборка генератора';
}
var cats = Object.keys(priceBook);
fillSelect(el.genCategorySelect, null, cats.map(function (k) { return { value: k, label: k }; }));
renderGenWorks();
el.genModal.classList.remove('hidden');
}
function renderGenWorks() {
var priceBook = currentAggregateType === 'starter' ? STARTER_PRICES : GENERATOR_PRICES;
var cat = el.genCategorySelect.value;
var works = priceBook[cat] || {};
var keys = Object.keys(works);
if (el.genBrandsHint) el.genBrandsHint.textContent = '';
el.genWorksList.innerHTML = '';
if (!keys.length) {
el.genWorksList.appendChild(elCreate('div', 'hint', 'Нет работ'));
return;
}
keys.forEach(function (rawName) {
var displayName = formatWorkName(rawName, false);
var row = elCreate('div', 'work-item');
var cb = elCreate('input', 'gen-check');
cb.type = 'checkbox';
cb.checked = rawName.indexOf('Разборка / сборка') !== -1;
cb.dataset.rawName = rawName;
cb.dataset.displayName = displayName;
cb.style.width = '22px';
cb.style.height = '22px';
row.appendChild(cb);
row.appendChild(elCreate('div', 'name', displayName));
row.appendChild(elCreate('div', 'price', fmt(works[rawName])));
el.genWorksList.appendChild(row);
});
}
function addGenWorks() {
var car = getCurrentCar(); if (!car) return;
var priceBook = currentAggregateType === 'starter' ? STARTER_PRICES : GENERATOR_PRICES;
var cat = el.genCategorySelect.value;
var works = priceBook[cat] || {};
var checks = el.genWorksList.querySelectorAll('.gen-check');
var added = 0;
checks.forEach(function (cb) {
if (!cb.checked) return;
var rawName = cb.dataset.rawName;
var displayName = cb.dataset.displayName;
var price = works[rawName] || 0;
var existing = null;
for (var i = 0; i < car.works.length; i++) {
if (car.works.at(i).name === displayName) { existing = car.works.at(i); break; }
}
if (existing) existing.qty = (Number(existing.qty) || 1) + 1;
else car.works.push({ name: displayName, price: price, qty: 1 });
added++;
});
saveState();
renderCarWorks();
renderCarsInWork();
el.genModal.classList.add('hidden');
if (added) alert('Добавлено работ: ' + added);
}
function removeWorkFromCar(idx) {
var car = getCurrentCar(); if (!car) return;
car.works.splice(idx, 1); saveState(); renderCarWorks(); renderCarsInWork();
}
function onDiscountInput() {
var car = getCurrentCar(); if (!car) return;
var v = Number(el.discountInput.value);
car.discount = isNaN(v) ? 0 : Math.min(100, Math.max(0, v));
saveState(); updateTotal(); renderCarsInWork();
}
function updateTotal() {
var car = getCurrentCar(); if (!car) return;
renderHero();
el.carTotal.textContent = fmt(carTotal(car));
}
function buildCheckText(car) {
var lines = new Array();
lines.push('🚗 ' + carTitle(car));
lines.push('Дата: ' + dateLabel(car.finishedAt || Date.now()));
if (car.plate) lines.push('Госномер: ' + car.plate);
lines.push('');
(car.works || new Array()).forEach(function (w, i) {
lines.push((i + 1) + '. ' + w.name + ' — ' + w.qty + ' × ' + fmt(w.price) + ' = ' + fmt(w.price * w.qty));
});
if (car.discount) lines.push('\nСкидка: ' + car.discount + '%');
lines.push('\nИтого: ' + fmt(carTotal(car)));
return lines.join('\n');
}
function copyText(text) {
if (navigator.clipboard && navigator.clipboard.writeText) {
navigator.clipboard.writeText(text).then(function () { alert('Скопировано'); }).catch(function () { fallbackCopy(text); });
} else fallbackCopy(text);
}
function fallbackCopy(text) {
var ta = document.createElement('textarea');
ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
document.body.appendChild(ta); ta.select();
try { document.execCommand('copy'); alert('Скопировано'); } catch (e) { alert('Не удалось скопировать'); }
document.body.removeChild(ta);
}
function shareText(text) {
if (!navigator.share) { copyText(text); return; }
navigator.share({ text: text }).catch(function (e) { if (e.name !== 'AbortError') copyText(text); });
}
function copyCheck() {
var car = getCurrentCar();
if (!car || !car.works.length) { alert('Нет работ для отправки'); return; }
shareText(buildCheckText(car));
}
function finishCar() {
var car = getCurrentCar();
if (!car || !car.works.length) { alert('Добавьте хотя бы одну работу'); return; }
if (!car.payment) { alert('Отметьте оплату: наличные, перевод или долг'); return; }
car.status = 'done';
car.finishedAt = Date.now();
var idx = state.cars.indexOf(car);
if (idx !== -1) state.cars.splice(idx, 1);
state.history.push(car);
currentCar = null;
if (state.cars.length) currentCar = state.cars.at(state.cars.length - 1);
else createCar();
saveState(); renderAll(); switchTab('card');
}
function onNewCar() {
createCar();
renderCard();
renderCarsInWork();
}
var bookDay = '';
var draft = emptyDraft();
function emptyDraft() { return { id: '', brand: '', model: '', genKey: '', years: '', engine: '', k: 1, works: new Array(), discount: 0 }; }
function bookingDays(b) { return Math.max(1, Math.min(30, Math.floor(Number(b.days)) || 1)); }
// номер дня записи для выбранной даты: 1, 2, ... или 0, если машина в этот день не стоит
function bookingDayNo(b, key) {
var n = Math.round((Date.parse(key) - Date.parse(b.date)) / 86400000) + 1;
return n >= 1 && n <= bookingDays(b) ? n : 0;
}
// запись закрыта, когда машину взяли в работу и заказ по ней уже завершён
function bookingClosed(b) {
var finished = plateKey(b.plate) !== '' && state.history.some(function (c) {
return c.status === 'done' && !c.imported && plateKey(c.plate) === plateKey(b.plate) && bookingDayNo(b, dayKey(new Date(c.finishedAt))) > 0;
});
var inWork = state.cars.some(function (c) {
return c.status !== 'done' && (c.bookingId === b.id || (plateKey(b.plate) !== '' && plateKey(c.plate) === plateKey(b.plate)));
});
if (finished && !inWork) return true;
if (!b.accepted) return false;
return !state.cars.some(function (c) {
return c.status !== 'done' && (c.bookingId === b.id || (plateKey(b.plate) !== '' && plateKey(c.plate) === plateKey(b.plate)));
});
}
function renderDraft() {
var brands = state.models.length ? brandsFromModels() : Object.keys(DEFAULT_BRANDS);
var models = state.models.length ? modelsByBrand(draft.brand) : Object.keys(DEFAULT_BRANDS[draft.brand] || {});
var gens = state.models.length ? gensByModel(draft.brand, draft.model) : new Array();
var same = function (x) { return { value: x, label: x }; };
fillSelect($('bookBrand'), '— марка —', brands.map(same));
fillSelect($('bookModel'), '— модель —', models.map(same));
fillSelect($('bookGen'), '— поколение —', gens.map(function (g) { return { value: genKey(g.brand_id, g.mod_id), label: genLabel(g) }; }));
$('bookBrand').value = draft.brand; $('bookModel').value = draft.model; $('bookGen').value = draft.genKey;
$('bookSubmit').textContent = draft.id ? 'Сохранить изменения' : 'Записать';
renderDraftResults();
renderDraftWorks();
}
function renderDraftResults() {
var box = $('bookResults'); box.innerHTML = '';
var q = norm($('bookSearch').value);
if (!q) return;
var found = getAllSearchWorks(draft).filter(function (w) {
var n = norm(w.name);
return n.indexOf(q) !== -1 && n.indexOf('переборка генератора') === -1 && n.indexOf('переборка стартера') === -1;
}).slice(0, 20);
if (!found.length) box.appendChild(elCreate('div', 'hint', 'Ничего не найдено'));
found.forEach(function (w) {
var btn = elCreate('button', 'work-item book-pick');
btn.type = 'button';
btn.appendChild(elCreate('span', 'name', w.name));
btn.appendChild(elCreate('span', 'price', '+ ' + fmt(w.price)));
btn.addEventListener('click', function () {
draft.works.push({ name: w.name, price: Number(w.price) || 0, qty: 1 });
$('bookSearch').value = '';
renderDraftResults(); renderDraftWorks();
});
box.appendChild(btn);
});
}
function renderDraftWorks() {
var box = $('bookWorks'); box.innerHTML = '';
draft.works.forEach(function (w, i) {
var row = elCreate('div', 'book-work');
row.appendChild(elCreate('div', 'name', (w.qty > 1 ? w.qty + ' × ' : '') + w.name));
var price = elCreate('input');
price.type = 'number'; price.inputMode = 'decimal'; price.value = w.price;
price.setAttribute('aria-label', 'Цена: ' + w.name);
price.addEventListener('input', function () { w.price = Number(price.value) || 0; $('bookTotal').textContent = fmt(carTotal(draft)); });
var del = elCreate('button', 'btn danger', '✕');
del.type = 'button';
del.setAttribute('aria-label', 'Убрать: ' + w.name);
del.addEventListener('click', function () { draft.works.splice(i, 1); renderDraftWorks(); });
row.appendChild(price); row.appendChild(del);
box.appendChild(row);
});
$('bookTotal').textContent = fmt(carTotal(draft));
}
function resetDraft() { draft = emptyDraft(); $('bookForm').reset(); renderDraft(); }
function editBooking(b) {
draft = Object.assign(emptyDraft(), clone(b));
$('bookForm').reset();
$('bookDays').value = bookingDays(b);
$('bookTime').value = b.time; $('bookPlate').value = b.plate; $('bookName').value = b.name;
$('bookPhone').value = b.phone; $('bookNote').value = b.note;
renderDraft();
$('bookForm').scrollIntoView();
}
function dayKey(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function renderBookings() {
if (!bookDay) bookDay = dayKey(new Date());
$('bookDate').value = bookDay;
renderDraft();
var strip = $('dayStrip'); strip.innerHTML = '';
var now = new Date();
for (var i = 0; i < 14; i++) {
(function (d) {
var key = dayKey(d);
var count = state.bookings.filter(function (b) { return bookingDayNo(b, key) && !bookingClosed(b); }).length;
var btn = elCreate('button', 'day' + (key === bookDay ? ' active' : ''));
btn.type = 'button';
btn.appendChild(elCreate('span', 'day-name', d.toLocaleDateString('ru-RU', { weekday: 'short' })));
btn.appendChild(elCreate('span', 'day-num', String(d.getDate())));
btn.appendChild(elCreate('span', 'day-count', count ? 'машин: ' + count : ''));
btn.addEventListener('click', function () { bookDay = key; if (draft.id) draft.date = key; renderBookings(); });
strip.appendChild(btn);
})(new Date(now.getFullYear(), now.getMonth(), now.getDate() + i));
}
var box = $('bookList'); box.innerHTML = '';
var list = state.bookings.filter(function (b) { return bookingDayNo(b, bookDay) && !bookingClosed(b); }).sort(function (a, b) { return a.time.localeCompare(b.time); });
if (!list.length) box.appendChild(elCreate('div', 'hint', 'На этот день записей нет'));
list.forEach(function (b) {
var card = elCreate('div', 'card');
card.appendChild(elCreate('div', 'card-title', b.time + ' · ' + (b.brand ? carTitle(b) : b.car || b.plate || 'машина')));
card.appendChild(elCreate('div', 'hint', [b.plate, b.name, b.phone].filter(Boolean).join(' · ')));
if (bookingDays(b) > 1) card.appendChild(elCreate('div', 'book-span', 'День ' + bookingDayNo(b, bookDay) + ' из ' + bookingDays(b) + ' · с ' + dateLabel(new Date(b.date + 'T12:00')) + ' по ' + dateLabel(Date.parse(b.date + 'T12:00') + (bookingDays(b) - 1) * 86400000)));
if (b.note) card.appendChild(elCreate('div', 'book-note', b.note));
(b.works || new Array()).forEach(function (w) {
var line = elCreate('div', 'book-line');
line.appendChild(elCreate('span', '', w.name));
line.appendChild(elCreate('b', '', fmt(w.price * w.qty)));
card.appendChild(line);
});
if (b.works && b.works.length) {
var sum = elCreate('div', 'total-row');
sum.appendChild(elCreate('span', '', 'Предварительно'));
sum.appendChild(elCreate('span', 'total-value', fmt(carTotal(b))));
card.appendChild(sum);
}
if (b.accepted) card.appendChild(elCreate('div', 'status-badge done', 'принята в работу'));
var row = elCreate('div', 'book-actions');
if (b.phone) { var call = elCreate('a', 'btn', 'Позвонить'); call.href = 'tel:' + b.phone.replace(/[^0-9+]/g, ''); row.appendChild(call); }
if (!b.accepted) { var ok = elCreate('button', 'btn primary', 'В работу'); ok.addEventListener('click', function () { acceptBooking(b); }); row.appendChild(ok); }
var edit = elCreate('button', 'btn', 'Изменить'); edit.addEventListener('click', function () { editBooking(b); }); row.appendChild(edit);
var del = elCreate('button', 'btn danger', 'Удалить');
del.addEventListener('click', function () {
if (!confirm('Удалить запись?')) return;
state.bookings = state.bookings.filter(function (x) { return x.id !== b.id; });
if (draft.id === b.id) resetDraft();
saveState(); renderBookings();
});
row.appendChild(del);
card.appendChild(row);
box.appendChild(card);
});
}
function addBooking(e) {
e.preventDefault();
var v = function (id) { return $(id).value.trim(); };
if (!draft.brand && !v('bookPlate') && !v('bookName')) { alert('Укажите марку, номер или клиента'); return; }
var old = state.bookings.filter(function (x) { return x.id === draft.id; }).at(0);
var item = Object.assign({}, old, clone(draft), { id: old ? old.id : uid(), date: old ? draft.date || old.date : bookDay, days: bookingDays({ days: v('bookDays') }), time: v('bookTime'), plate: v('bookPlate'), name: v('bookName'), phone: v('bookPhone'), note: v('bookNote') });
if (old) state.bookings[state.bookings.indexOf(old)] = item; else state.bookings.push(item);
if (item.carId) linkCardToBooking(item);
saveState(); resetDraft(); renderAll(); renderBookings();
}
function linkCardToBooking(item) {
var car = state.cars.filter(function (c) { return c.id === item.carId && c.status !== 'done'; }).at(0);
delete item.carId;
if (!car) return;
if (item.date <= dayKey(new Date())) { item.accepted = true; car.bookingId = item.id; return; }
if (!confirm('Убрать машину из «В работе» до этой даты? Она вернётся, когда нажмёте «В работу».\n\nОК: убрать. Отмена: оставить в работе (это повторный визит).')) return;
item.mileage = car.mileage || '';
state.cars.splice(state.cars.indexOf(car), 1);
currentCar = null;
if (state.cars.length) currentCar = state.cars.at(state.cars.length - 1);
else createCar();
}
function acceptBooking(b) {
var same = state.cars.filter(function (c) { return c.status !== 'done' && plateKey(b.plate) !== '' && plateKey(c.plate) === plateKey(b.plate); }).at(0);
if (same) {
b.accepted = true; same.bookingId = b.id;
if (!same.works.length) same.works = clone(b.works || new Array());
currentCar = same;
saveState(); renderAll(); switchTab('card');
return;
}
createCar();
var car = getCurrentCar();
car.plate = b.plate;
car.bookingId = b.id;
car.mileage = b.mileage || '';
car.client = b.name || '';
car.phone = b.phone || '';
['brand', 'model', 'genKey', 'years', 'engine'].forEach(function (f) { car[f] = b[f] || ''; });
car.k = b.k || 1;
car.works = clone(b.works || new Array());
b.accepted = true;
if (draft.id === b.id) resetDraft();
saveState(); renderAll(); switchTab('card');
}
var historyOpen = {};
function accordion(key, className) {
var d = elCreate('details', className);
d.open = !!historyOpen[key];
d.addEventListener('toggle', function () { historyOpen[key] = d.open; });
return d;
}
function plural(n, one, few, many) {
var a = n % 10, b = n % 100;
return n + ' ' + (a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many);
}
function visitTime(c) { return c.finishedAt || c.createdAt; }
function renderHistory() {
var all = state.cars.concat(state.history);
var keys = all.map(function (c) { return monthKey(visitTime(c)); })
.filter(function (k, i, arr) { return arr.indexOf(k) === i; }).sort().reverse();
var prevSel = el.monthSelect.value;
fillSelect(el.monthSelect, null, new Array({ value: 'all', label: 'Всё время' }).concat(keys.map(function (k) { return { value: k, label: monthLabel(k) }; })));
var sel = keys.indexOf(prevSel) !== -1 ? prevSel : 'all';
el.monthSelect.value = sel;
var filter = el.statusFilter.value;
var query = plateKey(el.historySearchInput ? el.historySearchInput.value : '');
var list = all.filter(function (c) {
if (!c.brand && !c.plate && !(c.works || new Array()).length) return false;
if (sel !== 'all' && monthKey(visitTime(c)) !== sel) return false;
if (filter !== 'all' && c.status !== filter) return false;
return !query || plateKey(c.plate).indexOf(query) !== -1;
}).sort(function (a, b) { return visitTime(b) - visitTime(a); });
var groups = new Map();
list.forEach(function (c) {
var k = plateKey(c.plate) || c.id;
if (!groups.has(k)) groups.set(k, new Array());
groups.get(k).push(c);
});
var totalAll = 0;
list.forEach(function (c) { totalAll += carTotal(c); });
el.monthSummary.textContent = plural(groups.size, 'машина', 'машины', 'машин') + ' · ' + fmt(totalAll);
el.historyList.innerHTML = '';
if (!list.length) { el.historyList.appendChild(elCreate('div', 'hint', 'Ничего не найдено')); return; }
groups.forEach(function (visits, k) {
var last = visits.at(0);
var car = accordion(k, 'car-acc');
var head = elCreate('summary');
var left = elCreate('span', 'acc-info');
left.appendChild(elCreate('b', '', last.plate || 'без номера'));
left.appendChild(elCreate('span', 'acc-sub', carTitle(last) + ' · ' + plural(visits.length, 'визит', 'визита', 'визитов')));
head.appendChild(left);
head.appendChild(elCreate('b', 'acc-sum', fmt(visits.reduce(function (t, c) { return t + carTotal(c); }, 0))));
car.appendChild(head);
visits.forEach(function (c) {
var visit = accordion(c.id, 'visit-acc');
var line = elCreate('summary');
var info = elCreate('span', 'acc-info');
info.appendChild(elCreate('b', '', dateLabel(visitTime(c))));
info.appendChild(elCreate('span', 'acc-sub', [c.status === 'done' ? 'завершён' : 'в работе', c.payment ? PAY_NAMES[c.payment] : ''].filter(Boolean).join(' · ')));
line.appendChild(info);
line.appendChild(elCreate('b', 'acc-sum', fmt(carTotal(c))));
visit.appendChild(line);
if (c.mileage) visit.appendChild(elCreate('div', 'acc-sub', 'Пробег: ' + c.mileage + ' км'));
(c.works || new Array()).forEach(function (w) {
var row = elCreate('div', 'book-line');
row.appendChild(elCreate('span', '', (w.qty > 1 ? w.qty + ' × ' : '') + w.name));
row.appendChild(elCreate('b', '', fmt(w.price * w.qty)));
visit.appendChild(row);
});
if (!(c.works || new Array()).length) visit.appendChild(elCreate('div', 'hint', 'Нет работ'));
if (c.discount) visit.appendChild(elCreate('div', 'acc-sub', 'Скидка: ' + c.discount + '%'));
var open = elCreate('button', 'btn', 'Чек, оплата, действия');
open.type = 'button';
open.addEventListener('click', function () { openHistoryModal(c.id); });
visit.appendChild(open);
car.appendChild(visit);
});
el.historyList.appendChild(car);
});
}
function findAnyCar(id) {
for (var i = 0; i < state.cars.length; i++) if (state.cars.at(i).id === id) return { car: state.cars.at(i), fromWork: true };
for (var j = 0; j < state.history.length; j++) if (state.history.at(j).id === id) return { car: state.history.at(j), fromWork: false };
return null;
}
function openHistoryModal(id) {
var found = findAnyCar(id); if (!found) return;
var car = found.car;
modalCarId = id;
el.modalTitle.textContent = carTitle(car);
el.modalBody.innerHTML = '';
el.modalBody.appendChild(elCreate('div', 'hint', (car.plate || 'без номера') + ' · ' + dateLabel(car.finishedAt || car.createdAt)));
var worksBox = elCreate('div', 'works-list');
if (car.works && car.works.length) {
car.works.forEach(function (w, i) {
var row = elCreate('div', 'work-item');
row.appendChild(elCreate('div', 'name', (i + 1) + '. ' + w.name));
row.appendChild(elCreate('div', 'price', w.qty + ' × ' + fmt(w.price) + ' = ' + fmt(w.price * w.qty)));
worksBox.appendChild(row);
});
} else {
worksBox.appendChild(elCreate('div', 'hint', 'Нет работ'));
}
el.modalBody.appendChild(worksBox);
if (car.discount) {
var discRow = elCreate('div', 'total-row');
discRow.appendChild(elCreate('span', '', 'Скидка'));
discRow.appendChild(elCreate('span', '', car.discount + '%'));
el.modalBody.appendChild(discRow);
}
var totRow = elCreate('div', 'total-row');
totRow.appendChild(elCreate('span', '', 'Итого'));
totRow.appendChild(elCreate('span', 'total-value', fmt(carTotal(car))));
el.modalBody.appendChild(totRow);
el.modalCopy.style.display = '';
el.modalDelete.style.display = '';
el.modalRestore.style.display = car.status === 'done' ? '' : 'none';
renderPay('modalPay', car);
el.modal.classList.remove('hidden');
}
function closeModal() {
el.modal.classList.add('hidden');
modalCarId = null;
}
function modalCopy() {
var found = findAnyCar(modalCarId); if (!found) return;
shareText(buildCheckText(found.car));
}
function modalRestore() {
var found = findAnyCar(modalCarId); if (!found) return;
var car = found.car;
if (!found.fromWork) {
state.history = state.history.filter(function (c) { return c.id !== modalCarId; });
car.status = 'work'; car.finishedAt = null;
state.cars.push(car); currentCar = car;
}
saveState(); closeModal(); renderAll(); switchTab('card');
}
function modalDelete() {
if (!confirm('Удалить машину?')) return;
state.cars = state.cars.filter(function (c) { return c.id !== modalCarId; });
state.history = state.history.filter(function (c) { return c.id !== modalCarId; });
if (currentCar && currentCar.id === modalCarId) currentCar = null;
saveState(); closeModal(); renderAll();
renderHistory(); renderIncome();
}
var PAY_NAMES = { cash: 'наличные', transfer: 'перевод', debt: 'долг' };
var incomePeriod = 'month';
var incomeDate = new Date();
function periodRange() {
var y = incomeDate.getFullYear(), m = incomeDate.getMonth(), d = incomeDate.getDate();
if (incomePeriod === 'day') return [new Date(y, m, d), new Date(y, m, d + 1)];
if (incomePeriod === 'week') { var mon = d - (incomeDate.getDay() + 6) % 7; return [new Date(y, m, mon), new Date(y, m, mon + 7)]; }
if (incomePeriod === 'year') return [new Date(y, 0, 1), new Date(y + 1, 0, 1)];
return [new Date(y, m, 1), new Date(y, m + 1, 1)];
}
function periodText(r) {
if (incomePeriod === 'day') return dateLabel(r[0]);
if (incomePeriod === 'week') return dateLabel(r[0]) + ' – ' + dateLabel(r[1] - 1);
if (incomePeriod === 'year') return String(r[0].getFullYear());
return monthLabel(monthKey(r[0]));
}
function shiftPeriod(step) {
var y = incomeDate.getFullYear(), m = incomeDate.getMonth(), d = incomeDate.getDate();
if (incomePeriod === 'day') incomeDate = new Date(y, m, d + step);
else if (incomePeriod === 'week') incomeDate = new Date(y, m, d + 7 * step);
else if (incomePeriod === 'year') incomeDate = new Date(y + step, m, 1);
else incomeDate = new Date(y, m + step, 1);
renderIncome();
}
function renderChart(all) {
var year = incomeDate.getFullYear(), sums = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
all.forEach(function (c) {
var t = new Date(c.finishedAt || c.createdAt);
if (t.getFullYear() === year) sums[t.getMonth()] += carTotal(c);
});
var max = Math.max.apply(null, sums) || 1;
var box = $('incomeChart'); box.innerHTML = '';
$('chartTitle').textContent = year + ' год по месяцам';
sums.forEach(function (v, i) {
var col = elCreate('button', 'chart-col' + (incomePeriod === 'month' && i === incomeDate.getMonth() ? ' active' : ''));
col.setAttribute('aria-label', monthLabel(year + '-' + (i + 1)) + ': ' + fmt(v));
col.appendChild(elCreate('span', 'chart-value', v ? (v < 1000 ? String(v) : (Math.round(v / 100) / 10).toLocaleString('ru-RU') + 'к') : ''));
var bar = elCreate('span', 'chart-bar'); bar.style.height = Math.round(v / max * 100) + 'px';
col.appendChild(bar);
col.appendChild(elCreate('span', 'chart-month', 'ЯФМАМИИАСОНД'.charAt(i)));
col.addEventListener('click', function () { incomePeriod = 'month'; incomeDate = new Date(year, i, 1); renderIncome(); });
box.appendChild(col);
});
}
function renderPay(id, car) {
document.querySelectorAll('#' + id + ' .seg-btn').forEach(function (b) { b.classList.toggle('active', !!car && car.payment === b.dataset.pay); });
}
// дописывает визиты в историю, ничего не заменяя; повторная загрузка не создаёт копий
function appendHistory(e) {
var input = e.target, file = input.files && input.files.item(0);
if (!file) return;
var reader = new FileReader();
reader.onload = function () {
try {
var parsed = JSON.parse(reader.result);
if (!parsed || !Array.isArray(parsed.history)) throw new Error('в файле нет истории');
var have = new Set(state.cars.concat(state.history).map(function (c) { return c.id; }));
var fresh = parsed.history.filter(function (c) { return c && c.id && c.plate && Array.isArray(c.works) && !have.has(c.id); });
state.history = state.history.concat(fresh);
saveState(); renderAll(); renderHistory();
alert('Добавлено визитов: ' + fresh.length);
} catch (err) { alert('Не получилось прочитать файл: ' + err.message); }
input.value = '';
};
reader.readAsText(file);
}
function renderDebts() {
var box = $('debtList'); box.innerHTML = '';
var list = state.cars.concat(state.history).filter(function (c) { return c.payment === 'debt'; })
.sort(function (a, b) { return (a.finishedAt || a.createdAt) - (b.finishedAt || b.createdAt); });
if (!list.length) { box.appendChild(elCreate('div', 'hint', 'Долгов нет')); return; }
var sum = 0;
list.forEach(function (c) {
sum += carTotal(c);
var row = elCreate('button', 'debt-row');
row.type = 'button';
var left = elCreate('span', 'debt-info');
left.appendChild(elCreate('b', '', carTitle(c)));
left.appendChild(elCreate('span', 'debt-sub', [c.plate || 'без номера', c.client, c.phone, 'с ' + dateLabel(c.finishedAt || c.createdAt)].filter(Boolean).join(' · ')));
row.appendChild(left);
row.appendChild(elCreate('b', 'debt-sum', fmt(carTotal(c))));
row.addEventListener('click', function () { openHistoryModal(c.id); });
box.appendChild(row);
});
var total = elCreate('div', 'total-row');
total.appendChild(elCreate('span', '', 'Всего должны'));
total.appendChild(elCreate('span', 'total-value', fmt(sum)));
box.appendChild(total);
}
function bookFromCard() {
var car = getCurrentCar(); if (!car) return;
resetDraft();
draft.carId = car.id;
['brand', 'model', 'genKey', 'years', 'engine'].forEach(function (f) { draft[f] = car[f] || ''; });
draft.k = car.k || 1;
draft.works = clone(car.works || new Array());
draft.discount = car.discount || 0;
bookDay = dayKey(new Date());
switchTab('book');
$('bookPlate').value = car.plate || '';
$('bookName').value = car.client || '';
$('bookPhone').value = car.phone || '';
$('bookForm').scrollIntoView();
}
function renderIncome() {
renderDebts();
var all = state.cars.concat(state.history);
var range = periodRange();
var list = all.filter(function (c) { if (c.imported && !carTotal(c)) return false; var t = c.finishedAt || c.createdAt; return t >= range[0] && t < range[1]; });
$('periodLabel').textContent = periodText(range);
document.querySelectorAll('#periodRow .seg-btn').forEach(function (b) { b.classList.toggle('active', b.dataset.period === incomePeriod); });
renderChart(all);
var paid = { cash: 0, transfer: 0, debt: 0 };
var total = 0, done = 0, cWork = 0, cDone = 0;
list.forEach(function (c) {
var t = carTotal(c); total += t;
if (c.status === 'done') { done += t; cDone++; if (c.payment) paid[c.payment] += t; } else cWork++;
});
$('incomeCash').textContent = fmt(paid.cash);
$('incomeTransfer').textContent = fmt(paid.transfer);
$('incomeDebt').textContent = fmt(paid.debt);
var sharePct = Number(state.settings.sharePercent) || 50;
el.incomeCarsTotal.textContent = String(list.length);
el.incomeCarsWork.textContent = String(cWork);
el.incomeCarsDone.textContent = String(cDone);
el.incomeTotal.textContent = fmt(total);
el.incomeDone.textContent = fmt(done - paid.debt);
el.incomeShareLabel.textContent = sharePct + '%';
el.incomeShare.textContent = fmt(Math.round(total * sharePct / 100));
el.incomeList.innerHTML = '';
if (!list.length) {
el.incomeList.appendChild(elCreate('div', 'hint', 'Нет машин за этот период'));
return;
}
list.slice().sort(function (a, b) {
return (b.finishedAt || b.createdAt) - (a.finishedAt || a.createdAt);
}).forEach(function (c) {
var ts = c.finishedAt || c.createdAt;
var card = elCreate('div', 'history-card');
var head = elCreate('div', 'hc-head');
var left = elCreate('div');
left.appendChild(elCreate('div', 'hc-title', carTitle(c)));
left.appendChild(elCreate('div', 'hc-sub', (c.plate || 'без номера') + ' · ' + dateLabel(ts) + (c.payment ? ' · ' + PAY_NAMES[c.payment] : '')));
head.appendChild(left);
head.appendChild(elCreate('div', 'hc-sum', fmt(carTotal(c))));
card.appendChild(head);
card.addEventListener('click', function () { openHistoryModal(c.id); });
el.incomeList.appendChild(card);
});
}
function renderSettings() {
el.regionPercentInput.value = state.settings.regionPercent;
el.sharePercentInput.value = state.settings.sharePercent;
updateThemeButtons();
}
function onRegionPercentChange() {
var v = Number(el.regionPercentInput.value);
state.settings.regionPercent = isNaN(v) ? 0 : v;
saveState(); renderWorksList(); renderSearchResults();
}
function onSharePercentChange() {
var v = Number(el.sharePercentInput.value);
state.settings.sharePercent = isNaN(v) ? 50 : v;
saveState(); renderIncome();
}
function applyTheme() {
var mode = state.settings.theme || 'auto';
var isDark = mode === 'dark' || (mode === 'auto' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
document.body.setAttribute('data-theme', mode === 'fire' ? 'fire' : isDark ? 'dark' : 'light');
var color = state.settings.color || 'fire';
document.body.setAttribute('data-color', color);
document.querySelectorAll('#colorRow .seg-btn').forEach(function (b) { b.classList.toggle('active', b.dataset.color === color); });
updateThemeButtons();
}
function setTheme(mode) {
state.settings.theme = mode; saveState(); applyTheme();
}
function updateThemeButtons() {
var mode = state.settings.theme || 'auto';
el.themeLight.classList.toggle('active', mode === 'light');
el.themeDark.classList.toggle('active', mode === 'dark');
el.themeAuto.classList.toggle('active', mode === 'auto');
$('themeFire').classList.toggle('active', mode === 'fire');
}
if (window.matchMedia) {
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () {
if ((state.settings.theme || 'auto') === 'auto') applyTheme();
});
}
function renderModelsCount() {
if (el.modelsCount) el.modelsCount.textContent = String(state.models.length);
}
function importModels(e) {
var file = e.target.files && e.target.files.item(0);
if (!file) return;
var reader = new FileReader();
reader.onload = function () {
try {
var parsed = JSON.parse(reader.result);
if (Array.isArray(parsed)) {
state.models = parsed.map(function (m) {
return {
brand_id: String(m.brand_id || ''),
brand_name: String(m.brand_name || ''),
mod_id: String(m.mod_id || ''),
model_name: String(m.model_name || ''),
years: String(m.years || '')
};
}).filter(function (m) { return m.brand_id && m.mod_id && m.model_name; });
saveState(); renderModelsCount(); renderCard();
alert('Импортировано моделей: ' + state.models.length);
} else if (parsed && typeof parsed === 'object' && parsed.modelPrices) {
state.modelPrices = parsed.modelPrices;
idbSet('modelPrices', state.modelPrices).then(function () {
renderCard();
alert('Импортированы цены по моделям: ' + Object.keys(state.modelPrices).length);
}).catch(function (err) {
alert('Ошибка сохранения в IndexedDB: ' + err.message);
});
} else {
throw new Error('Неизвестный формат файла');
}
} catch (err) { alert('Ошибка импорта: ' + err.message); }
el.importModelsFile.value = '';
};
reader.readAsText(file);
}
function clearModels() {
if (!confirm('Очистить справочник моделей и прайсы?')) return;
state.models = new Array();
state.modelPrices = {};
saveState();
idbDelete('modelPrices').catch(function () {});
renderModelsCount();
renderCard();
}
function exportData() {
var data = JSON.stringify(state, null, 2);
var blob = new Blob(new Array(data), { type: 'application/json' });
var url = URL.createObjectURL(blob);
var a = document.createElement('a');
a.href = url;
a.download = 'autoservice-backup-' + new Date().toISOString().slice(0, 10) + '.json';
document.body.appendChild(a);
a.click();
document.body.removeChild(a);
URL.revokeObjectURL(url);
}
function importData(e) {
var file = e.target.files && e.target.files.item(0);
if (!file) return;
var reader = new FileReader();
reader.onload = function () {
try {
var parsed = JSON.parse(reader.result);
if (!parsed || typeof parsed !== 'object') throw new Error('Неверный формат JSON');
if (parsed.prices) state.prices = migratePrices(parsed.prices);
if (Array.isArray(parsed.models)) state.models = parsed.models;
if (Array.isArray(parsed.cars)) state.cars = parsed.cars;
if (Array.isArray(parsed.history)) state.history = parsed.history;
if (Array.isArray(parsed.bookings)) state.bookings = parsed.bookings;
if (parsed.settings) state.settings = Object.assign(state.settings, parsed.settings);
saveState();
var afterMP = Promise.resolve();
if (parsed.modelPrices && typeof parsed.modelPrices === 'object') {
state.modelPrices = parsed.modelPrices;
afterMP = idbSet('modelPrices', state.modelPrices);
}
afterMP.then(function () {
currentCar = null;
initCurrentCar();
applyTheme();
renderModelsCount();
renderAll();
alert('Данные успешно импортированы');
});
} catch (err) {
alert('Ошибка импорта: ' + err.message);
}
el.importFile.value = '';
};
reader.readAsText(file);
}
function resetPrices() {
if (!confirm('Сбросить базовый прайс к стандартному? Пользовательские работы в нём будут удалены.')) return;
state.prices = clone(DEFAULT_PRICES);
saveState();
renderWorksList();
renderSearchResults();
alert('Прайс сброшен');
}
})();