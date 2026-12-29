import type { ViewId } from './stores/app.store';

/**
 * Node v2: 프로젝트·학업·자격증·커리어에 집중하기 위해 잠시 숨겨 둔 화면.
 * 코드와 데이터는 그대로 두고 내비게이션과 대시보드에서만 뺀다.
 * 다시 켜려면 이 목록에서 지우면 된다. (docs/adr/0001 참고)
 */
export const HIDDEN_VIEWS: ReadonlySet<ViewId> = new Set<ViewId>(['finance', 'health', 'relations']);

export function isViewEnabled(view: ViewId): boolean {
  return !HIDDEN_VIEWS.has(view);
}
