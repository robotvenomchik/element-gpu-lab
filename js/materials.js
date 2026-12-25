export const MAT = Object.freeze({
  EMPTY: 0,
  SAND: 1,
  WATER: 2,
  LAVA: 3,
  STONE: 4,
  WOOD: 5,
  FIRE: 6,
  SMOKE: 7,
  STEAM: 8,
  METAL: 9,
  SPARK: 10,
  OIL: 11,
  ICE: 12,
  PLANT: 13,
  ACID: 14,
  GLASS: 15,
  SALT: 16,
  POWDER: 17,
  WALL: 18,
  HYDROGEN: 19,
  THERMITE: 20,
  MERCURY: 21,
  NEON: 22,
  SNOW: 23,
  // Extended built-ins intentionally live above custom IDs 24–31. This keeps
  // existing custom materials and ELM2 scene files backward compatible.
  COAL: 32,
  SULFUR: 33,
  SUGAR: 34,
  FLOUR: 35,
  ASH: 36,
  CLAY: 37,
  CEMENT: 38,
  FERTILIZER: 39,
  ETHANOL: 40,
  LIQ_NITROGEN: 41,
  HONEY: 42,
  GLUE: 43,
  LIQ_OXYGEN: 44,
  CAUSTIC: 45,
  GASOLINE: 46,
  SODA: 47,
  CONCRETE: 48,
  CERAMIC: 49,
  BRICK: 50,
  COPPER: 51,
  GOLD: 52,
  RUBBER: 53,
  PLASTIC: 54,
  AEROGEL: 55,
  METHANE: 56,
  OXYGEN: 57,
  NITROGEN: 58,
  HELIUM: 59,
  CHLORINE: 60,
  AMMONIA: 61,
  CO2: 62,
  OZONE: 63,
});

export const CUSTOM_BASE = 24;
export const CUSTOM_COUNT = 8;
export const STORAGE_KEY = 'element-gpu-materials-v1';
export const MIN_TEMP = -100;
export const MAX_TEMP = 1200;
export const AMBIENT_TEMP = 20;
export const AMBIENT_PRESSURE = 64;

export const KIND = Object.freeze({ SOLID: 0, POWDER: 1, LIQUID: 2, GAS: 3 });
export const KIND_LABELS = Object.freeze({
  solid: 'Тверде тіло',
  powder: 'Порошок',
  liquid: 'Рідина',
  gas: 'Газ',
});

const material = (id, key, name, symbol, color, kind, category, options = {}) => ({
  id,
  key,
  name,
  symbol,
  color,
  kind,
  category,
  temp: AMBIENT_TEMP,
  density: 1,
  flammability: 0,
  conductivity: 0,
  life: 0,
  hotkey: '',
  description: '',
  ...options,
});

