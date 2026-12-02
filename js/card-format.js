// 圖片角色卡的資料格式：pkr-card/1（一張卡）與 pkr-character/2（訓練家、寶可夢）。
// 格式說明見 docs/card-format.md。這個檔案不碰畫面，規則站與 tracker 共用。
(function (root) {
  'use strict';
  const C = {};
  C.CARD = 'pkr-card/1';
  C.CHAR = 'pkr-character/2';

  C.ATTR_POKE = ['str', 'dex', 'vit', 'spe', 'ins'];
  C.ATTR_TRAINER = ['str', 'dex', 'vit', 'ins'];
  C.SOC = ['tough', 'cool', 'beauty', 'clever', 'cute'];
  C.SK_POKE = ['brawl', 'channel', 'clash', 'evasion', 'alert', 'athletic', 'nature', 'stealth', 'allure', 'etiquette', 'intimidate', 'perform'];
  C.SK_TRAINER = ['brawl', 'throw', 'evasion', 'weapons', 'alert', 'athletic', 'nature', 'stealth', 'empathy', 'etiquette', 'intimidate', 'perform', 'crafts', 'lore', 'medicine', 'science'];
  C.ZH = {
    str: '力量', dex: '靈巧', vit: '體魄', spe: '特殊', ins: '洞察',
    tough: '強壯', cool: '帥氣', beauty: '美麗', clever: '聰明', cute: '可愛',
    brawl: '鬥毆', channel: '導引', clash: '對抗', evasion: '閃避', throw: '投擲', weapons: '武器',
    alert: '警覺', athletic: '運動', nature: '自然', stealth: '隱匿',
    allure: '魅惑', empathy: '共感', etiquette: '禮儀', intimidate: '威嚇', perform: '表演',
    crafts: '工藝', lore: '傳聞', medicine: '醫藥', science: '科學',
  };
  C.AGE_GROUPS = ['kid', 'teen', 'adult', 'senior'];
  C.AGE_ZH = { kid: '兒童', teen: '青少年', adult: '成年人', senior: '年長者' };
  C.BAGS = ['main', 'potions', 'pocket'];
  C.BAG_ZH = { main: '主袋', potions: '藥水袋', pocket: '置物口袋' };
  C.LOG_KEYS = ['title', 'restDays', 'money', 'pokemon', 'items', 'gm', 'restUsed', 'restNote', 'moneyUsed', 'moneyNote'];
  C.LOG_ZH = { title: '劇本名稱', restDays: '獲得修整日', money: '獲得金錢', pokemon: '獲得寶可夢', items: '獲得道具', gm: 'GM',
    restUsed: '修整日消耗', restNote: '備註', moneyUsed: '金錢消耗', moneyNote: '備註' };

  C.uid = (p) => (p || 'x') + Math.random().toString(36).slice(2, 10).padEnd(8, '0');
  const zeros = (keys, v) => Object.fromEntries(keys.map((k) => [k, v]));
  const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
  const arr = (x) => (Array.isArray(x) ? x : []);
  const num = (x, d) => { const n = Number(x); return Number.isFinite(n) ? n : d; };
  const str = (x) => (x == null ? '' : String(x));

  C.blankTrainer = () => ({
    schema: C.CHAR, kind: 'trainer', id: C.uid('t'),
    name: '', player: '', age: '', ageGroup: 'teen', rank: 1, money: 2000, concept: '', nature: '', background: '',
    attr: zeros(C.ATTR_TRAINER, 1), social: zeros(C.SOC, 1), skills: zeros(C.SK_TRAINER, 0),
    bag: { main: [], potions: [], pocket: [] }, badges: [], avatar: '', custom: [], note: '',
  });

  C.blankPokemon = (place) => ({
    schema: C.CHAR, kind: 'pokemon', id: C.uid('p'), place: place || 'party',
    name: '', species: '', num: null, rank: 1,
    attr: zeros(C.ATTR_POKE, 1), social: zeros(C.SOC, 1), skills: zeros(C.SK_POKE, 0),
    ability: '', item: '', nature: '', happiness: 2, loyalty: 2, tp: 0, bond: '', accessories: '',
    moves: [], custom: [], note: '', override: { maxHp: null, types: null },
  });

  C.blankCard = () => ({
    schema: C.CARD, id: C.uid('k'), updated: null,
    trainer: C.blankTrainer(), pokemon: [], log: [], achievements: [], art: { crop: null },
  });

  // 補齊缺的欄位、型別；不認得的欄位原樣保留
  const fillStats = (src, keys, d) => { const o = obj(src); const r = Object.assign({}, o); keys.forEach((k) => { r[k] = num(o[k], d); }); return r; };
  const fillList = (x) => arr(x).filter((i) => i && (i.name || i.value || i.qty)).map((i) => Object.assign({}, i, { name: str(i.name) }));

  C.normTrainer = (t) => {
    const d = C.blankTrainer();
    t = Object.assign({}, d, obj(t));
    t.schema = C.CHAR; t.kind = 'trainer';
    if (!t.id) t.id = d.id;
    for (const k of ['name', 'player', 'age', 'concept', 'nature', 'background', 'avatar', 'note']) t[k] = str(t[k]);
    if (!C.AGE_GROUPS.includes(t.ageGroup)) t.ageGroup = 'teen';
    t.rank = num(t.rank, 1); t.money = num(t.money, 0);
    t.attr = fillStats(t.attr, C.ATTR_TRAINER, 1);
    t.social = fillStats(t.social, C.SOC, 1);
    t.skills = fillStats(t.skills, C.SK_TRAINER, 0);
    const b = Array.isArray(t.bag) ? { main: t.bag } : obj(t.bag); // tracker v1 的 bag 是陣列
    t.bag = Object.assign({}, b); C.BAGS.forEach((k) => { t.bag[k] = fillList(b[k]); });
    t.badges = arr(t.badges).map(str).filter(Boolean);
    t.custom = arr(t.custom).filter((c) => c && (c.name || c.value)).map((c) => ({ name: str(c.name), value: str(c.value) }));
    return t;
  };

  C.normPokemon = (p) => {
    const d = C.blankPokemon();
    p = Object.assign({}, d, obj(p));
    p.schema = C.CHAR; p.kind = 'pokemon';
    if (!p.id) p.id = d.id;
    if (p.place !== 'box') p.place = 'party';
    for (const k of ['name', 'species', 'ability', 'item', 'nature', 'bond', 'accessories', 'note']) p[k] = str(p[k]);
    p.num = p.num == null || p.num === '' ? null : num(p.num, null);
    p.rank = num(p.rank, 1);
    for (const k of ['happiness', 'loyalty', 'tp']) p[k] = num(p[k], d[k]);
    p.attr = fillStats(p.attr, C.ATTR_POKE, 1);
    p.social = fillStats(p.social, C.SOC, 1);
    const sk = Object.assign({}, obj(p.skills)); if (sk.charm != null && sk.allure == null) sk.allure = sk.charm; // 舊文件寫 charm
    p.skills = fillStats(sk, C.SK_POKE, 0);
    p.moves = arr(p.moves).map(str).filter(Boolean);
    p.custom = arr(p.custom).filter((c) => c && (c.name || c.value)).map((c) => ({ name: str(c.name), value: str(c.value) }));
    p.override = Object.assign({ maxHp: null, types: null }, obj(p.override));
    return p;
  };

  C.normCard = (k) => {
    const d = C.blankCard();
    k = Object.assign({}, d, obj(k));
    k.schema = C.CARD;
    if (!k.id) k.id = d.id;
    k.trainer = C.normTrainer(k.trainer);
    const ps = arr(k.pokemon).map(C.normPokemon);
    k.pokemon = ps.filter((p) => p.place === 'party').concat(ps.filter((p) => p.place === 'box'));
    k.log = arr(k.log).map((r) => { const o = Object.assign({}, obj(r)); C.LOG_KEYS.forEach((x) => { o[x] = str(o[x]); }); return o; })
      .filter((r) => C.LOG_KEYS.some((x) => r[x]));
    k.achievements = arr(k.achievements).filter((a) => a && a.text).map((a) => Object.assign({}, a, { rank: num(a.rank, 1), text: str(a.text), done: !!a.done }));
    k.art = Object.assign({ crop: null }, obj(k.art));
    return k;
  };

  C.party = (k) => k.pokemon.filter((p) => p.place === 'party');
  C.box = (k) => k.pokemon.filter((p) => p.place === 'box');

  if (typeof module !== 'undefined' && module.exports) module.exports = C;
  root.PKCARD = C;
})(typeof window !== 'undefined' ? window : globalThis);
