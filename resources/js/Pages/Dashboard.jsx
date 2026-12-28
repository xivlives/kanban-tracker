import { useState } from 'react';
import { Link } from '@inertiajs/react';
import { ChartColumn, ChevronRight, Circle, CircleCheck, CircleUserRound, FolderKanban, Plus, SquareKanban } from 'lucide-react';
import CreateBoardModal from '@/Components/CreateBoardModal';
import CreateProjectModal from '@/Components/CreateProjectModal';
import WorkspaceInvitesBanner from '@/Components/WorkspaceInvitesBanner';
import useTaskDialogs from '@/Components/useTaskDialogs';
import { Avatars, Button, Due, EmptyState, IconButton, Progress, StatusDot, Tile } from '@/Components/ui';
import SidebarLayout from '@/Layouts/SidebarLayout';
import { boardColor, dayOf, STATUSES, today } from '@/lib/tasks';

const sum = (items, key) => items.reduce((n, item) => n + (item[key] || 0), 0);
const allBoards = (projects, unfiled) => [...projects.flatMap((p) => p.boards ?? []), ...unfiled];

function Stat({ icon: Icon, label, value, color }) {
    return (
        <div className="flex items-center gap-3.5 bg-white px-5 py-[18px] max-sm:px-3.5 max-sm:py-3">
            <span className="inline-flex h-10 w-10 flex-none items-center justify-center rounded-full border border-line max-sm:hidden" style={{ color }}><Icon size={19} strokeWidth={1.8} aria-hidden /></span>
            <div className="min-w-0">
                <dt className="text-[13px] leading-[18px] text-sub">{label}</dt>
                <dd className="text-2xl font-semibold leading-[30px] tracking-tight tabular-nums max-sm:text-[22px] max-sm:leading-7">{value}</dd>
            </div>
        </div>
    );
}

function BoardCard({ board, users }) {
    const total = board.tasks_count || 0;
    const counts = {
        pending: board.pending_tasks_count, 'in-progress': board.in_progress_tasks_count,
        'in-review': board.in_review_tasks_count, done: board.done_tasks_count,
    };
    const percent = total ? Math.round((counts.done / total) * 100) : 0;
    return (
        <Link href={route('boards.show', board.id)} className="panel flex flex-col gap-4 p-5 hover:border-trac-200 max-sm:gap-3 max-sm:p-3.5">
            <div className="flex items-center gap-3">
                <Tile name={board.name} color={boardColor(board.id)} />
                <div className="min-w-0 flex-1">
                    <h4 className="truncate text-base font-semibold leading-[22px] tracking-tight max-sm:text-[15px]">{board.name}</h4>
                    {board.description && <p className="truncate text-sm text-sub max-sm:hidden">{board.description}</p>}
                </div>
                <span className="max-sm:hidden"><Avatars people={users} /></span>
                <span className="text-sm font-semibold sm:hidden">{percent}%</span>
            </div>
            <div className="flex flex-col gap-2.5">
                <div className="flex justify-between text-[13px] text-sub max-sm:hidden">
                    <span>{total ? `${counts.done} of ${total} tasks done` : 'No tasks yet'}</span>
                    <span className="font-semibold text-ink">{percent}%</span>
                </div>
                <Progress counts={counts} />
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-sub max-sm:hidden">
                    {STATUSES.map((s) => <span key={s.id} className="inline-flex items-center gap-1.5 whitespace-nowrap"><StatusDot status={s.id} />{s.label} {counts[s.id] || 0}</span>)}
                </div>
            </div>
        </Link>
    );
}

