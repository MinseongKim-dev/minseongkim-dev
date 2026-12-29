import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { ArrowUpRight, Briefcase, CalendarDays, Clock, LayoutGrid, LogOut, MessageCircle, Moon, Sun, Target } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/useAuth';
import { useAppStore } from '@/shared/stores/app.store';
import { ChatPanel } from '@/shared/ui/ChatPanel';
import { ToastContainer } from '@/shared/ui/ToastContainer';
import { QuickCapture } from '@/shared/components/QuickCapture';
import { applyTheme, readTheme, type Theme } from './theme';

const NAV = [
  { to: '/app/today', label: '오늘', Icon: Clock },
  { to: '/app/plan', label: '주간 플랜', Icon: CalendarDays },
  { to: '/app/projects', label: '프로젝트', Icon: LayoutGrid },
  { to: '/app/goals', label: '목표·자격증', Icon: Target },
  { to: '/app/career', label: '커리어', Icon: Briefcase },
];

function navClass({ isActive }: { isActive: boolean }) {
  return cn(
    'flex min-h-10 items-center gap-2.5 rounded-md px-2.5 text-sm transition-colors',
    isActive ? 'bg-muted text-foreground [&>svg]:text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground',
  );
}

export function AppShell() {
  const { logout } = useAuth();
  const { chatOpen, toggleChat } = useAppStore();
  const [theme, setTheme] = useState<Theme>(readTheme);

  useEffect(() => applyTheme(theme), [theme]);

  return (
    <div className="flex h-full w-full flex-col bg-background font-sans text-foreground md:flex-row">
      <nav aria-label="주 메뉴" className="flex shrink-0 gap-1 overflow-x-auto border-b border-border bg-sidebar px-3 py-2 md:w-[216px] md:flex-col md:overflow-visible md:border-r md:border-b-0 md:px-3.5 md:py-6">
        <div className="hidden items-baseline gap-2 px-2.5 pb-5 md:flex">
          <span className="font-heading text-xl font-bold tracking-tight">Node</span>
          <span className="font-mono text-[11px] text-subtle-foreground">v2</span>
        </div>
        {NAV.map(({ to, label, Icon }) => (
          <NavLink key={to} to={to} className={navClass}>
            <Icon size={16} aria-hidden />
            <span className="whitespace-nowrap">{label}</span>
          </NavLink>
        ))}
        <div className="hidden flex-1 md:block" />
        <button type="button" onClick={toggleChat} aria-pressed={chatOpen} className={navClass({ isActive: chatOpen })}>
          <MessageCircle size={16} aria-hidden />
          <span className="whitespace-nowrap">어시스턴트</span>
        </button>
        <button
          type="button"
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          className={navClass({ isActive: false })}
          aria-label={theme === 'dark' ? '라이트 모드로 바꾸기' : '다크 모드로 바꾸기'}
        >
          {theme === 'dark' ? <Sun size={16} aria-hidden /> : <Moon size={16} aria-hidden />}
          <span className="hidden whitespace-nowrap md:inline">{theme === 'dark' ? '라이트 모드' : '다크 모드'}</span>
        </button>
        <a href="/portfolio" className={navClass({ isActive: false })}>
          <ArrowUpRight size={16} aria-hidden />
          <span className="whitespace-nowrap">공개 포트폴리오</span>
        </a>
        <button type="button" onClick={() => logout()} className={navClass({ isActive: false })}>
          <LogOut size={16} aria-hidden />
          <span className="whitespace-nowrap">로그아웃</span>
        </button>
      </nav>

      <main className="min-w-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[1120px] px-5 py-6 md:px-10 md:py-8">
          <Outlet />
        </div>
      </main>

      {chatOpen && <ChatPanel />}
      <ToastContainer />
      <QuickCapture />
    </div>
  );
}
