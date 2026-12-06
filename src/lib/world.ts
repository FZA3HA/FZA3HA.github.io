import type { LocaleText } from './i18n';

/**
 * The world layer.
 *
 * FZA3HA is treated as a place, not a page: every portfolio section is a
 * district on the grid, and the residents below run parts of it. Adding a new
 * place later is one entry here plus its section.
 */

export type District = {
  id: string;
  num: string;
  code: string;
  name: LocaleText;
  role: LocaleText;
  summary: LocaleText;
  x: number;
  y: number;
  ring: 'outer' | 'inner';
};

export type Citizen = {
  id: string;
  code: string;
  glyph: string;
  name: LocaleText;
  unit: LocaleText;
  duty: LocaleText;
  district: string;
  status: LocaleText;
  tone: 'on' | 'active' | 'quiet';
};

export const districts: District[] = [
  {
    id: 'about',
    num: '1',
    code: 'SEC 1',
    name: { ar: 'مركز القيادة', en: 'Command deck' },
    role: { ar: 'نبذة', en: 'About' },
    summary: { ar: 'المكتب اللي كل حاجة بتبدأ منه.', en: 'The office where everything starts.' },
    x: 50,
    y: 14,
    ring: 'outer',
  },
  {
    id: 'programs',
    num: '2',
    code: 'SEC 2',
    name: { ar: 'مصنع البرمجيات', en: 'Software foundry' },
    role: { ar: 'برامجي', en: 'Programs' },
    summary: { ar: 'مكان بناء الأدوات والسكربتات اللي بتشتغل لوحدها.', en: 'Where the tools and scripts get built.' },
    x: 81.2,
    y: 32,
    ring: 'outer',
  },
  {
    id: 'sites',
    num: '3',
    code: 'SEC 3',
    name: { ar: 'الأرشيف المدني', en: 'Civic archive' },
    role: { ar: 'مواقعي', en: 'Websites' },
    summary: { ar: 'كل موقع اتفتح للعالم بيسكن هنا.', en: 'Every site that went live lives here.' },
    x: 81.2,
    y: 68,
    ring: 'outer',
  },
  {
    id: 'links',
    num: '4',
    code: 'SEC 4',
    name: { ar: 'شبكة الاتصال', en: 'Comms grid' },
    role: { ar: 'لينكاتي', en: 'Links' },
    summary: { ar: 'ممرات سريعة بين العالم والبرّا.', en: 'Fast lanes between the world and the outside.' },
    x: 50,
    y: 86,
    ring: 'outer',
  },
  {
    id: 'skills',
    num: '5',
    code: 'SEC 5',
    name: { ar: 'الأكاديمية', en: 'Academy' },
    role: { ar: 'مهاراتي', en: 'Skills' },
    summary: { ar: 'الطاقة اللي بتشغّل كل وحدة في العالم.', en: 'The energy that runs every unit in the world.' },
    x: 18.8,
    y: 68,
    ring: 'outer',
  },
  {
    id: 'contact',
    num: '6',
    code: 'SEC 6',
    name: { ar: 'السفارة', en: 'Embassy' },
    role: { ar: 'تواصل', en: 'Contact' },
    summary: { ar: 'البوابة الرسمية للرسايل الجاية من برّا.', en: 'The official gate for messages from outside.' },
    x: 18.8,
    y: 32,
    ring: 'outer',
  },
  {
    id: 'citizens',
    num: '0',
    code: 'IN-00',
    name: { ar: 'الحلقة السكانية', en: 'Residential ring' },
    role: { ar: 'السكان', en: 'Residents' },
    summary: { ar: 'كائنات رقمية بتدير أجزاء من العالم.', en: 'Digital beings that run parts of the world.' },
    x: 50,
    y: 50,
    ring: 'inner',
  },
];

export const outerDistricts = districts.filter((district) => district.ring === 'outer');
export const innerDistrict = districts.find((district) => district.ring === 'inner') as District;

export function districtFor(id: string): District {
  return districts.find((district) => district.id === id) ?? districts[0];
}

