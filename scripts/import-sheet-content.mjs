import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const allowed = new Set(Array.from({ length: 31 }, (_, index) => `01-${String(index + 1).padStart(2, '0')}`));
const approvals = new Set(['승인', '게시 승인', '공개 승인']);
const imageApprovals = new Set(['승인', '웹 사용 승인', '웹 이용 승인']);
const directImage = /^(?:\/artworks\/[^?#]+|https:\/\/[^?#]+)\.(?:png|jpe?g|webp|gif|avif)(?:\?[^#]*)?$/i;

function officialUrl(...values) {
  return values.find(value => {
    try {
      const url = new URL(value);
      return url.protocol === 'https:' && !url.username && !url.password;
    } catch {
      return false;
    }
  });
}

function tab(workbook, name, required) {
  const [headers, ...rows] = workbook[name] ?? [];
  if (!headers || required.some(field => !headers.includes(field))) {
    throw new Error(`${name} 탭의 필수 열을 확인하세요.`);
  }
  return rows.filter(row => row.some(Boolean)).map(row => Object.fromEntries(
    headers.map((header, column) => [header, row[column] ?? '']),
  ));
}

function byId(rows) {
  const index = new Map();
  for (const row of rows) {
    const id = row['작품 ID'];
    if (!id || index.has(id)) throw new Error(`작품 ID 누락 또는 중복: ${id}`);
    index.set(id, row);
  }
  return index;
}

export function importSheetContent(workbook, artworks, preview = false) {
  const base = byId(tab(workbook, '작품 기본 정보', ['작품 ID', '날짜키', '작가·제작자', '작품명']));
  const manuscripts = byId(tab(workbook, '팝업 원고', ['작품 ID', '날짜키', '오늘의 시선(통합 도입)', '더 알아보기 본문(200~250자)', '창작 3단계']));
  const reviews = byId(tab(workbook, '검수 관리', ['작품 ID', '날짜키', '공개 승인', '이미지 웹 권리']));
  const imageRows = byId(tab(workbook, '이미지 관리', ['작품 ID', '날짜키', '웹 배포 경로/이미지 URL', '웹 이미지 이용 상태']));
  const webRows = byId(tab(workbook, '웹연동_1월', ['작품 ID', '날짜키', '출처 바로가기',
    '공식 작품 URL', '웹 표시 결정', '미디어 게시 플래그', '정적 이미지 경로']));
  const links = tab(workbook, '관련 작품', ['출발 작품 ID', '출발 날짜', '도착 작품 ID', '도착 날짜']);
  const works = [];
  const media = [];
  const seen = new Set();

  for (const [workId, info] of base) {
    const dateKey = info['날짜키'];
    if (!allowed.has(dateKey)) continue;
    if (workId !== `ART-${dateKey.replace('-', '')}`) throw new Error(`작품 ID와 날짜키 불일치: ${workId}`);
    if (seen.has(dateKey) || !artworks[dateKey]) throw new Error(`날짜키 중복 또는 편성 누락: ${dateKey}`);
    seen.add(dateKey);
    const manuscript = manuscripts.get(workId);
    const review = reviews.get(workId);
    const image = imageRows.get(workId);
    const web = webRows.get(workId);
    if ([manuscript, review, web].some(row => row?.['날짜키'] !== dateKey) ||
        (image && image['날짜키'] !== dateKey)) {
      throw new Error(`작품 ID 또는 날짜 불일치: ${workId}`);
    }
    const source = officialUrl(web['출처 바로가기'], web['공식 작품 URL'],
      image?.['공식 작품 상세 URL'], info['공식 작품 정보 URL']);
    const canShowImage = web['웹 표시 결정'] === '이미지 표시' &&
      web['미디어 게시 플래그'] !== '게시 보류' &&
      imageApprovals.has(review['이미지 웹 권리'].trim()) &&
      imageApprovals.has(image?.['웹 이미지 이용 상태'].trim()) &&
      directImage.test(image['웹 배포 경로/이미지 URL']) &&
      web['정적 이미지 경로'] === image['웹 배포 경로/이미지 URL'] &&
      officialUrl(image['이미지 파일 출처 URL(직접이미지, 확인 후)']) &&
      directImage.test(image['이미지 파일 출처 URL(직접이미지, 확인 후)']) &&
      officialUrl(image['이미지 라이선스·허락 근거 URL']) &&
      image['사진가·크레딧']?.trim();
    media.push({
      dateKey, workId, officialUrl: source,
      ...(canShowImage ? { image: {
        status: 'approved',
        license: image['웹 이미지 이용 상태'],
        credit: image['사진가·크레딧'],
        source: image['이미지 파일 출처 URL(직접이미지, 확인 후)'],
        rightsSource: image['이미지 라이선스·허락 근거 URL'],
        url: image['웹 배포 경로/이미지 URL'],
        thumbnailUrl: directImage.test(image['웹 썸네일 URL'] ?? '') ? image['웹 썸네일 URL'] : null,
      } } : {}),
    });
    if (!preview && !approvals.has(review['공개 승인'].trim())) continue;

    const text = manuscript['더 알아보기 본문(200~250자)'];
    const steps = [1, 2, 3].map(step => manuscript[`창작 ${step}단계`]);
    const viewKeywords = [1, 2, 3].map(index => ({
      label: manuscript[`키워드 ${index}`], text: manuscript[`키워드 ${index} 해설`],
    }));
    if ([...text].length < 200 || [...text].length > 250 ||
        ![manuscript['오늘의 시선(통합 도입)'], manuscript['더 알아보기 제목'],
          manuscript['감상 더하기 질문'], manuscript['창작 아이디어 제목'],
          ...steps, ...viewKeywords.flatMap(({ label, text }) => [label, text])]
          .every(value => value?.trim())) {
      throw new Error(`필수 원고 누락 또는 더 알아보기 분량 오류: ${workId}`);
    }
    const relatedArtworks = links.filter(row => row['출발 작품 ID'] === workId).map(row => {
      const target = row['도착 날짜'];
      if (row['출발 날짜'] !== dateKey || !artworks[target] || target === dateKey ||
        (row['도착 작품 ID'] && base.get(row['도착 작품 ID'])?.['날짜키'] !== target)) {
        throw new Error(`관련 작품 ID 또는 날짜 불일치: ${workId} → ${target}`);
      }
      return { dateKey: target, label: row['연결 주제'], text: row['감상 연계 문장'] };
    });

    works.push({
      dateKey, workId,
      intro: manuscript['오늘의 시선(통합 도입)'],
      artworkInfo: {
        artist: info['작가·제작자'], title: info['작품명'], originalTitle: info['원어명'],
        productionLabel: info['제작 시기 표시'], medium: info['분야·매체'], materials: info['재료·기법'],
        region: info['지역·문화권'], historicalPeriod: info['역사적 시대(선택)'], movement: info['미술사조(선택)'],
        source,
      },
      viewKeywords,
      moreInfo: { title: manuscript['더 알아보기 제목'], text },
      reflection: { question: manuscript['감상 더하기 질문'] },
      creativeIdea: { title: manuscript['창작 아이디어 제목'], steps },
      relatedArtworks,
    });
  }
  if (seen.size !== allowed.size) throw new Error('1월 31개의 작품 ID와 날짜키를 모두 확인하세요.');
  return { schemaVersion: 1, channel: preview ? 'review' : 'approved', works, media };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [, , input, output, flag] = process.argv;
  if (!input || !output || (flag && flag !== '--preview')) {
    throw new Error('사용법: node scripts/import-sheet-content.mjs 입력.json 출력.json [--preview]');
  }
  const path = resolve(output);
  const preview = flag === '--preview';
  if (preview && path.startsWith(root)) throw new Error('검수용 원고는 프로젝트 저장소 밖에 저장하세요.');
  const load = path => JSON.parse(readFileSync(path, 'utf8'));
  const data = importSheetContent(load(input), load(resolve(root, 'dist/data/artworks.json')).artworks, preview);
  writeFileSync(path, JSON.stringify(data, null, 2) + '\n', { mode: 0o600 });
  console.log(`${data.channel}: ${data.works.length}개 작품`);
}
