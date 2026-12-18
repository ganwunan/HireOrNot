import { useCallback, useState } from 'react';
import {
  FlaskConical,
  Lightbulb,
  ClipboardList,
  Sprout,
  Briefcase,
  Plus,
  Menu,
  X,
  Sparkles,
  MessagesSquare,
} from 'lucide-react';
import { AnalysisResult, GapMapResult, PageKey } from './types';
import Lab from './pages/Lab';
import Jobs from './pages/Jobs';
import Interview from './pages/Interview';
import Intel from './pages/Intel';
import Growth from './pages/Growth';
import Log from './pages/Log';

const NAV_ITEMS: { key: PageKey; icon: any; label: string }[] = [
  { key: 'lab', icon: FlaskConical, label: '实验室' },
  { key: 'jobs', icon: Briefcase, label: '岗位库' },
  { key: 'interview', icon: MessagesSquare, label: '模拟面试' },
  { key: 'intel', icon: Lightbulb, label: '情报中心' },
  { key: 'log', icon: ClipboardList, label: '任务日志' },
  { key: 'growth', icon: Sprout, label: '成长记录' },
];

const PAGE_TITLES: Record<PageKey, string> = {
  lab: '实验室',
  jobs: '岗位库',
  interview: '模拟面试',
  intel: '情报中心',
  log: '任务日志',
  growth: '成长记录',
};

export default function App() {
  const [page, setPage] = useState<PageKey>('lab');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // 全局会话状态（跨页面共享）
  const [company, setCompany] = useState('');
  const [jd, setJd] = useState('');
  const [resumeText, setResumeText] = useState('');
  const [fileName, setFileName] = useState('');
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [gapMap, setGapMap] = useState<GapMapResult | null>(null);

  const hasSession = useCallback(() => !!resumeText || !!fileName, [resumeText, fileName])();

  const navigate = (p: PageKey) => {
    setPage(p);
    setSidebarOpen(false);
  };

  const handleHaveResult = (text: string, name: string) => {
    setResumeText(text);
    setFileName(name);
  };

  const handleResetAll = () => {
    setAnalysis(null);
    setGapMap(null);
    setCompany('');
    setJd('');
    setResumeText('');
    setFileName('');
    setPage('lab');
  };

  return (
    <div className="flex min-h-screen bg-ink-50 text-ink-900">
      {/* 移动端遮罩 */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/40 z-40 md:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed left-0 top-0 h-full w-64 z-50 bg-white flex flex-col p-6 border-r border-ink-200 shadow-sm transition-transform duration-300 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } md:translate-x-0`}
      >
        <div className="mb-8 flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-black text-ink-900 tracking-tighter">
              Hire<span className="text-brand-500">OrNot</span>
            </h1>
            <p className="text-[10px] uppercase tracking-[0.2em] font-bold text-brand-500 mt-2 leading-tight">
              Get rejected here, not in real life.
            </p>
            <p className="text-xs text-ink-500 mt-1">在这里被拒绝，总比在现实中好。</p>
          </div>
          <button className="md:hidden text-ink-500 hover:text-ink-900" onClick={() => setSidebarOpen(false)}>
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 space-y-1">
          {NAV_ITEMS.map(({ key, icon: Icon, label }) => (
            <button
              key={key}
              onClick={() => navigate(key)}
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-200 ${
                page === key
                  ? 'text-brand-600 bg-brand-50 font-semibold'
                  : 'text-ink-500 hover:text-ink-900 hover:bg-ink-100'
              }`}
            >
              <Icon size={20} />
              <span>{label}</span>
            </button>
          ))}
        </nav>

        <div className="mt-auto space-y-2 pt-6 border-t border-ink-200">
          <button
            onClick={handleResetAll}
            className="w-full bg-brand-500 text-white font-bold py-3 px-4 rounded-lg flex items-center justify-center gap-2 hover:bg-brand-600 transition-all active:scale-95"
          >
            <Plus size={18} />
            <span>新分析</span>
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="md:ml-64 flex-1 flex flex-col min-h-screen">
        <header className="flex justify-between items-center w-full px-6 py-4 sticky top-0 z-30 bg-ink-50/80 backdrop-blur-md border-b border-ink-200/60">
          <div className="flex items-center gap-3">
            <button className="md:hidden text-ink-500 hover:text-ink-900" onClick={() => setSidebarOpen(true)}>
              <Menu size={22} />
            </button>
            <span className="text-ink-400 font-medium text-sm">当前路径 /</span>
            <span className="text-ink-900 font-bold text-sm">{PAGE_TITLES[page]}</span>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-600 text-xs font-semibold">
              <Sparkles size={14} />
              <span>DeepSeek 驱动</span>
            </div>
            <div className="h-8 w-8 rounded-full overflow-hidden border-2 border-ink-200 bg-ink-200">
              <img
                src="https://api.dicebear.com/7.x/avataaars/svg?seed=Felix"
                alt="User"
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </header>

        <div className="flex-1 px-6 py-10 max-w-6xl mx-auto w-full">
          {page === 'lab' && (
            <Lab
              company={company}
              setCompany={setCompany}
              jd={jd}
              setJd={setJd}
              analysis={analysis}
              setAnalysis={setAnalysis}
              gapMap={gapMap}
              setGapMap={setGapMap}
              onHaveResult={handleHaveResult}
              onNavigate={navigate}
              hasSession={hasSession}
            />
          )}
          {page === 'jobs' && <Jobs setCompany={setCompany} setJd={setJd} onNavigate={navigate} />}
          {page === 'interview' && (
            <Interview company={company} jd={jd} resumeText={resumeText} hasSession={hasSession} onNavigate={navigate} />
          )}
          {page === 'intel' && <Intel company={company} setCompany={setCompany} jd={jd} onNavigate={navigate} />}
          {page === 'log' && (
            <Log hasSession={hasSession} company={company} analysis={analysis} onNavigate={navigate} />
          )}
          {page === 'growth' && <Growth gapMap={gapMap} company={company} onNavigate={navigate} />}
        </div>
      </main>
    </div>
  );
}
