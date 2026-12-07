export async function loadLibrary(url = './data/artworks.json') {
  const response = await fetch(url);
  if (!response.ok) throw new Error('작품 데이터를 불러오지 못했습니다.');
  const data = await response.json();
  if (data.schemaVersion !== 1 || !Array.isArray(data.months) || !data.artworks) {
    throw new Error('작품 데이터 형식을 확인해 주세요.');
  }
  return {
    months: data.months,
    get: key => data.artworks[key],
    all: () => Object.values(data.artworks),
  };
}

export function webUrl(value) {
  if (!value) return null;
  try {
    const url = new URL(value, document.baseURI);
    return ['https:', 'http:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

export function approvedImage(image) {
  if (image?.status !== 'approved' || !image.license?.trim() || !image.credit?.trim()) {
    return null;
  }
  return webUrl(image.source) && webUrl(image.url);
}
