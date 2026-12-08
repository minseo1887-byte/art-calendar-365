import { mountImageViewer } from './image-viewer.mjs';
import { adjacentDay, keyFor, monthLayout, seoulToday } from './calendar.mjs';
import { adjacentResult, detailContent, readDetailContent, reflectionLabels } from './detail-content.mjs';
import { installDetailWindow } from './detail-window.mjs';
import { displayMetadata } from './work-metadata.mjs';
import { indexWorks, matches, optionsFor } from './search.mjs';
import { approvedImage, loadLibrary, webUrl } from './library.mjs';

const find = id => document.getElementById(id);
const mark = find('brand-mark');
if (mark.dataset.logoSrc) {
  mark.addEventListener('load', () => {
    mark.hidden = false;
    const icon = document.createElement('link');
    icon.rel = 'icon';
    icon.href = mark.src;
    document.head.append(icon);
  }, { once: true });
  mark.src = mark.dataset.logoSrc;
}
const detail = find('detail');
installDetailWindow(detail, find('reset-detail-window'));
const yearInput = find('year');
const calendar = find('calendar');
const today = seoulToday();
const todayKey = keyFor(today.month, today.day);
let year = today.year;
let month = 1;
let activeDay;
let library;
let searchIndex = [];
let workTopics = {};
let searchByDate = new Map();
let mode = 'calendar';
let productionDates = {};
let detailDrafts = new Map();
const sheetMedia = new Map();
let resultKeys = [];
let detailResultKeys = null;
let detailSearchScope = '';
let resultScroll = null;
let relatedTrail = [];
let searchTrail = [];
const emptyConditions = () => ({ query: '', media: '', century: '', region: '' });
const searches = { calendar: emptyConditions(), results: emptyConditions() };
const filters = { media: find('filter-media'), century: find('filter-century'), region: find('filter-region') };
const queryInput = find('work-search');

function syncSearchControls() {
  const selection = searches[mode];
  queryInput.value = selection.query;
  queryInput.placeholder = mode === 'calendar' ? `${month}월 작품 검색` : '366일 전체 작품 검색';
  for (const [field, control] of Object.entries(filters)) control.value = selection[field];
}

function setMode(nextMode) {
  mode = nextMode;
  const monthly = mode === 'calendar';
  find('months').hidden = !monthly;
  find('month-view').hidden = !monthly;
  find('month-footer').hidden = !monthly;
  find('results-view').hidden = monthly;
  find('resume-detail').hidden = monthly || searchTrail.length === 0;
  find('calendar-mode').setAttribute('aria-pressed', String(monthly));
  find('results-mode').setAttribute('aria-pressed', String(!monthly));
  syncSearchControls();
  renderMatches();
}

function searchLabels(selection) {
  return [
    selection.query.trim(),
    selection.media && `분야·매체 ${selection.media}`,
    selection.century && `제작 세기 ${selection.century}`,
    selection.region && `지역 ${selection.region}`,
  ].filter(Boolean);
}

function renderMatches() {
  const selection = searches[mode];
  const labels = searchLabels(selection);
  const filtered = labels.length > 0;
  const scope = mode === 'calendar' ? `${month}월 작품` : '전체 366일 작품';
  const summary = labels.length ? labels.join(' · ') : '조건 없음';
  const updateStatus = count => {
    find('search-state').textContent = `${scope} · ${count} · ${summary}`;
  };
  find('clear-query').hidden = selection.query.length === 0;
  if (mode === 'results') {
    const results = searchIndex.filter(entry => matches(entry, selection));
    resultKeys = results.map(entry => entry.work.id);
    if (detail.open && detailResultKeys) {
      detailResultKeys = resultKeys;
      detailSearchScope = searchLabels(selection).join(' · ') || '전체 작품 검색';
      renderDetailHeader();
    }
    updateStatus(`일치 ${results.length}건`);
    find('results-empty').hidden = results.length > 0;
    find('results-grid').replaceChildren(...results.map(({ work }) => {
      const [month, day] = work.id.split('-').map(Number);
      return makeTile(work.id, work, `${month}/${day}`);
    }));
    return;
  }

  let matched = 0;
  let available = 0;
  for (const tile of calendar.querySelectorAll('[data-day]')) {
    const entry = searchByDate.get(tile.dataset.day);
    const match = Boolean(entry && matches(entry, selection));
    if (entry) available++;
    if (match) matched++;
    tile.classList.toggle('filtered-out', filtered && !match);
    tile.classList.toggle('filter-match', filtered && match);
  }
  updateStatus(filtered ? `일치 ${matched}건 / ${available}건` : `${available}개 작품`);
}