export const MATERIALS = Object.freeze([
  material(MAT.SAND, 'sand', 'Пісок', 'Пі', '#d8ad62', 'powder', 'Порошки', {
    density: 6, temp: 24, hotkey: '1', description: 'Сипуча основа. Нагрівається, але не горить.',
  }),
  material(MAT.SALT, 'salt', 'Сіль', 'Сі', '#e9e4d8', 'powder', 'Порошки', {
    density: 4, hotkey: '2', description: 'Поступово розчиняється у воді.',
  }),
  material(MAT.POWDER, 'powder', 'Димний порох', 'Дп', '#57515d', 'powder', 'Порошки', {
    density: 5, flammability: 1, hotkey: '3', description: 'Детонує ланцюговою реакцією від вогню й іскор.',
  }),
  material(MAT.THERMITE, 'thermite', 'Терміт', 'Th', '#b87952', 'powder', 'Порошки', {
    density: 8, temp: 24, description: 'Важка суміш. Після запалювання виробляє надгарячу лаву.',
  }),
  material(MAT.SNOW, 'snow', 'Сніг', 'Sn', '#dcecf2', 'powder', 'Порошки', {
    density: 1.2, temp: -24, description: 'Холодний сипучий матеріал, який тане й охолоджує сусідів.',
  }),
  material(MAT.COAL, 'coal', 'Вугілля', 'Co', '#35343a', 'powder', 'Порошки', {
    density: 5.5, flammability: 0.75, description: 'Довго тліє й виділяє тепло, залишаючи золу.',
  }),
  material(MAT.SULFUR, 'sulfur', 'Сірка', 'S', '#e6c943', 'powder', 'Порошки', {
    density: 3.2, flammability: 0.85, description: 'Жовтий порошок, який легко займається.',
  }),
  material(MAT.SUGAR, 'sugar', 'Цукор', 'Su', '#f2e8db', 'powder', 'Порошки', {
    density: 3.5, flammability: 0.35, description: 'Розчиняється, карамелізується в мед і горить.',
  }),
  material(MAT.FLOUR, 'flour', 'Борошно', 'Fl', '#e8dfca', 'powder', 'Порошки', {
    density: 1.4, flammability: 0.9, description: 'Пилово-повітряна суміш спалахує з імпульсом тиску.',
  }),
  material(MAT.ASH, 'ash', 'Зола', 'As', '#85818a', 'powder', 'Порошки', {
    density: 1.1, description: 'Легкий інертний залишок після горіння.',
  }),
  material(MAT.CLAY, 'clay', 'Глина', 'Cl', '#ad765b', 'powder', 'Порошки', {
    density: 4.5, description: 'Після сильного нагрівання перетворюється на кераміку.',
  }),
  material(MAT.CEMENT, 'cement', 'Цемент', 'Ce', '#aaa9a2', 'powder', 'Порошки', {
    density: 4.8, description: 'Поступово твердне в бетон поруч із водою.',
  }),
  material(MAT.FERTILIZER, 'fertilizer', 'Добриво', 'Fe', '#a5c76b', 'powder', 'Порошки', {
    density: 2.6, flammability: 0.25, description: 'Витрачається рослинами й різко прискорює їхній ріст.',
  }),
  material(MAT.WATER, 'water', 'Вода', 'Н₂О', '#3189e8', 'liquid', 'Рідини', {
    density: 3, temp: 16, conductivity: 0.48, hotkey: '4', description: 'Кипить при 100 °C, замерзає нижче 0 °C, проводить заряд.',
  }),
  material(MAT.LAVA, 'lava', 'Лава', 'Lv', '#ff572c', 'liquid', 'Рідини', {
    density: 7, temp: 1120, hotkey: '5', description: 'Гаряча рідина. Застигає в камінь і перетворює воду на пару.',
  }),
  material(MAT.OIL, 'oil', 'Нафта', 'Oil', '#947040', 'liquid', 'Рідини', {
    density: 2, temp: 22, flammability: 0.92, hotkey: '6', description: 'Легка горюча рідина.',
  }),
  material(MAT.ACID, 'acid', 'Кислота', 'pH', '#b6ec45', 'liquid', 'Рідини', {
    density: 3.2, temp: 24, hotkey: '7', description: 'Розчиняє більшість матеріалів і витрачає концентрацію.',
  }),
  material(MAT.MERCURY, 'mercury', 'Ртуть', 'Hg', '#b9c5d2', 'liquid', 'Рідини', {
    density: 13, temp: 22, conductivity: 1, description: 'Важка рідина й провідник. Повільно тече та передає заряд.',
  }),
  material(MAT.ETHANOL, 'ethanol', 'Етанол', 'Et', '#b6d6e8', 'liquid', 'Рідини', {
    density: 1.8, flammability: 0.95, temp: 20, description: 'Легкозаймиста рідина з низькою температурою спалаху.',
  }),
  material(MAT.LIQ_NITROGEN, 'liquid-nitrogen', 'Рідкий азот', 'LN₂', '#8fc8ff', 'liquid', 'Рідини', {
    density: 2.4, temp: -100, description: 'Кріогенна рідина: миттєво охолоджує й переходить у азот.',
  }),
  material(MAT.HONEY, 'honey', 'Мед', 'Ho', '#d79a27', 'liquid', 'Рідини', {
    density: 4.2, flammability: 0.3, temp: 24, description: 'Дуже в’язка рідина; повільно розчиняється й горить.',
  }),
  material(MAT.GLUE, 'glue', 'Клей', 'Gl', '#ddd1a3', 'liquid', 'Рідини', {
    density: 3.8, life: 210, temp: 22, description: 'В’язкий і поступово затвердіває на повітрі.',
  }),
  material(MAT.LIQ_OXYGEN, 'liquid-oxygen', 'Рідкий кисень', 'LO₂', '#79c9e8', 'liquid', 'Рідини', {
    density: 2.8, temp: -100, description: 'Кріогенний окислювач. Випаровується й підсилює полум’я.',
  }),
  material(MAT.CAUSTIC, 'caustic', 'Луг', 'OH', '#ee8fd1', 'liquid', 'Рідини', {
    density: 3.4, temp: 24, description: 'Розчиняє органіку й нейтралізується кислотою з виділенням тепла.',
  }),
  material(MAT.GASOLINE, 'gasoline', 'Бензин', 'Gs', '#e2c879', 'liquid', 'Рідини', {
    density: 1.6, flammability: 1, temp: 22, description: 'Дуже легкий і вибухонебезпечний паливний розчин.',
  }),
  material(MAT.SODA, 'soda', 'Содовий розчин', 'Na', '#80d8c8', 'liquid', 'Рідини', {
    density: 3.1, temp: 20, description: 'Лужний розчин для нейтралізації кислоти.',
  }),
  material(MAT.FIRE, 'fire', 'Вогонь', 'Fr', '#ffb42e', 'energy', 'Гази й енергія', {
    temp: 780, life: 120, hotkey: '8', description: 'Поширює тепло, підпалює й залишає дим.',
  }),
  material(MAT.SMOKE, 'smoke', 'Дим', 'Sm', '#69717d', 'gas', 'Гази й енергія', {
    density: 0.2, temp: 130, life: 220, hotkey: '9', description: 'Підіймається, дифундує та поступово зникає.',
  }),
  material(MAT.STEAM, 'steam', 'Пара', 'St', '#b6e1e8', 'gas', 'Гази й енергія', {
    density: 0.15, temp: 145, life: 250, description: 'Гаряча пара конденсується після охолодження.',
  }),
  material(MAT.HYDROGEN, 'hydrogen', 'Водень', 'H₂', '#a78bfa', 'gas', 'Гази й енергія', {
    density: 0.05, temp: 18, flammability: 1, description: 'Легкий газ. Вибухає від вогню, а заряджена вода виділяє його.',
  }),
  material(MAT.NEON, 'neon', 'Неон', 'Ne', '#ff6298', 'gas', 'Гази й енергія', {
    density: 0.12, temp: 20, conductivity: 0.8, description: 'Проводить імпульс і яскраво світиться під зарядом.',
  }),
  material(MAT.METHANE, 'methane', 'Метан', 'CH₄', '#c4a1e8', 'gas', 'Гази й енергія', {
    density: 0.08, flammability: 1, temp: 18, description: 'Паливний газ; згорає з утворенням CO₂ й імпульсом.',
  }),
  material(MAT.OXYGEN, 'oxygen', 'Кисень', 'O₂', '#77c7ed', 'gas', 'Гази й енергія', {
    density: 0.18, temp: 20, description: 'Підсилює горіння; іскра частково перетворює його на озон.',
  }),
  material(MAT.NITROGEN, 'nitrogen', 'Азот', 'N₂', '#879dcc', 'gas', 'Гази й енергія', {
    density: 0.17, temp: 18, description: 'Інертний газ і продукт випаровування рідкого азоту.',
  }),
  material(MAT.HELIUM, 'helium', 'Гелій', 'He', '#f2b6e7', 'gas', 'Гази й енергія', {
    density: 0.03, temp: 20, description: 'Дуже легкий інертний газ, який швидко підіймається.',
  }),
  material(MAT.CHLORINE, 'chlorine', 'Хлор', 'Cl₂', '#a7c943', 'gas', 'Гази й енергія', {
    density: 3.5, temp: 22, description: 'Важкий агресивний газ: опускається й руйнує органіку й метали.',
  }),
  material(MAT.AMMONIA, 'ammonia', 'Аміак', 'NH₃', '#c5e2a3', 'gas', 'Гази й енергія', {
    density: 0.1, temp: 20, description: 'Легкий лужний газ, який нейтралізує кислоту.',
  }),
  material(MAT.CO2, 'co2', 'Вуглекислий газ', 'CO₂', '#81909b', 'gas', 'Гази й енергія', {
    density: 4, temp: 20, description: 'Важкий негорючий газ, який витісняє полум’я.',
  }),
  material(MAT.OZONE, 'ozone', 'Озон', 'O₃', '#5db8ff', 'gas', 'Гази й енергія', {
    density: 0.25, temp: 24, description: 'Нестабільний окислювач, який розпадається на кисень.',
  }),
  material(MAT.SPARK, 'spark', 'Іскра', '⚡', '#f6ee69', 'energy', 'Гази й енергія', {
    temp: 420, life: 20, hotkey: '0', description: 'Заряджає метал, ртуть, неон і воду. Правою кнопкою можна стерти заряд.',
  }),
  material(MAT.STONE, 'stone', 'Камінь', 'St', '#687180', 'solid', 'Тверді тіла', {
    density: 8, temp: 18, description: 'Міцна перепона. Плавиться за дуже високої температури.',
  }),
  material(MAT.WOOD, 'wood', 'Дерево', 'Wd', '#99633f', 'solid', 'Тверді тіла', {
    density: 4, flammability: 0.72, description: 'Твердий паливний матеріал із повільним теплообміном.',
  }),
  material(MAT.METAL, 'metal', 'Метал', 'Mt', '#aab5c4', 'solid', 'Тверді тіла', {
    density: 9, conductivity: 1, description: 'Проводник для іскор; добре передає тепло.',
  }),
  material(MAT.ICE, 'ice', 'Лід', 'Ic', '#a1dce9', 'solid', 'Тверді тіла', {
    density: 3, temp: -35, description: 'Охолоджує сусідів і тане вище 0 °C.',
  }),
  material(MAT.PLANT, 'plant', 'Рослина', 'Pl', '#55b968', 'solid', 'Тверді тіла', {
    density: 2, flammability: 0.82, description: 'Горить, а поруч із водою повільно росте.',
  }),
  material(MAT.GLASS, 'glass', 'Скло', 'Gl', '#77b7c5', 'solid', 'Тверді тіла', {
    density: 6, description: 'Теплостійка перепона; плавиться біля 900 °C.',
  }),
  material(MAT.CONCRETE, 'concrete', 'Бетон', 'Cn', '#858a8d', 'solid', 'Тверді тіла', {
    density: 8.5, description: 'Міцна структура, яка утворюється з цементу й води.',
  }),
  material(MAT.CERAMIC, 'ceramic', 'Кераміка', 'Cr', '#c98d70', 'solid', 'Тверді тіла', {
    density: 6.5, description: 'Вогнетривкий матеріал із обпаленої глини.',
  }),
  material(MAT.BRICK, 'brick', 'Цегла', 'Br', '#a95443', 'solid', 'Тверді тіла', {
    density: 6, description: 'Міцна будівельна перепона з повільним теплообміном.',
  }),
  material(MAT.COPPER, 'copper', 'Мідь', 'Cu', '#d98552', 'solid', 'Тверді тіла', {
    density: 9, conductivity: 0.95, description: 'Тепло- й електропровідний метал.',
  }),
  material(MAT.GOLD, 'gold', 'Золото', 'Au', '#e8c54c', 'solid', 'Тверді тіла', {
    density: 10, conductivity: 0.8, description: 'Інертний провідник, стійкий до кислоти.',
  }),
  material(MAT.RUBBER, 'rubber', 'Гума', 'Rb', '#45434d', 'solid', 'Тверді тіла', {
    density: 3.2, flammability: 0.6, description: 'Ізолятор; плавиться й горить із густим димом.',
  }),
  material(MAT.PLASTIC, 'plastic', 'Пластик', 'Pc', '#65a9d4', 'solid', 'Тверді тіла', {
    density: 2.8, flammability: 0.7, description: 'Плавиться в маслянисту рідину й виділяє дим.',
  }),
  material(MAT.AEROGEL, 'aerogel', 'Аерогель', 'Ae', '#b3e5e8', 'solid', 'Тверді тіла', {
    density: 0.1, description: 'Майже не проводить тепло, але кришиться від імпульсу.',
  }),
  material(MAT.WALL, 'wall', 'Бар’єр', 'Wl', '#343d4c', 'solid', 'Тверді тіла', {
    density: 10, description: 'Інертний неруйнівний бар’єр для побудови посудин.',
  }),
]);

