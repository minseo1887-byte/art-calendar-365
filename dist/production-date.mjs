const validYear = year => Number.isSafeInteger(year) && year !== 0;
const century = year => Math.sign(year) * Math.ceil(Math.abs(year) / 100);
export const centuryLabel = value => `${value < 0 ? '기원전 ' : ''}${Math.abs(value)}세기`;

export function productionCenturies(date = {}) {
  if (date.category === 'prehistory') return ['선사시대'];
  const { startYear, endYear = startYear } = date;
  if (!validYear(startYear) || !validYear(endYear) || endYear < startYear) {
    if (Array.isArray(date.centuries)) {
      return [...new Set(date.centuries.filter(validYear))].sort((a, b) => a - b).map(centuryLabel);
    }
    const explicit = (date.sourceText ?? '').trim().match(/^(?:(기원전|기원후)\s*)?([1-9]\d*)\s*세기(?:\s*(?:초(?:반)?|전반|중(?:반)?|후(?:반)?|말))?$/u);
    if (!explicit) return [];
    const value = Number(explicit[2]);
    return validYear(value) ? [centuryLabel(explicit[1] === '기원전' ? -value : value)] : [];
  }
  const labels = [];
  for (let value = century(startYear); value <= century(endYear); value++) {
    if (value !== 0) labels.push(centuryLabel(value));
  }
  return labels;
}

export function productionFor(work, record) {
  if (record) return record;
  const startYear = work.productionStartYear ?? work.year;
  return { startYear, endYear: work.productionEndYear ?? startYear, sourceText: work.productionText };
}

export function compareCenturyLabels(a, b) {
  const rank = label => label === '선사시대' ? -Infinity :
    (label.startsWith('기원전 ') ? -1 : 1) * Number(label.match(/\d+/)?.[0]);
  return rank(a) - rank(b);
}

function yearLabel(year) {
  return `${year < 0 ? '기원전 ' : ''}${Math.abs(year)}년`;
}

export function productionLabel(date = {}) {
  const centuries = productionCenturies(date).join('·');
  const { startYear, endYear = startYear } = date;
  if (!centuries || !validYear(startYear) || !validYear(endYear) || endYear < startYear) {
    return centuries && date.category !== 'prehistory' ? (date.centuries ? centuries : date.sourceText || centuries) : centuries;
  }
  const years = date.ongoing ? `${yearLabel(startYear)}–현재` :
    startYear === endYear ? yearLabel(startYear) : `${yearLabel(startYear)}–${yearLabel(endYear)}`;
  return `${date.approximate ? '약 ' : ''}${years} (${centuries})`;
}