queryInput.addEventListener('input', () => {
  searches[mode].query = queryInput.value;
  renderMatches();
});
for (const [field, control] of Object.entries(filters)) {
  control.addEventListener('change', () => {
    searches[mode][field] = control.value;
    renderMatches();
  });
}
find('calendar-mode').addEventListener('click', () => setMode('calendar'));
find('results-mode').addEventListener('click', () => setMode('results'));
find('clear-query').addEventListener('click', () => {
  searches[mode].query = '';
  syncSearchControls();
  renderMatches();
  queryInput.focus();
});
find('clear-filters').addEventListener('click', () => {
  for (const field of Object.keys(filters)) searches[mode][field] = '';
  syncSearchControls();
  renderMatches();
});
let returnFocus;

function element(tag, className, content) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (content) node.textContent = content;
  return node;
}

let disposeImageViewer;

function picture(work, large = false) {
  const frame = element('div', 'picture');
  if (!work) {
    frame.classList.add('empty-picture');
    return frame;
  }

  const url = approvedImage(work.image);
  const showPlaceholder = () => {
    frame.replaceChildren(element('span', 'placeholder-label', '권리 확인 전'));
    frame.dataset.palette = ['ink', 'moss', 'clay', 'gold', 'violet', 'sea'][
      (Number(work.id.slice(3)) * 13 + work.title.length) % 6
    ];
    frame.dataset.shape = String(Number(work.id.slice(3)) % 5);
  };
  if (!url) {
    showPlaceholder();
    return frame;
  }

  const img = element('img');
  img.alt = work.title;
  img.loading = large ? 'eager' : 'lazy';
  img.addEventListener('error', () => {
    if (large) {
      disposeImageViewer?.();
      frame.classList.remove('inline-image');
    }
    showPlaceholder();
    frame.querySelector('.placeholder-label').textContent = '이미지 불러오기 실패';
  }, { once: true });
  frame.append(img);
  if (large) {
    frame.classList.add('inline-image');
    const tools = element('div', 'image-tools');
    tools.setAttribute('role', 'group');
    tools.setAttribute('aria-label', '작품 이미지 확대 조절');
    function button(text, label) {
      const node = element('button', '', text);
      node.type = 'button';
      node.setAttribute('aria-label', label);
      return node;
    }
    const decrease = button('−', '이미지 축소');
    const increase = button('+', '이미지 확대');
    const reset = button('맞춤', '이미지 화면에 맞춤');
    const level = element('output', 'image-scale', '100%');
    tools.append(decrease, level, increase, reset);
    frame.append(tools);
    disposeImageViewer = mountImageViewer(frame, img, { decrease, increase, reset, level });
  }
  img.src = url;
  return frame;
}

for (let index = 1; index <= 12; index++) {
  const button = element('button', '', `${index}월`);
  button.type = 'button';
  button.addEventListener('click', () => {
    showMonth(index);
    setMode('calendar');
  });
  find('months').append(button);
}

function showMonth(nextMonth, nextYear = year) {
  if (month !== nextMonth) {
    searches.calendar.query = '';
  }
  month = nextMonth;
  year = nextYear;
  yearInput.value = year;
  find('edition-year').textContent = year;
  find('month-title').textContent = `${month}월`;
  find('month-theme').textContent = library.get(keyFor(month, 1))?.theme || '작품 편성 준비 중';

  Array.from(find('months').children).forEach((button, index) => {
    button.setAttribute('aria-current', index + 1 === month ? 'true' : 'false');
  });

  const { offset, days, weeks } = monthLayout(year, month);
  const cells = [];
  for (let slot = 0; slot < 7 * weeks; slot++) {
    const day = slot - offset + 1;
    if (day < 1 || day > days) {
      const spacer = element('div', 'spacer');
      spacer.setAttribute('aria-hidden', 'true');
      cells.push(spacer);
      continue;
    }

    const key = keyFor(month, day);
    const work = library.get(key);
    const tile = makeTile(key, work, String(day).padStart(2, '0'));
    if (year === today.year && key === todayKey) tile.classList.add('current-day');
    if (slot % 7 === 0) tile.firstElementChild.classList.add('sunday');
    if (slot % 7 === 6) tile.firstElementChild.classList.add('saturday');
    cells.push(tile);
  }
  calendar.replaceChildren(...cells);
  if (mode === 'calendar') {
    syncSearchControls();
    renderMatches();
  }
}