export const MATERIAL_BY_ID = new Map(MATERIALS.map((entry) => [entry.id, entry]));

const customDefaults = [
  { name: 'Плазма', symbol: 'Px', color: '#ed72ff', kind: 'gas', temp: 980, density: 0.1, flammability: 0, conductivity: 0.9, life: 0 },
  { name: 'Гель', symbol: 'Ge', color: '#58dec0', kind: 'liquid', temp: 12, density: 4.2, flammability: 0, conductivity: 0.08, life: 0 },
];

export function createCustom(slot = 0) {
  const preset = customDefaults[slot];
  return sanitizeCustom({
    id: CUSTOM_BASE + slot,
    enabled: Boolean(preset),
    name: preset ? preset.name : `Матеріал ${slot + 1}`,
    symbol: preset ? preset.symbol : `C${slot + 1}`,
    color: preset ? preset.color : '#70d6ff',
    kind: preset ? preset.kind : 'powder',
    temp: preset ? preset.temp : AMBIENT_TEMP,
    density: preset ? preset.density : 4,
    flammability: preset ? preset.flammability : 0,
    conductivity: preset ? preset.conductivity : 0,
    life: preset ? preset.life : 0,
  }, slot);
}

const finite = (value, fallback, min, max) => {
  const number = Number(value);
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
};
const cleanText = (value, fallback, length) => String(value || fallback).trim().slice(0, length) || fallback;
const cleanHex = (value) => /^#[0-9a-f]{6}$/i.test(String(value)) ? String(value).toLowerCase() : '#70d6ff';

