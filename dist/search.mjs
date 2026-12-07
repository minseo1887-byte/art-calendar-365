import { compareCenturyLabels, productionCenturies, productionFor } from './production-date.mjs';

const mediaRules = [
  ['회화', /회화|벽화|수묵|세밀화/], ['판화', /판화/], ['조각', /조각|부조/],
  ['공예', /공예|도자|직물|장신구|복식|가면|토기/], ['건축', /건축|조경/],
  ['디자인', /디자인|포스터|타이포그래피/], ['사진', /사진/], ['설치', /설치/],
  ['퍼포먼스', /퍼포먼스/], ['영상·미디어아트', /영상|미디어|컴퓨터아트|프로젝션|애니메이션|디지털|인터랙티브/],
  ['드로잉·삽화', /드로잉|삽화/],
];
const regionRules = [
  ['한국', /한국/], ['동아시아', /동아시아/], ['남·동남아시아', /남아시아|동남아시아/],
  ['서·중앙아시아', /서아시아|중앙아시아/], ['유럽', /유럽/], ['아프리카', /아프리카/],
  ['아메리카', /아메리카|중남미/], ['오세아니아', /오세아니아/],
];
const englishMedia = ['painting', 'printmaking', 'sculpture', 'craft', 'architecture', 'design', 'photography', 'installation', 'performance', 'video media art', 'drawing illustration'];
const englishRegions = ['korea korean', 'east asia', 'south southeast asia', 'west central asia', 'europe', 'africa', 'americas', 'oceania'];
const tagMatches = (rules, value) => rules.filter(([, re]) => re.test(value ?? '')).map(([label]) => label);
const normalize = value => String(value ?? '').normalize('NFKD').replace(/\p{Diacritic}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function indexWorks(works, aliases = {}, topics = {}, production = {}) {
  return works.map(work => {
    const media = work.mediaTags?.length ? work.mediaTags : tagMatches(mediaRules, work.discipline);
    const region = work.culturalRegionTags?.length ? work.culturalRegionTags : tagMatches(regionRules, work.region);
    const tags = topics[work.id]?.search;
    const terms = [
      work.id, `${Number(work.id?.slice(0, 2))}월 ${Number(work.id?.slice(3))}일`,
      work.artist, work.title, work.theme, work.discipline, work.period, work.region,
      ...(tags?.movements ?? []), ...(tags?.styles ?? []), ...(tags?.techniques ?? []),
      ...(work.keywords ?? []), ...(work.searchAliases ?? []),
      ...(aliases.artists?.[work.artist] ?? []), ...(aliases.works?.[work.id] ?? []),
      ...(aliases.themes?.[work.theme] ?? []),
      ...mediaRules.flatMap(([label], i) => media.includes(label) ? [englishMedia[i]] : []),
      ...regionRules.flatMap(([label], i) => region.includes(label) ? [englishRegions[i]] : []),
    ].map(normalize);
    return { work, media: media.length ? media : work.discipline ? ['기타 분야'] : ['미입력'],
      century: productionCenturies(productionFor(work, production[work.id])),
      region: region.length ? region : ['미입력'], terms };
  });
}

export function optionsFor(index, field) {
  if (field === 'century') return [...new Set(index.flatMap(entry => entry.century))].sort(compareCenturyLabels);
  const order = {
    media: [...mediaRules.map(([label]) => label), '기타 분야'],
    region: regionRules.map(([label]) => label),
  }[field];
  const present = new Set(index.flatMap(entry => entry[field]));
  return [...order.filter(label => present.has(label)),
    ...[...present].filter(label => !order.includes(label))];
}

function matchesText(entry, query) {
  const date = query.trim().match(/^(\d{1,2})(?:월\s*|[-/.])(\d{1,2})일?$/u);
  if (date) return entry.work.id === date.slice(1).map(value => value.padStart(2, '0')).join('-');
  const words = normalize(query).split(' ').filter(Boolean);
  return words.every(word => entry.terms.some(term => term.includes(word) || term.replaceAll(' ', '').includes(word)));
}

export function matches(entry, { query = '', media, century, region } = {}) {
  return (!media || entry.media.includes(media)) && (!century || entry.century.includes(century))
    && (!region || entry.region.includes(region)) && matchesText(entry, query);
}