function makeTile(key, work, dateLabel) {
  const tile = element('button', 'tile');
  tile.type = 'button';
  tile.dataset.day = key;
  const [month, day] = key.split('-').map(Number);
  const label = work ? `${work.artist} · ${work.title}` : '작품 준비 중';
  tile.setAttribute('aria-label', `${month}월 ${day}일, ${label}`);
  const copy = element('span', 'tile-copy');
  copy.append(element('span', 'tile-title', work?.title || '준비 중'));
  if (work) copy.append(element('span', 'tile-artist', work.artist));
  const image = work && (sheetMedia.get(key)?.image ?? detailDrafts.get(key)?.image ?? work.image);
  const thumbnail = image?.thumbnailUrl ? { ...image, url: image.thumbnailUrl } : null;
  const cardImage = work && { ...work, image: thumbnail ?? (image === work.image || sheetMedia.get(key)?.image === image ? image : null) };
  tile.append(element('span', 'day', dateLabel), picture(cardImage), copy);
  tile.addEventListener('click', () => openDay(key, tile));
  return tile;
}

function section(title, content, className = '') {
  const block = element('section', `info ${className}`);
  block.append(element('h3', '', title));
  if (content) block.append(element('p', '', content));
  return block;
}

function disclosure(title, content, source, subheading) {
  const block = element('details', 'info detail-disclosure');
  block.append(element('summary', '', title));
  if (subheading) block.append(element('h4', 'reflection-type', subheading));
  if (content) block.append(element('p', '', content));
  addLink(block, source, '자료 출처 ↗');
  return block;
}

function addLink(target, value, label) {
  const url = webUrl(value);
  if (!url) return;
  const link = element('a', '', label);
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  target.append(link);
}

function detailScroller() {
  const copy = detail.querySelector('.detail-copy');
  return copy && getComputedStyle(copy).overflowY === 'auto' ? copy : find('detail-body');
}

function detailSearchButton(label, value, searchValue = value) {
  const button = element('button', 'detail-search', value);
  button.type = 'button';
  button.title = `${value} 전체 작품 검색`;
  button.setAttribute('aria-label', `${label} ${value} 전체 작품 검색`);
  button.addEventListener('click', () => {
    searchTrail.push({
      day: activeDay, mode, filters: { ...searches.results },
      resultKeys: detailResultKeys, scope: detailSearchScope, resultScroll, relatedTrail: [...relatedTrail], scroll: detailScroller().scrollTop,
    });
    searches.results = { ...emptyConditions(), query: searchValue };
    setMode('results');
    returnFocus = queryInput;
    resultScroll = null;
    detail.close();
    queryInput.scrollIntoView({ block: 'nearest' });
  });
  return button;
}

function renderDetailHeader() {
  const [selectedMonth, day] = activeDay.split('-').map(Number);
  const date = `${selectedMonth}월 ${day}일`;
  const scope = find('detail-scope');
  scope.hidden = !detailResultKeys;
  scope.textContent = detailSearchScope;
  scope.title = detailSearchScope;
  const index = detailResultKeys?.indexOf(activeDay);
  const position = index >= 0 ? `검색 결과 ${index + 1}/${detailResultKeys.length}` : '관련 작품';
  find('detail-date').textContent = detailResultKeys ? `${position} · ${date}` : date;
  find('back-detail').hidden = relatedTrail.length === 0;
  for (const [id, delta] of [['prev-day', -1], ['next-day', 1]]) {
    const button = find(id);
    button.disabled = !neighborDay(delta);
    button.setAttribute('aria-label', detailResultKeys
      ? (delta < 0 ? '이전 검색 결과 작품' : '다음 검색 결과 작품')
      : (delta < 0 ? '전날 작품' : '다음 날 작품'));
  }
}