export function sanitizeCustom(value, slot = 0) {
  const source = value && typeof value === 'object' ? value : {};
  const kind = Object.hasOwn(KIND_LABELS, source.kind) ? source.kind : 'powder';
  return {
    id: CUSTOM_BASE + Math.max(0, Math.min(CUSTOM_COUNT - 1, Number(slot) || 0)),
    enabled: source.enabled !== false,
    custom: true,
    category: 'Мої матеріали',
    name: cleanText(source.name, `Матеріал ${slot + 1}`, 22),
    symbol: cleanText(source.symbol, `C${slot + 1}`, 3),
    color: cleanHex(source.color),
    kind,
    temp: Math.round(finite(source.temp, AMBIENT_TEMP, MIN_TEMP, MAX_TEMP)),
    density: finite(source.density, 4, 0.05, 10),
    flammability: finite(source.flammability, 0, 0, 1),
    conductivity: finite(source.conductivity, 0, 0, 1),
    life: Math.round(finite(source.life, kind === 'gas' ? 180 : 0, 0, 255)),
    description: 'Авторський матеріал із налаштовуваною фізикою.',
  };
}

export function loadCustoms(storage = globalThis.localStorage) {
  let saved = [];
  try {
    const parsed = JSON.parse(storage?.getItem(STORAGE_KEY) || '[]');
    if (Array.isArray(parsed)) saved = parsed;
  } catch {
    // Corrupt or unavailable storage must never prevent the lab from starting.
  }
  return Array.from({ length: CUSTOM_COUNT }, (_, slot) => {
    const candidate = saved.find((entry) => Number(entry?.id) === CUSTOM_BASE + slot);
    return candidate ? sanitizeCustom(candidate, slot) : createCustom(slot);
  });
}

