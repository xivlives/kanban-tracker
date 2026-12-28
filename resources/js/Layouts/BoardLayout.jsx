import { Head, Link, router, usePage } from '@inertiajs/react';
import { CalendarDays, ChartGantt, ChevronDown, Inbox, LayoutDashboard, List, Plus, SquareKanban, Target } from 'lucide-react';
import SidebarLayout from '@/Layouts/SidebarLayout';
import useTaskDialogs from '@/Components/useTaskDialogs';
import { Avatars, Button, cx, Tile, Tools } from '@/Components/ui';
import { projectColor } from '@/lib/tasks';

const TABS = [
    { id: 'summary', label: 'Summary', icon: LayoutDashboard, route: 'projects.summary' },
    { id: 'timeline', label: 'Timeline', icon: ChartGantt, route: 'projects.timeline' },
    { id: 'board', label: 'Board', icon: SquareKanban, route: 'projects.show' },
    { id: 'backlog', label: 'Backlog', icon: Inbox, route: 'projects.backlog' },
    { id: 'calendar', label: 'Calendar', icon: CalendarDays, route: 'projects.calendar' },
    { id: 'list', label: 'List', icon: List, route: 'projects.list' },
    { id: 'goals', label: 'Goals', icon: Target, route: 'projects.goals' },
];

/** On phones the seven tabs become one picker. */
function ViewPicker({ tab, project }) {
    const Icon = TABS.find((t) => t.id === tab).icon;
    return (
        <span className="btn btn-stroke relative h-11 font-medium focus-within:ring-[3px] focus-within:ring-trac-100">
            <Icon size={17} strokeWidth={1.8} aria-hidden />{TABS.find((t) => t.id === tab).label}<ChevronDown size={15} strokeWidth={1.8} aria-hidden />
            <select
                aria-label="Project view" value={tab}
                onChange={(e) => router.visit(route(TABS.find((t) => t.id === e.target.value).route, project.id))}
                className="absolute inset-0 h-full w-full appearance-none border-0 bg-none p-0 text-base text-ink opacity-0"
            >
                {TABS.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
        </span>
    );
}

/**
 * Header, tabs and task dialogs around every project view.
 * `tools` are the search and filters ({ search, onSearch, filters }); `children` receives { create, open, play }.
 */
export default function ProjectLayout({ tab, tools, bodyClass, fill = false, children }) {
    const { project, users = [], labels = [] } = usePage().props;
    const { create, open, play, dialogs } = useTaskDialogs({ project, users, labels });
    const label = TABS.find((t) => t.id === tab).label;
    const { tasks_count: total = 0, done_tasks_count: done = 0 } = project;

    const header = (
        <header className="flex-none border-b border-line px-8 pt-4 max-lg:sr-only">
            <div className="flex flex-wrap items-center gap-3">
                <Tile name={project.name} color={projectColor(project.id)} />
                <div className="min-w-0 flex-1 basis-60">
                    <h1 className="truncate text-xl font-semibold leading-[26px] tracking-tight">{project.name}</h1>
                    <p className="text-sm text-sub">{total ? `${done} of ${total} tasks done` : 'No tasks yet'}</p>
                </div>
                <span className="mr-1 max-lg:hidden"><Avatars people={users} size={32} /></span>
                <span className="max-lg:hidden"><Button icon={Plus} onClick={() => create()}>Create task</Button></span>
            </div>
            <nav aria-label="Project views" className="scrollbar-none mt-2.5 flex gap-6 overflow-x-auto max-lg:hidden">
                {TABS.map(({ id, label: name, icon: Icon, route: to }) => (
                    <Link
                        key={id} href={route(to, project.id)} aria-current={id === tab ? 'page' : undefined}
                        className={cx('inline-flex h-11 items-center gap-1.5 whitespace-nowrap text-sm font-medium -outline-offset-2', id === tab ? 'text-ink shadow-[inset_0_-2px_0_var(--trac-primary)]' : 'text-sub hover:text-ink')}
                    >
                        <Icon size={17} strokeWidth={1.8} aria-hidden className={id === tab ? 'text-trac-800' : undefined} />{name}
                    </Link>
                ))}
            </nav>
        </header>
    );

    return (
        <SidebarLayout title={project.name} header={header} bodyClass={cx('gap-4 lg:!pt-4', bodyClass)} fill={fill} fab={{ label: 'Create task', onClick: () => create() }}>
            <Head title={`${project.name}: ${label}`} />
            <div className="lg:hidden"><Tools lead={<ViewPicker tab={tab} project={project} />} {...tools} /></div>
            {tools && <div className="max-lg:hidden"><Tools {...tools} /></div>}
            {typeof children === 'function' ? children({ create, open, play }) : children}
            {dialogs}
        </SidebarLayout>
    );
}
