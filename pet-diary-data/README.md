# 반려일기 추천 상품 목록

매일 아침 6시(한국시간)에 쿠팡 파트너스 API로 상품과 가격을 새로 받아 `products.json`을 고쳐요.
반려일기 앱은 켜질 때 이 파일을 읽어서 가격을 바꿔요.

- 쿠팡 키는 Settings → Secrets and variables → Actions 에 `COUPANG_ACCESS_KEY`, `COUPANG_SECRET_KEY` 로 넣어요. 키를 파일로 올리면 안 돼요.
- 상품 종류(검색어)는 `tools/update-products.js` 위쪽 `PLAN` 에서 바꿔요.
