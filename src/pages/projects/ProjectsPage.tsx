import { useEffect, useState } from 'react';
import { ExternalLink, RefreshCw, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { timeAgo } from '@/lib/time';
import { cn } from '@/lib/utils';
import { SectionHead } from '@/shared/ui/SectionHead';
import { useToastStore } from '@/shared/stores/toast.store';
import { useDeadlinesStore } from '@/shared/stores/deadlines.store';
import { ProjectCards, ProjectTimeline } from './ProjectOverview';
import {
  SUGGESTED_PROJECTS,
  useCollectorStore,
  type CollectorRun,
  type ProjectEvent,
  type ProjectSummary,
} from '@/shared/stores/collector.store';

function statusTone(status: string | null | undefined): 'success' | 'danger' | 'neutral' {
  if (!status) return 'neutral';
  if (['success', 'ready', 'merged'].includes(status)) return 'success';
  if (['failure', 'error', 'canceled', 'cancelled', 'timed_out'].includes(status)) return 'danger';
  return 'neutral';
}

const STATUS_LABEL: Record<string, string> = {
  success: '성공',
  failure: '실패',
  ready: '배포됨',
  error: '실패',
  building: '빌드 중',
  queued: '대기',
  in_progress: '진행 중',
  canceled: '취소',
  cancelled: '취소',
};

function EventCell({ event, empty }: { event?: ProjectEvent; empty: string }) {
  if (!event) return <span className="text-sm text-subtle-foreground">{empty}</span>;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex items-center gap-2">
        {event.status && <Badge tone={statusTone(event.status)}>{STATUS_LABEL[event.status] ?? event.status}</Badge>}
        <span className="text-xs text-muted-foreground">{timeAgo(event.occurred_at)}</span>
      </div>
      {event.url ? (
        <a href={event.url} target="_blank" rel="noreferrer" className="truncate text-[13px] text-foreground hover:text-primary">
          {event.title}
        </a>
      ) : (
        <span className="truncate text-[13px]">{event.title}</span>
      )}
    </div>
  );
}

function ProjectRow({ p, onArchive }: { p: ProjectSummary; onArchive: (p: ProjectSummary) => void }) {
  return (
    <tr className="align-top">
      <td className="border-b border-border px-4 py-4">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[15px] font-bold">{p.name}</span>
            {p.stale && <Badge tone="danger">2주 넘게 멈춤</Badge>}
            {p.is_public && <Badge>공개</Badge>}
          </div>
          {p.github_repo && (
            <a
              href={`https://github.com/${p.github_repo}`}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1 font-mono text-xs text-muted-foreground hover:text-primary"
            >
              {p.github_repo} <ExternalLink size={11} aria-hidden />
            </a>
          )}
          <span className="text-xs text-subtle-foreground">마지막 활동 {timeAgo(p.last_activity_at)}</span>
        </div>
      </td>
      <td className="border-b border-border px-4 py-4">
        <EventCell event={p.lastCommit} empty={p.github_repo ? '아직 수집 전' : 'GitHub 없음'} />
      </td>
      <td className="border-b border-border px-4 py-4">
        <EventCell event={p.lastDeploy} empty={p.vercel_project ? '아직 수집 전' : 'Vercel 없음'} />
      </td>
      <td className="border-b border-border px-4 py-4">
        <EventCell event={p.lastCi} empty="—" />
      </td>
      <td className="border-b border-border px-4 py-4 text-center font-mono text-sm">{p.openPrs}</td>
      <td className="border-b border-border px-2 py-4">
        <button
          type="button"
          onClick={() => onArchive(p)}
          aria-label={`${p.name} 목록에서 빼기`}
          className="grid size-9 place-items-center rounded-md text-subtle-foreground hover:bg-muted hover:text-foreground"
        >
          <Trash2 size={15} aria-hidden />
        </button>
      </td>
    </tr>
  );
}

function CollectorStatus({ runs }: { runs: CollectorRun[] }) {
  const items = [
    { key: 'github' as const, label: 'GitHub' },
    { key: 'vercel' as const, label: 'Vercel' },
    { key: 'notion' as const, label: 'Notion 마감' },
  ];
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      {items.map(({ key, label }) => {
        const run = runs.find((r) => r.collector === key);
        return (
          <div key={key} className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card px-4 py-3">
            <div className="flex min-w-0 flex-col">
              <span className="text-sm font-bold">{label === 'Notion 마감' ? label : `${label} 수집`}</span>
              <span className="text-xs text-muted-foreground">
                {run ? `${timeAgo(run.started_at)} · ${run.items}건` : '아직 실행 기록 없음'}
              </span>
              {run && run.status !== 'success' && run.error && (
                <span className="mt-1 line-clamp-2 text-xs text-danger" title={run.error}>
                  {run.error}
                </span>
              )}
            </div>
            {run && (
              <Badge tone={run.status === 'success' ? 'success' : run.status === 'error' ? 'danger' : 'neutral'}>
                {run.status === 'success' ? '정상' : run.status === 'error' ? '실패' : '건너뜀'}
              </Badge>
            )}
          </div>
        );
      })}
    </div>
  );
}

