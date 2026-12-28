import { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { CalendarDays, ChartGantt, ChevronDown, ChevronRight, Inbox, LayoutDashboard, List, Plus, Settings2, SquareKanban, Target } from 'lucide-react';
import SidebarLayout from '@/Layouts/SidebarLayout';
import BoardSettingsModal from '@/Components/BoardSettingsModal';
import useTaskDialogs from '@/Components/useTaskDialogs';
import { Avatars, Button, cx, IconButton, Tile, Tools } from '@/Components/ui';
import { boardColor } from '@/lib/tasks';

const TABS = [
    { id: 'summary', label: 'Summary', icon: LayoutDashboard, route: 'boards.summary' },
    { id: 'timeline', label: 'Timeline', icon: ChartGantt, route: 'boards.timeline' },
    { id: 'board', label: 'Board', icon: SquareKanban, route: 'boards.show' },
    { id: 'backlog', label: 'Backlog', icon: Inbox, route: 'boards.backlog' },
    { id: 'calendar', label: 'Calendar', icon: CalendarDays, route: 'boards.calendar' },
    { id: 'list', label: 'List', icon: List, route: 'boards.list' },
    { id: 'goals', label: 'Goals', icon: Target, route: 'boards.goals' },
];

/** On phones the seven tabs become one picker. */
function ViewPicker({ tab, board }) {
    const Icon = TABS.find((t) => t.id === tab).icon;
    return (
        <span className="btn btn-stroke relative h-11 font-medium focus-within:ring-[3px] focus-within:ring-trac-100">
            <Icon size={17} strokeWidth={1.8} aria-hidden />{TABS.find((t) => t.id === tab).label}<ChevronDown size={15} strokeWidth={1.8} aria-hidden />
            <select
                aria-label="Board view" value={tab}
                onChange={(e) => router.visit(route(TABS.find((t) => t.id === e.target.value).route, board.id))}
                className="absolute inset-0 h-full w-full appearance-none border-0 bg-none p-0 text-base text-ink opacity-0"
            >
                {TABS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
        </span>
    );
}

/**
 * Header, tabs and task dialogs around every board view.
 * `tools` are the search and filters ({ search, onSearch, filters }); `children` receives { create, open, play }.
 */
export default function BoardLayout({ tab, tools, bodyClass, fill = false, children }) {
    const { board, project, projects = [], users = [], labels = [] } = usePage().props;
    const { create, open, play, dialogs } = useTaskDialogs({ board, users, labels });
    const [settings, setSettings] = useState(false);
    const label = TABS.find((t) => t.id === tab).label;
    const { tasks_count: total = 0, done_tasks_count: done = 0 } = board;

    const header = (
        <header className="flex-none border-b border-line px-8 pt-3 max-lg:sr-only">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 pb-1.5 text-[13px] text-sub">
                <Link href={route('projects.index')} className="hover:text-ink">Projects</Link>
                <ChevronRight size={13} strokeWidth={1.8} aria-hidden className="text-mute" />
                {project
                    ? <Link href={route('projects.show', project.id)} className="truncate hover:text-ink">{project.name}</Link>
                    : <span className="truncate italic">Unfiled</span>}
            </nav>
            <div className="flex flex-wrap items-center gap-3">
                <Tile name={board.name} color={boardColor(board.id)} />
                <div className="min-w-0 flex-1 basis-60">
                    <h1 className="truncate text-xl font-semibold leading-[26px] tracking-tight">{board.name}</h1>
                    <p className="text-sm text-sub">{total ? `${done} of ${total} tasks done` : 'No tasks yet'}</p>
                </div>
                <span className="mr-1 max-lg:hidden"><Avatars people={users} size={32} /></span>
                <span className="max-lg:hidden"><IconButton icon={Settings2} label="Board settings" onClick={() => setSettings(true)} className="btn btn-stroke h-9 w-9" /></span>
                <span className="max-lg:hidden"><Button icon={Plus} onClick={() => create()}>Create task</Button></span>
            </div>
            <nav aria-label="Board views" className="scrollbar-none mt-2.5 flex gap-6 overflow-x-auto max-lg:hidden">
                {TABS.map(({ id, label: name, icon: Icon, route: to }) => (
                    <Link
                        key={id} href={route(to, board.id)} aria-current={id === tab ? 'page' : undefined}
                        className={cx('inline-flex h-11 items-center gap-1.5 whitespace-nowrap text-sm font-medium -outline-offset-2', id === tab ? 'text-ink shadow-[inset_0_-2px_0_var(--trac-primary)]' : 'text-sub hover:text-ink')}
                    >
                        <Icon size={17} strokeWidth={1.8} aria-hidden className={id === tab ? 'text-trac-800' : undefined} />{name}
                    </Link>
                ))}
            </nav>
        </header>
    );

    return (
        <SidebarLayout title={board.name} header={header} bodyClass={cx('gap-4 lg:!pt-4', bodyClass)} fill={fill} fab={{ label: 'Create task', onClick: () => create() }}>
            <Head title={`${board.name}: ${label}`} />
            <div className="lg:hidden"><Tools lead={<ViewPicker tab={tab} board={board} />} {...tools} /></div>
            {tools && <div className="max-lg:hidden"><Tools {...tools} /></div>}
            {typeof children === 'function' ? children({ create, open, play }) : children}
            {dialogs}
            {settings && <BoardSettingsModal show board={board} projects={projects} onClose={() => setSettings(false)} />}
        </SidebarLayout>
    );
}