function openDay(key, trigger) {
  disposeImageViewer?.();
  disposeImageViewer = null;
  activeDay = key;
  if (trigger) {
    returnFocus = trigger;
    detailResultKeys = mode === 'results' ? resultKeys : null;
    detailSearchScope = detailResultKeys ? searchLabels(searches.results).join(' · ') || '전체 작품 검색' : '';
    resultScroll = detailResultKeys ? { x: window.scrollX, y: window.scrollY } : null;
    relatedTrail = [];
  }
  renderDetailHeader();
  const work = library.get(key);
  const body = find('detail-body');

  if (!work) {
    const empty = element('section', 'unavailable');
    const title = element('h2', '', '작품 준비 중');
    title.id = 'work-title';
    empty.append(title, element('p', '', '이 날짜의 작품은 시범 공개 범위에 포함되지 않습니다.'));
    body.replaceChildren(empty);
  } else {
    const content = detailContent(work, detailDrafts.get(key));
    const intro = content.intro ? section('오늘의 시선', content.intro, 'detail-intro') : null;
    if (intro) addLink(intro, work.dateSource, '날짜 근거 ↗');
    const visual = element('div', 'detail-visual');
    const rights = element('div', 'rights');
    const media = sheetMedia.get(key);
    const image = media?.image ?? content.image ?? work.image;
    rights.append(element('p', '', image.rightsNote));
    if (approvedImage(image)) {
      rights.replaceChildren(element('p', '', [image.credit, image.license].join(' · ')));
      addLink(rights, image.source, '이미지 출처 ↗');
    }
    addLink(rights, image.rightsSource, '이용 권리 근거 ↗');
    const source = media?.officialUrl || content.artworkInfo?.source || work.workSource;
    addLink(rights, source, approvedImage(image) ? '작품 정보 출처 ↗' : '공식 작품 페이지에서 보기 ↗');
    const displayTitle = content.artworkInfo?.title || work.title;
    visual.append(picture({ ...work, title: displayTitle, image }, true), rights);

    const copy = element('div', 'detail-copy');
    const title = element('h2', '', displayTitle);
    title.id = 'work-title';
    const metadata = element('dl', 'metadata');
    for (const [label, value] of displayMetadata(work, { ...workTopics[key]?.display, ...content.artworkInfo }, productionDates[key])) {
      const pair = element('div');
      const description = element('dd');
      if (label === '매체' || label === '지역·문화권') {
        const indexedValue = label === '매체' ? work.discipline : work.region;
        description.append(detailSearchButton(label, String(value), indexedValue || String(value)));
      } else {
        description.textContent = String(value);
      }
      pair.append(element('dt', '', label), description);
      metadata.append(pair);
    }
    const artist = element('p', 'detail-artist');
    artist.append(detailSearchButton('작가', content.artworkInfo?.artist || work.artist, work.artist));
    copy.append(artist, title);
    if (content.artworkInfo?.originalTitle) copy.append(element('p', 'sheet-original-title', content.artworkInfo.originalTitle));
    if (metadata.childElementCount) copy.append(metadata);
    if (key === '02-29' && monthLayout(year, 2).days === 28) {
      copy.append(element('p', 'leap-note', `${year}년은 평년입니다. 만년 달력의 2월 29일 작품을 별도로 표시합니다.`));
    }
    if (content.viewKeywords.length) {
      const keywords = section('키워드로 보기');
      const list = element('dl', 'view-keywords');
      for (const item of content.viewKeywords) {
        list.append(element('dt', '', item.label), element('dd', '', item.text));
      }
      keywords.append(list);
      copy.append(keywords);
    }

    if (content.moreInfo) {
      copy.append(disclosure('더 알아보기', content.moreInfo.text, content.moreInfo.source, content.moreInfo.title));
    }
    const related = content.relatedArtworks.filter(item => library.get(item.dateKey));
    if (content.reflection || related.length) {
      const reflection = section('감상 더하기');
      if (content.reflection) {
        const type = reflectionLabels[content.reflection.type];
        if (type) reflection.append(element('h4', 'reflection-type', type));
        reflection.append(element('p', '', content.reflection.question));
      }
      for (const item of related) {
        const work = library.get(item.dateKey);
        const button = element('button', 'detail-search related-work', `${item.dateKey} · ${item.label || work.title}`);
        button.type = 'button';
        button.dataset.related = item.dateKey;
        button.addEventListener('click', () => {
          relatedTrail.push({ key: activeDay, target: item.dateKey, scroll: detailScroller().scrollTop });
          openDay(item.dateKey);
          find('back-detail').focus();
        });
        reflection.append(button);
        if (item.text) reflection.append(element('p', '', item.text));
      }
      copy.append(reflection);
    }
    if (content.originalActivity?.trim()) {
      copy.append(disclosure('5분 활동', content.originalActivity));
    }
    if (content.creativeSteps) {
      const creative = disclosure('창작 아이디어', null, null, content.creativeSteps.title);
      const steps = element('ol', 'sheet-creative-steps');
      for (const step of content.creativeSteps.steps) steps.append(element('li', '', step));
      creative.append(steps);
      copy.append(creative);
    } else if (content.creativeIdea?.trim()) {
      copy.append(disclosure('창작 아이디어', content.creativeIdea));
    }
    copy.id = 'artwork-information';
    const fold = element('button', 'detail-fold', '›');
    fold.type = 'button';
    fold.setAttribute('aria-controls', copy.id);
    let scroll = 0;
    function setInfoCollapsed(collapsed) {
      body.dataset.infoCollapsed = String(collapsed);
      const label = collapsed ? '작품 정보 펼치기' : '작품 정보 접기';
      fold.textContent = collapsed ? '‹' : '›';
      fold.title = label;
      fold.setAttribute('aria-label', label);
      fold.setAttribute('aria-expanded', String(!collapsed));
    }
    setInfoCollapsed(false);
    fold.addEventListener('click', () => {
      const collapsed = body.dataset.infoCollapsed === 'true';
      if (!collapsed) scroll = copy.scrollTop;
      setInfoCollapsed(!collapsed);
      if (collapsed) copy.scrollTop = scroll;
    });
    body.replaceChildren(...[intro, visual, fold, copy].filter(Boolean));
  }
  if (!detail.open) {
    detail.showModal();
    find('close-detail').focus();
  }
  body.scrollTop = 0;
}