function AddProjectForm({ onDone }: { onDone: () => void }) {
  const addProjects = useCollectorStore((s) => s.addProjects);
  const toast = useToastStore((s) => s.add);
  const [name, setName] = useState('');
  const [repo, setRepo] = useState('');
  const [vercel, setVercel] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [saving, setSaving] = useState(false);

  const repoOk = repo === '' || /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo.trim());
  const canSave = name.trim() !== '' && (repo.trim() !== '' || vercel.trim() !== '') && repoOk;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSave) return;
    setSaving(true);
    try {
      await addProjects([
        { name: name.trim(), github_repo: repo.trim() || null, vercel_project: vercel.trim() || null, is_public: isPublic },
      ]);
      toast(`${name.trim()}을(를) 추가했어요`, 'success');
      onDone();
    } catch (err) {
      toast(err instanceof Error ? err.message : '추가하지 못했어요');
    } finally {
      setSaving(false);
    }
  }

  const field =
    'min-h-11 rounded-md border border-input bg-background px-3 text-base text-foreground placeholder:text-subtle-foreground focus-visible:outline-2 focus-visible:outline-primary';
  return (
    <Card>
      <form onSubmit={submit} className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm">
          이름
          <input id="project-name" className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="예: Node" />
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          GitHub 저장소 (owner/name)
          <input
            id="project-repo"
            className={cn(field, !repoOk && 'border-danger')}
            value={repo}
            onChange={(e) => setRepo(e.target.value)}
            placeholder="MinseongKim-dev/ms_db"
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm">
          Vercel 프로젝트 이름 (선택)
          <input id="project-vercel" className={field} value={vercel} onChange={(e) => setVercel(e.target.value)} placeholder="node-porfolio" />
        </label>
        <label className="flex items-center gap-2.5 self-end text-sm md:min-h-11">
          <input
            id="project-public"
            type="checkbox"
            className="size-4 accent-primary"
            checked={isPublic}
            onChange={(e) => setIsPublic(e.target.checked)}
          />
          공개 포트폴리오에 보이기
        </label>
        <div className="flex gap-2 md:col-span-2">
          <Button type="submit" disabled={!canSave || saving}>
            {saving ? '추가하는 중…' : '프로젝트 추가'}
          </Button>
          <Button type="button" variant="outline" onClick={onDone}>
            취소
          </Button>
        </div>
      </form>
    </Card>
  );
}

export function ProjectsPage() {
  const { projects, runs, loading, collecting, notReady, error, fetch, addProjects, archiveProject, collectNow } = useCollectorStore();
  const toast = useToastStore((s) => s.add);
  const { items: deadlines, fetch: fetchDeadlines } = useDeadlinesStore();
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    fetch();
    fetchDeadlines();
  }, [fetch, fetchDeadlines]);

  async function onCollect() {
    try {
      toast(await collectNow(), 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : '수집하지 못했어요');
    }
  }

  async function onAddSuggested() {
    try {
      await addProjects(SUGGESTED_PROJECTS);
      toast('추천 프로젝트를 추가했어요. 지금 수집을 누르면 데이터를 가져와요.', 'success');
    } catch (err) {
      toast(err instanceof Error ? err.message : '추가하지 못했어요');
    }
  }

  async function onArchive(p: ProjectSummary) {
    try {
      await archiveProject(p.id);
      toast(`${p.name}을(를) 목록에서 뺐어요`, 'info');
    } catch (err) {
      toast(err instanceof Error ? err.message : '빼지 못했어요');
    }
  }

  return (
    <div className="flex flex-col gap-8">
      <SectionHead
        as="h1"
        eyebrow="PROJECTS"
        title="프로젝트"
        right={
          !notReady && (
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setAdding((v) => !v)}>
                프로젝트 추가
              </Button>
              <Button onClick={onCollect} disabled={collecting || projects.length === 0}>
                <RefreshCw size={15} className={cn(collecting && 'animate-spin motion-reduce:animate-none')} aria-hidden />
                {collecting ? '수집하는 중…' : '지금 수집'}
              </Button>
            </div>
          )
        }
      />

      {notReady ? (
        <Card className="text-[15px] leading-relaxed text-muted-foreground">
          프로젝트 수집용 테이블이 아직 데이터베이스에 없어요. 마이그레이션 <code className="font-mono text-sm">002_project_collectors.sql</code>을
          적용하면 이 화면이 채워져요.
        </Card>
      ) : (
        <>
          <CollectorStatus runs={runs} />
          {error && <p className="text-sm text-danger">{error}</p>}
          {adding && <AddProjectForm onDone={() => setAdding(false)} />}

          {projects.length > 0 && (
            <>
              <section aria-label="프로젝트 요약" className="flex flex-col gap-3">
                <h2 className="text-lg font-black">한눈에 보기</h2>
                <ProjectCards projects={projects} />
              </section>
              <section aria-label="프로젝트 타임라인" className="flex flex-col gap-3">
                <h2 className="text-lg font-black">지난 3주와 다음 한 주</h2>
                <ProjectTimeline projects={projects} deadlines={deadlines} />
              </section>
              <h2 className="-mb-4 text-lg font-black">자세히</h2>
            </>
          )}

          <Card className="overflow-x-auto p-0">
            <table className="w-full min-w-[860px] border-separate border-spacing-0">
              <thead>
                <tr>
                  {['프로젝트', '최근 커밋', '배포', 'CI', '열린 PR', ''].map((label, i) => (
                    <th
                      key={label || `col-${i}`}
                      scope="col"
                      className={cn(
                        'border-b border-border px-4 py-3 text-left text-xs font-medium text-subtle-foreground',
                        i === 0 && 'w-[26%]',
                        i === 4 && 'w-[8%] text-center',
                        i === 5 && 'w-[52px]',
                      )}
                    >
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {projects.map((p) => (
                  <ProjectRow key={p.id} p={p} onArchive={onArchive} />
                ))}
                {!loading && projects.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-10">
                      <div className="flex flex-col items-center gap-3 text-center">
                        <p className="text-sm text-muted-foreground">아직 추적하는 프로젝트가 없어요.</p>
                        <Button onClick={onAddSuggested}>추천 프로젝트 4개 추가</Button>
                        <p className="text-xs text-subtle-foreground">Node, ms_db, 거시경제 투자분석, 알고리즘 풀이 (AIMS는 빼 둠)</p>
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </div>
  );
}
