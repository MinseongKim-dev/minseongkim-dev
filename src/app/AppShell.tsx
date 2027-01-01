import { useEffect, useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { ArrowUpRight, LogOut, MessageCircle, Moon, Sun, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/useAuth';
import { useAppStore } from '@/shared/stores/app.store';
import { ChatPanel } from '@/shared/ui/ChatPanel';
import { ToastContainer } from '@/shared/ui/ToastContainer';
import { QuickCapture } from '@/shared/components/QuickCapture';
import { applyTheme, readTheme, type Theme } from './theme';

const NAV = [
  { to: '/app/today', label: '오늘' },
  { to: '/app/plan', label: '주간 플랜' },
  { to: '/app/projects', label: '프로젝트' },
  { to: '/app/goals', label: '목표·자격증' },
  { to: '/app/library', label: '내 서재' },
  { to: '/app/career', label: '커리어' },
];

const iconBtn =
  'grid size-11 shrink-0 place-items-center rounded-md border border-border bg-card text-foreground transition-colors hover:bg-muted';

export function AppShell() {
  const { logout } = useAuth();
  const { chatOpen, toggleChat } = useAppStore();
  const [theme, setTheme] = useState<Theme>(readTheme);

  useEffect(() => applyTheme(theme), [theme]);

  return (
    <div className="flex h-full w-full flex-col bg-background font-sans text-foreground">
      <header className="flex shrink-0 flex-wrap items-center gap-x-6 gap-y-3 border-b border-border bg-sidebar px-4 py-3 md:px-8 md:py-4">
        <NavLink to="/app/today" className="flex items-center gap-2.5" aria-label="Node 홈">
          <span className="grid size-10 place-items-center rounded-md bg-gradient-to-br from-primary to-[#1E9C78] font-eyebrow text-xl font-bold text-primary-foreground">
            N
          </span>
          <span className="hidden flex-col leading-none sm:flex">
            <span className="font-heading text-[22px] font-black tracking-tight">Node</span>
            <span className="mt-1 font-eyebrow text-[10px] font-bold tracking-[0.2em] text-muted-foreground">PERSONAL OS</span>
          </span>
        </NavLink>

        <nav aria-label="주 메뉴" className="order-3 flex w-full gap-5 overflow-x-auto md:order-none md:w-auto md:flex-1 md:justify-end md:gap-7">
          {NAV.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn('flex min-h-11 items-center whitespace-nowrap text-[15px] font-bold transition-colors', isActive ? 'text-primary' : 'text-foreground hover:text-primary')
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex gap-2 md:ml-0">
          <button
            type="button"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className={iconBtn}
            aria-label={theme === 'dark' ? '밝은 테마로 전환' : '어두운 테마로 전환'}
          >
            {theme === 'dark' ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
          </button>
          <a href="/portfolio" className={iconBtn} aria-label="공개 포트폴리오">
            <ArrowUpRight size={18} aria-hidden />
          </a>
          <button type="button" onClick={() => logout()} className={iconBtn} aria-label="로그아웃">
            <LogOut size={18} aria-hidden />
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <main className="min-w-0 flex-1 overflow-y-auto">
          <div className="mx-auto max-w-[1240px] px-4 py-6 md:px-8 md:py-7">
            <Outlet />
          </div>
        </main>
        {chatOpen && <ChatPanel />}
      </div>

      <button
        type="button"
        onClick={toggleChat}
        aria-pressed={chatOpen}
        className="fixed right-5 bottom-5 z-40 flex min-h-14 items-center gap-2.5 rounded-2xl bg-primary py-0 pr-5 pl-3 text-base font-black text-primary-foreground shadow-[0_12px_30px_rgba(78,235,184,0.25)] transition-transform hover:-translate-y-0.5 motion-reduce:transition-none"
      >
        <span className="grid size-8 place-items-center rounded-full bg-primary-foreground text-primary">
          {chatOpen ? <X size={16} aria-hidden /> : <MessageCircle size={16} aria-hidden />}
        </span>
        {chatOpen ? '닫기' : '어시스턴트'}
      </button>

      <ToastContainer />
      <QuickCapture />
    </div>
  );
}