export function saveCustoms(customs, storage = globalThis.localStorage) {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(customs));
    return true;
  } catch {
    return false;
  }
}

export function allMaterials(customs = []) {
  return [...MATERIALS, ...customs.filter((entry) => entry.enabled)];
}

export function materialById(id, customs = []) {
  if (id >= CUSTOM_BASE && id < CUSTOM_BASE + CUSTOM_COUNT) {
    const custom = customs[id - CUSTOM_BASE];
    return custom?.enabled ? custom : null;
  }
  return id === MAT.EMPTY ? {
    id: 0, name: 'Пустота', symbol: '∅', color: '#111822', kind: 'empty', temp: AMBIENT_TEMP,
    description: 'Порожня клітинка з фоновим тиском.',
  } : MATERIAL_BY_ID.get(id) || null;
}

export function temperatureToByte(celsius) {
  return Math.round((Math.min(MAX_TEMP, Math.max(MIN_TEMP, celsius)) - MIN_TEMP) / (MAX_TEMP - MIN_TEMP) * 255);
}

export function byteToTemperature(byte) {
  return byte / 255 * (MAX_TEMP - MIN_TEMP) + MIN_TEMP;
}

export function pressureToHpa(byte) {
  return Math.round(byte / AMBIENT_PRESSURE * 1013);
}

export function hexToRgb(hex) {
  const clean = cleanHex(hex).slice(1);
  return [0, 2, 4].map((offset) => parseInt(clean.slice(offset, offset + 2), 16));
}

export function auxForMaterial(entry) {
  if (!entry) return 0;
  if (entry.id === MAT.ACID) return 245;
  if (entry.id === MAT.SPARK) return 255;
  return Math.round(entry.life || 0);
}
