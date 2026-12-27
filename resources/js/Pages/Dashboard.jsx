import { useState } from 'react';
import { Head, Link } from '@inertiajs/react';
import { ChartColumn, Circle, CircleCheck, CircleUserRound, FolderKanban, ListChecks, Plus } from 'lucide-react';
import CreateProjectModal from '@/Components/CreateProjectModal';
import WorkspaceInvitesBanner from '@/Components/WorkspaceInvitesBanner';
import useTaskDialogs from '@/Components/useTaskDialogs';
import { Avatars, Button, Due, EmptyState, IconButton, Progress, StatusDot, Tile } from '@/Components/ui';
import SidebarLayout from '@/Layouts/SidebarLayout';
import { dayOf, projectColor, STATUSES, today } from '@/lib/tasks';

const sum = (items, key) => items.reduce((n, item) => n + (item[key] || 0), 0);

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

function BoardCard({ project, users }) {
    const total = project.tasks_count || 0;
    const counts = {
        pending: project.pending_tasks_count, 'in-progress': project.in_progress_tasks_count,
        'in-review': project.in_review_tasks_count, done: project.done_tasks_count,
    };
    const percent = total ? Math.round((counts.done / total) * 100) : 0;
    return (
        <Link href={route('projects.show', project.id)} className="panel flex flex-col gap-4 p-5 hover:border-trac-200 max-sm:gap-3 max-sm:p-3.5">
            <div className="flex items-center gap-3">
                <Tile name={project.name} color={projectColor(project.id)} />
                <div className="min-w-0 flex-1">
                    <h3 className="truncate text-base font-semibold leading-[22px] tracking-tight max-sm:text-[15px]">{project.name}</h3>
                    {project.description && <p className="truncate text-sm text-sub max-sm:hidden">{project.description}</p>}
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
                                            <span className="block truncate text-[13px] leading-[18px] text-sub">{[task.task_key, task.project?.name].filter(Boolean).join(' · ')}</span>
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

export default function Dashboard({ projects = [], myTasks = [], users = [], labels = [] }) {
    const [newProject, setNewProject] = useState(false);
    const { open, dialogs } = useTaskDialogs({ projects, users, labels });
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
                <Stat icon={ListChecks} label="Total tasks" value={sum(projects, 'tasks_count')} />
                <Stat icon={CircleCheck} label="Completed" value={sum(projects, 'done_tasks_count')} color="oklch(48% 0.13 150)" />
                <Stat icon={CircleUserRound} label="My open tasks" value={myTasks.length} color="oklch(55% 0.15 55)" />
            </dl>
            {projects.length === 0 ? (
                <EmptyState icon={FolderKanban} title="No projects yet" text="Create a project to start adding tasks."><Button icon={Plus} onClick={add}>New project</Button></EmptyState>
            ) : (
                <div className="flex flex-col-reverse gap-6 max-sm:gap-4 lg:flex-row lg:flex-wrap">
                    <section className="flex min-w-0 flex-col gap-3 lg:flex-[2_1_520px]">
                        <div className="flex min-h-8 items-center justify-between max-sm:min-h-0">
                            <h2 className="text-base font-semibold">Your boards</h2>
                            <span className="text-sm text-sub max-sm:hidden">{projects.length} {projects.length === 1 ? 'project' : 'projects'}</span>
                        </div>
                        {projects.map((project) => <BoardCard key={project.id} project={project} users={users} />)}
                    </section>
                    <Focus tasks={myTasks} onOpen={open} />
                </div>
            )}
            {dialogs}
            <CreateProjectModal show={newProject} onClose={() => setNewProject(false)} />
        </SidebarLayout>
    );
}
