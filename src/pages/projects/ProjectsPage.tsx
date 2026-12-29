import { Card } from '@/components/ui/card';

const COLUMNS: { label: string; width: string }[] = [
  { label: '프로젝트', width: '24%' },
  { label: '상태', width: '13%' },
  { label: '배포', width: '20%' },
  { label: '마지막 활동', width: '27%' },
  { label: '열린 PR', width: '8%' },
  { label: 'CI', width: '8%' },
];

export function ProjectsPage() {
  return (
    <div className="flex flex-col gap-6">
      <header>
        <div className="font-mono text-xs tracking-[0.08em] text-subtle-foreground">PROJECTS</div>
        <h1 className="mt-2 font-heading text-[32px] leading-tight font-semibold tracking-tight">프로젝트</h1>
        <p className="mt-1.5 text-[15px] text-muted-foreground">개인 저장소의 상태, 배포, 마지막 활동을 한곳에서 봐요.</p>
      </header>
      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[760px] border-separate border-spacing-0">
          <thead>
            <tr>
              {COLUMNS.map((c) => (
                <th
                  key={c.label}
                  scope="col"
                  style={{ width: c.width }}
                  className="border-b border-border px-4 py-3 text-left text-xs font-medium text-subtle-foreground"
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <td colSpan={COLUMNS.length} className="px-4 py-10 text-center text-sm text-muted-foreground">
                수집기가 아직 연결되지 않았어요. 1단계에서 GitHub·Vercel 데이터를 하루 두 번 가져와 이 표를 채워요.
              </td>
            </tr>
          </tbody>
        </table>
      </Card>
    </div>
  );
}