/** One project and the boards inside it. */
function ProjectGroup({ project, users, onNewBoard }) {
    const boards = project.boards ?? [];
    return (
        <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2 border-b border-hair pb-2">
                <Link href={route('projects.show', project.id)} className="group inline-flex min-w-0 items-center gap-2">
                    <h3 className="truncate text-[15px] font-semibold tracking-tight group-hover:text-trac-800">{project.name}</h3>
                    <ChevronRight size={15} strokeWidth={2} aria-hidden className="flex-none text-mute group-hover:text-trac-800" />
                </Link>
                <span className="flex-1 text-[13px] text-sub">{boards.length} {boards.length === 1 ? 'board' : 'boards'}</span>
                <button type="button" onClick={() => onNewBoard(project)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[13px] font-medium text-trac-800 hover:bg-trac-50">
                    <Plus size={14} strokeWidth={2} aria-hidden />New board
                </button>
            </div>
            {boards.length
                ? boards.map((board) => <BoardCard key={board.id} board={board} users={users} />)
                : <p className="px-1 pb-1 text-sm text-sub">No boards in this project yet.</p>}
        </section>
    );
}

function Focus({ tasks, onOpen }) {
    const now = today();
    const day = (t) => (t.due_date ? dayOf(t.due_date) : '9999');
    const sorted = [...tasks].sort((a, b) => day(a).localeCompare(day(b)));
    const groups = [
        ['Overdue', sorted.filter((t) => day(t) < now)],
        ['Today', sorted.filter((t) => day(t) === now)],
        ['Later', sorted.filter((t) => day(t) > now)],
    ].filter(([, list]) => list.length);

    return (
        <section className="flex min-w-0 flex-col gap-3 lg:flex-[1_1_300px]">
            <h2 className="flex min-h-8 items-center text-base font-semibold max-sm:min-h-0">My focus</h2>
            <div className="panel overflow-hidden">
                {!groups.length && <p className="px-5 py-8 text-center text-sm text-sub">Tasks assigned to you appear here.</p>}
                {groups.map(([name, list], i) => (
                    <div key={name} className={i ? 'border-t border-line pb-1.5 pt-2.5' : 'pb-1.5 pt-2.5'}>
                        <h3 className="px-5 py-1 text-[13px] font-medium text-sub">{name} ({list.length})</h3>
                        <ul>
                            {list.map((task) => (
                                <li key={task.id}>
                                    <button type="button" onClick={() => onOpen(task)} className="flex w-full items-start gap-3 px-5 py-3 text-left -outline-offset-2 hover:bg-weak">
                                        <Circle size={18} strokeWidth={1.8} aria-hidden className="mt-px flex-none text-mute" />
                                        <span className="min-w-0 flex-1">
                                            <span className="block break-words text-sm font-medium">{task.title}</span>
                                            <span className="block truncate text-[13px] leading-[18px] text-sub">{[task.task_key, task.board?.name].filter(Boolean).join(' · ')}</span>
                                        </span>
                                        <Due value={task.due_date} relative empty={null} className="text-[13px] font-medium leading-5" />
                                    </button>
                                </li>
                            ))}
                        </ul>
                    </div>
                ))}
            </div>
        </section>
    );
}

export default function Dashboard({ projects = [], unfiled = [], myTasks = [], users = [], labels = [] }) {
    const [newProject, setNewProject] = useState(false);
    // A board is always made from a project, so the modal is handed the one you clicked.
    const [boardIn, setBoardIn] = useState(null);
    const boards = allBoards(projects, unfiled);
    const { open, dialogs } = useTaskDialogs({ boards, users, labels });
    const add = () => setNewProject(true);

    return (
        <SidebarLayout
            title="Dashboard" bodyClass="gap-6 max-sm:gap-4"
            actions={<><Button kind="stroke" icon={ChartColumn} href={route('reports.index')}>Reports</Button><Button icon={Plus} onClick={add}>New project</Button></>}
            phoneAction={<IconButton icon={Plus} label="New project" onClick={add} />}
        >
            <WorkspaceInvitesBanner />
            <dl aria-label="Totals" className="grid flex-none grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line shadow-xs max-sm:rounded-[14px] xl:grid-cols-4">
                <Stat icon={FolderKanban} label="Projects" value={projects.length} color="var(--trac-primary-800)" />
                <Stat icon={SquareKanban} label="Boards" value={boards.length} color="var(--trac-primary-600)" />
                <Stat icon={CircleCheck} label="Completed" value={sum(boards, 'done_tasks_count')} color="var(--trac-success)" />
                <Stat icon={CircleUserRound} label="My open tasks" value={myTasks.length} color="var(--trac-orange)" />
            </dl>
            {projects.length === 0 && unfiled.length === 0 ? (
                <EmptyState icon={FolderKanban} title="No projects yet" text="A project holds your boards — one per meeting, per sprint, or however you work."><Button icon={Plus} onClick={add}>New project</Button></EmptyState>
            ) : (
                <div className="flex flex-col-reverse gap-6 max-sm:gap-4 lg:flex-row lg:flex-wrap">
                    <div className="flex min-w-0 flex-col gap-6 max-sm:gap-5 lg:flex-[2_1_520px]">
                        <div className="flex min-h-8 items-center justify-between max-sm:min-h-0">
                            <h2 className="text-base font-semibold">Your work</h2>
                            <span className="text-sm text-sub max-sm:hidden">{sum(boards, 'tasks_count')} tasks in {boards.length} {boards.length === 1 ? 'board' : 'boards'}</span>
                        </div>
                        {projects.map((project) => <ProjectGroup key={project.id} project={project} users={users} onNewBoard={setBoardIn} />)}
                        {unfiled.length > 0 && (
                            <section className="flex flex-col gap-3">
                                <div className="flex flex-wrap items-center gap-2 border-b border-hair pb-2">
                                    <h3 className="text-[15px] font-semibold italic tracking-tight text-sub">Unfiled</h3>
                                    <span className="flex-1 text-[13px] text-sub">Boards not yet in a project</span>
                                </div>
                                {unfiled.map((board) => <BoardCard key={board.id} board={board} users={users} />)}
                            </section>
                        )}
                    </div>
                    <Focus tasks={myTasks} onOpen={open} />
                </div>
            )}
            {dialogs}
            <CreateProjectModal show={newProject} onClose={() => setNewProject(false)} />
            {/* Keyed so the form picks up the project you clicked, not the first one. */}
            <CreateBoardModal key={boardIn?.id ?? 'none'} show={!!boardIn} project={boardIn} onClose={() => setBoardIn(null)} />
        </SidebarLayout>
    );
}
