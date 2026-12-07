import { productionFor, productionLabel } from './production-date.mjs';

export function displayMetadata(work, display = {}, production) {
  const date = display.year === undefined ? productionFor(work, production) : { startYear: display.year };
  return [
    ['제작 시기', display.productionLabel ?? productionLabel(date)],
    ['매체', display.medium ?? work.discipline],
    ['재료', display.materials ?? work.materials],
    ['지역·문화권', display.region ?? work.region],
    ['미술사조', display.movement],
    ['역사적 시대', display.historicalPeriod],
  ].filter(([, value]) => typeof value === 'number' || (typeof value === 'string' && value.trim()));
}
