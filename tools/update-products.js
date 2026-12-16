// 쿠팡 파트너스 API로 인기 상품을 가져와 src/products.js 를 새로 만들어요.
// 사용법 (PC, E:\pet-diary 에서):  node tools/update-products.js
// 키 파일 coupang-key.txt 는 앱에 들어가지 않아요. 앱에는 결과 목록만 들어가요.
const fs = require('fs');
const path = require('path');
const { loadKeys, search } = require('./coupang');

// keyword: 쿠팡 검색어, take: 가져올 개수, 나머지: 추천 조건 (src/recommend.js 참고)
const PLAN = [
  { keyword: '노령견 사료', take: 2, category: 'food', species: '강아지', minAge: 7, tag: '7살 이상', icon: 'food' },
  { keyword: '자견용 퍼피 사료', take: 2, category: 'food', species: '강아지', maxAge: 1, tag: '아기 강아지', icon: 'food' },
  { keyword: '소형견 사료', take: 2, category: 'food', species: '강아지', minAge: 1, maxAge: 7, tag: '성견', icon: 'food' },
  { keyword: '고양이 사료', take: 2, category: 'food', species: '고양이', tag: '고양이 사료', icon: 'catfood' },
  { keyword: '강아지 간식', take: 2, category: 'food', species: '강아지', tag: '간식', icon: 'treat' },
  { keyword: '고양이 간식', take: 2, category: 'food', species: '고양이', tag: '간식', icon: 'treat' },
  { keyword: '강아지 관절 영양제', take: 2, category: 'health', species: '강아지', minAge: 6, tag: '관절 관리', icon: 'joint' },
  { keyword: '강아지 덴탈껌', take: 2, category: 'health', species: '강아지', tag: '치아 관리', icon: 'bone' },
  { keyword: '강아지 하네스', take: 2, category: 'walk', species: '강아지', when: 'walker', tag: '산책 많이 해요', icon: 'harness' },
  { keyword: '강아지 배변봉투', take: 1, category: 'walk', species: '강아지', tag: '산책 필수', icon: 'poopbag' },
  { keyword: '강아지 배변패드', take: 1, category: 'care', species: '강아지', tag: '배변', icon: 'pad' },
  { keyword: '고양이 모래', take: 2, category: 'care', species: '고양이', tag: '고양이 모래', icon: 'litter' },
  { keyword: '반려동물 샴푸', take: 1, category: 'care', species: 'all', tag: '목욕', icon: 'shampoo' },
  { keyword: '고양이 장난감', take: 1, category: 'care', species: '고양이', tag: '놀이', icon: 'toy' },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shortName = (n) => n.split(',')[0].trim().slice(0, 60);

(async () => {
  const keys = loadKeys(process.argv[2]);
  const out = [];
  const seen = new Set();
  for (const p of PLAN) {
    const r = await search(keys, p.keyword, 10);
    if (r.status !== 200 || r.json?.rCode !== '0') {
      console.log(`! ${p.keyword}: ${r.status} ${r.json?.rMessage ?? r.text ?? ''}`);
      await sleep(3000);
      continue;
    }
    const items = (r.json.data?.productData ?? []).filter((x) => !seen.has(x.productId) && !seen.has(shortName(x.productName)) && x.productPrice <= 80000);
    // 로켓배송 상품을 먼저, 그다음 검색 순위
    items.sort((a, b) => (b.isRocket - a.isRocket) || a.rank - b.rank);
    let got = 0;
    for (const x of items) {
      if (got >= p.take) break;
      if (seen.has(x.productId) || seen.has(shortName(x.productName))) continue;
      got++;
      seen.add(x.productId);
      seen.add(shortName(x.productName));
      const { keyword, take, ...rule } = p;
      out.push({ id: String(x.productId), name: shortName(x.productName), price: x.productPrice, imageUrl: x.productImage, url: x.productUrl, ...rule });
    }
    console.log(`✓ ${p.keyword}: ${got}개`);
    await sleep(3000);
  }
  if (!out.length) throw new Error('상품을 하나도 못 가져왔어요');

  const today = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 10); // 한국 날짜
  const feed = { updated: today, products: out };
  const root = path.join(__dirname, '..');

  // 1) 서버(깃허브)에 올릴 목록: products.json  (앱이 켜질 때 이 파일을 받아 가격을 새로 고쳐요)
  const jsonPath = process.env.OUT_JSON || path.join(root, 'data', 'products.json');
  fs.mkdirSync(path.dirname(jsonPath), { recursive: true });
  fs.writeFileSync(jsonPath, JSON.stringify(feed, null, 1));
  console.log(`${out.length}개 상품 → ${jsonPath}`);

  // 2) 앱에 같이 들어가는 기본 목록 (인터넷이 안 될 때 씀)
  if (process.env.OUT_JSON) return; // 깃허브에서 돌 때는 앱 파일은 안 건드려요
  const file = `// 추천 상품 기본 목록 — tools/update-products.js 로 자동 생성 (${today})
// 앱이 켜질 때 src/productFeed.js 가 인터넷에서 최신 목록(가격)을 받아 이 목록을 대신해요.
// 인터넷이 안 되면 이 목록을 그대로 보여줘요.
export const CATEGORIES = [
  { value: 'all', label: '전체' },
  { value: 'food', label: '사료·간식' },
  { value: 'health', label: '건강' },
  { value: 'walk', label: '산책' },
  { value: 'care', label: '위생·용품' },
];

// 사진이 안 뜰 때 대신 보여줄 그림
export const PRODUCT_ICONS = {
${[...new Set(PLAN.map((p) => p.icon))].map((i) => `  ${i}: require('../assets/products/${i}.png'),`).join('\n')}
};

export const PRODUCTS_UPDATED = '${today}';

export const PRODUCTS = ${JSON.stringify(out, null, 1)};
`;
  fs.writeFileSync(path.join(root, 'src', 'products.js'), file);
  console.log('src/products.js 도 새로 만들었어요.');
})().catch((e) => {
  console.error('실패:', e.message);
  process.exit(1);
});