function moveMonth(delta) {
  const next = month + delta;
  if (next < 1) showMonth(12, year > 1 ? year - 1 : 9999);
  else if (next > 12) showMonth(1, year < 9999 ? year + 1 : 1);
  else showMonth(next);
}

yearInput.addEventListener('change', () => {
  if (yearInput.reportValidity()) showMonth(month, Number(yearInput.value));
  else yearInput.value = year;
});
find('prev-month').addEventListener('click', () => moveMonth(-1));
find('next-month').addEventListener('click', () => moveMonth(1));
find('today').addEventListener('click', event => {
  showMonth(today.month, today.year);
  setMode('calendar');
  openDay(todayKey, event.currentTarget);
});
find('prev-day').addEventListener('click', () => moveDay(-1));
find('next-day').addEventListener('click', () => moveDay(1));
find('close-detail').addEventListener('click', () => detail.close());
detail.addEventListener('close', () => {
  disposeImageViewer?.();
  disposeImageViewer = null;
  const fallback = mode === 'results' ? queryInput : find('calendar-mode');
  (returnFocus?.isConnected ? returnFocus : fallback).focus({ preventScroll: Boolean(resultScroll) });
  if (resultScroll) window.scrollTo(resultScroll.x, resultScroll.y);
  resultScroll = null;
  returnFocus = null;
});
detail.addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
  event.preventDefault();
  moveDay(event.key === 'ArrowLeft' ? -1 : 1);
});

