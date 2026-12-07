export const reflectionLabels = {
  think: '깊이 생각하기',
  personal: '나의 삶과 연결하기',
  compare: '다른 작품과 비교하기',
};

export function readDetailContent(data) {
  if (data.schemaVersion !== 1 || !Array.isArray(data.works)) return new Map();
  return new Map(data.works.map(entry => [entry.dateKey, entry]));
}

export function mergeApprovedDetailContent(existing, approved) {
  const drafts = readDetailContent(existing);
  if (approved.channel === 'approved') {
    for (const [key, entry] of readDetailContent(approved)) drafts.set(key, entry);
  }
  return drafts;
}

export function detailContent(work, draft = {}) {
  return {
    dateKey: work.id,
    intro: draft.intro || [work.connection, work.question].filter(Boolean).join('\n'),
    artworkInfo: draft.artworkInfo,
    image: draft.image,
    viewKeywords: (draft.viewKeywords ?? []).filter(item => item.label?.trim() && item.text?.trim()),
    moreInfo: draft.moreInfo?.text?.trim() ? draft.moreInfo : work.commentary?.trim() ? { text: work.commentary } : null,
    reflection: draft.reflection?.question?.trim() ? draft.reflection : null,
    relatedArtworks: (draft.relatedArtworks ?? []).filter(item => item.dateKey !== work.id),
    creativeIdea: draft.creativeIdea?.useOriginalActivity ? work.activity : draft.creativeIdea?.text,
    creativeSteps: draft.creativeIdea?.steps?.length ? draft.creativeIdea : null,
    originalActivity: draft.creativeIdea?.useOriginalActivity ? null : work.activity,
  };
}

export function adjacentResult(keys, key, delta) {
  const index = keys.indexOf(key);
  return index < 0 ? undefined : keys[index + delta];
}
