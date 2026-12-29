# 0002. MVP는 Supabase로 유지하고 AWS는 4단계에서 다룬다

- 날짜: 2026-12-29
- 상태: 제안

## 맥락

README와 `infrastructure/template.yaml`은 AWS(Cognito, Lambda, DynamoDB, Bedrock, CloudFront) 구조를 설명하지만,
실제로 배포된 앱은 Supabase(Auth, Postgres, Edge Functions)와 Groq로 돌아간다. 문서와 코드가 달라 설계를 설명하기 어려웠다.
겨울방학에는 SQLD, AWS SAA, 토익을 함께 준비해야 해서 개발 시간이 주 6~8시간 정도다.

## 결정

- 1~3단계(MVP)는 지금 돌아가는 Supabase + Groq + Vercel 구조를 유지한다.
- README를 실제 구조에 맞춰 고치고, SAM 템플릿은 "v1 초기 설계, 현재 미사용"으로 표시한다.
- SAM 빌드 산출물(`infrastructure/.aws-sam/`)은 저장소에서 빼고 `.gitignore`에 넣는다.
- 4단계에서 수집기를 AWS Lambda + EventBridge로 옮기고 IaC와 CloudWatch 알람을 붙인다. SAA 공부와 맞물리는 시점이다.

## 결과

- 좋은 점: MVP를 빨리 쓸 수 있는 상태로 만든다. 비용이 거의 0이다.
- 대가: 4단계에서 수집기를 한 번 옮기는 작업이 생긴다. 수집기를 처음부터 "입력 → 정규화 → 저장"으로 나눠 두어 옮기기 쉽게 한다.

## 내 말로 정리하기

<!-- 직접 작성 -->