function neighborDay(delta) {
  if (detailResultKeys) return adjacentResult(detailResultKeys, activeDay, delta);
  const next = adjacentDay(activeDay, delta);
  return next === '02-29' && monthLayout(year, 2).days === 28 ? adjacentDay(next, delta) : next;
}

function moveDay(delta) {
  const next = neighborDay(delta);
  if (!next) return;
  openDay(next);
  if (document.activeElement === document.body || document.activeElement?.disabled) {
    find('close-detail').focus();
  }
}

find('back-detail').addEventListener('click', () => {
  const previous = relatedTrail.pop();
  if (!previous) return;
  openDay(previous.key);
  const body = find('detail-body');
  detailScroller().scrollTop = previous.scroll;
  body.querySelector(`[data-related="${previous.target}"]`)?.focus({ preventScroll: true });
});

find('resume-detail').addEventListener('click', () => {
  const previous = searchTrail.pop();
  if (!previous) return;
  searches.results = previous.filters;
  setMode(previous.mode);
  detailResultKeys = previous.resultKeys;
  detailSearchScope = previous.scope;
  resultScroll = previous.resultScroll;
  relatedTrail = previous.relatedTrail;
  returnFocus = document.querySelector(`#${mode === 'calendar' ? 'calendar' : 'results-grid'} [data-day="${previous.day}"]`)
    ?? (mode === 'calendar' ? find('calendar-mode') : queryInput);
  openDay(previous.day);
  detailScroller().scrollTop = previous.scroll;
});

function optionalData(path) {
  return fetch(path).then(response => response.ok ? response.json() : {}).catch(() => ({}));
}

try {
  const [catalog, aliases, topics, production, detailData, approvedSheetData, reviewImages] = await Promise.all([
    loadLibrary(),
    optionalData('./data/search-aliases.json'),
    optionalData('./data/explore-topics.json'),
    optionalData('./data/production-dates.json'),
    optionalData('./data/detail-content.json'),
    optionalData('./data/approved-sheet-content.json'),
    optionalData('./data/review-image-licenses.json'),
  ]);
  library = catalog;
  workTopics = topics.works ?? {};
  productionDates = production;
  detailDrafts = readDetailContent(detailData);
  const previewData = document.getElementById('owner-review-content');
  const sheet = previewData ? JSON.parse(previewData.textContent) : approvedSheetData;
  const matchesWork = record => library.get(record.dateKey) &&
    record.workId === `ART-${record.dateKey.replace('-', '')}`;
  const sheetWorks = new Map();
  if (sheet.schemaVersion === 1 && sheet.channel === (previewData ? 'review' : 'approved')) {
    for (const record of readDetailContent(sheet).values()) {
      if (!matchesWork(record)) continue;
      detailDrafts.set(record.dateKey, record);
      sheetWorks.set(record.dateKey, record.artworkInfo);
    }
    for (const record of sheet.media ?? []) {
      if (matchesWork(record)) sheetMedia.set(record.dateKey, record);
    }
  }
  if (reviewImages.schemaVersion === 1) {
    for (const record of reviewImages.works ?? []) {
      if (matchesWork(record) && approvedImage(record.image)) {
        sheetMedia.set(record.dateKey, { ...sheetMedia.get(record.dateKey), image: record.image });
      }
    }
  }
  const withLatestTitle = work => {
    const info = work && sheetWorks.get(work.id);
    return info ? { ...work, artist: info.artist || work.artist, title: info.title || work.title } : work;
  };
  library = {
    ...catalog,
    get: key => withLatestTitle(catalog.get(key)),
    all: () => catalog.all().map(withLatestTitle),
  };
  searchIndex = indexWorks(library.all(), aliases, workTopics, productionDates);
  searchByDate = new Map(searchIndex.map(entry => [entry.work.id, entry]));
  for (const [field, control] of Object.entries(filters)) {
    for (const label of optionsFor(searchIndex, field)) {
      const option = element('option', '', label);
      option.value = label;
      control.append(option);
    }
  }
  showMonth(library.months.includes(1) ? 1 : library.months[0] || 1);
} catch (error) {
  find('month-title').textContent = '달력을 불러오지 못했습니다';
  find('search-state').textContent = error.message;
  document.querySelectorAll('button, input').forEach(control => { control.disabled = true; });
}