export const citizens: Citizen[] = [
  {
    id: 'najm',
    code: 'NAJM-01',
    glyph: 'NJ',
    name: { ar: 'نجم', en: 'Najm' },
    unit: { ar: 'وحدة التوجيه', en: 'Navigation unit' },
    duty: {
      ar: 'بيرتّب مسار الزائر جوه العالم من أول خطوة.',
      en: 'Sets the visitor path through the world from the first step.',
    },
    district: 'about',
    status: { ar: 'على المناوبة', en: 'On duty' },
    tone: 'on',
  },
  {
    id: 'qalam',
    code: 'QALAM-02',
    glyph: 'QL',
    name: { ar: 'قلم', en: 'Qalam' },
    unit: { ar: 'وحدة التحرير', en: 'Editorial unit' },
    duty: {
      ar: 'بيصيغ النصوص ويشطب كل كلمة مش محتاجة.',
      en: 'Writes the copy and cuts every word that is not needed.',
    },
    district: 'programs',
    status: { ar: 'نشط', en: 'Active' },
    tone: 'active',
  },
  {
    id: 'miftah',
    code: 'MIFTAH-03',
    glyph: 'MF',
    name: { ar: 'مفتاح', en: 'Miftah' },
    unit: { ar: 'وحدة الوصول', en: 'Access unit' },
    duty: {
      ar: 'بيتأكد إن كل حاجة تتفتح بالكيبورد وقارئ الشاشة.',
      en: 'Makes sure everything opens with a keyboard and a screen reader.',
    },
    district: 'about',
    status: { ar: 'على المناوبة', en: 'On duty' },
    tone: 'on',
  },
  {
    id: 'rasd',
    code: 'RASD-04',
    glyph: 'RS',
    name: { ar: 'رصد', en: 'Rasd' },
    unit: { ar: 'وحدة المراقبة', en: 'Telemetry unit' },
    duty: {
      ar: 'بيقيس السرعة والأداء قبل ما حد يشتكي.',
      en: 'Measures speed and performance before anyone complains.',
    },
    district: 'skills',
    status: { ar: 'نشط', en: 'Active' },
    tone: 'active',
  },
  {
    id: 'wasl',
    code: 'WASL-05',
    glyph: 'WS',
    name: { ar: 'وصل', en: 'Wasl' },
    unit: { ar: 'وحدة الاتصال', en: 'Relay unit' },
    duty: {
      ar: 'بيوصّل رسايل الزوار للسفارة في ثواني.',
      en: 'Routes visitor messages to the embassy in seconds.',
    },
    district: 'contact',
    status: { ar: 'على المناوبة', en: 'On duty' },
    tone: 'on',
  },
  {
    id: 'khazna',
    code: 'KHAZNA-06',
    glyph: 'KH',
    name: { ar: 'خزنة', en: 'Khazna' },
    unit: { ar: 'وحدة الأرشيف', en: 'Archive unit' },
    duty: {
      ar: 'بيحفظ بيانات العالم مشفّرة، ومفيش نسخة مكشوفة.',
      en: 'Keeps the world data encrypted, with no exposed copy.',
    },
    district: 'sites',
    status: { ar: 'صامت', en: 'Quiet' },
    tone: 'quiet',
  },
  {
    id: 'burj',
    code: 'BURJ-07',
    glyph: 'BR',
    name: { ar: 'برج', en: 'Burj' },
    unit: { ar: 'وحدة البناء', en: 'Build unit' },
    duty: {
      ar: 'بيبني العالم وينشره من غير ما يلمس أي حاجة قديمة.',
      en: 'Builds and ships the world without touching anything old.',
    },
    district: 'programs',
    status: { ar: 'نشط', en: 'Active' },
    tone: 'active',
  },
  {
    id: 'nur',
    code: 'NUR-08',
    glyph: 'NR',
    name: { ar: 'نور', en: 'Nur' },
    unit: { ar: 'وحدة الإضاءة', en: 'Light unit' },
    duty: {
      ar: 'بتظبط المعدن والزجاج والضوء في كل واجهة.',
      en: 'Tunes the chrome, glass and light on every surface.',
    },
    district: 'links',
    status: { ar: 'صامت', en: 'Quiet' },
    tone: 'quiet',
  },
];

export const world = {
  coordinates: '30.0444 N / 31.2357 E',
  sectorCount: outerDistricts.length,
  population: citizens.length,
};
