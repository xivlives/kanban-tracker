import { Flag, LayoutDashboard } from 'lucide-react';
import { Avatar, Button, EmptyState, Panel, Progress, StatusBadge, StatusDot } from '@/Components/ui';
import { TaskTitle } from '@/Components/TaskTable';
import ProjectLayout from '@/Layouts/ProjectLayout';
import { PRIORITIES, STATUSES } from '@/lib/tasks';

function Line({ label, value, max, color }) {
    return (
        <li className="grid h-9 grid-cols-[minmax(0,120px)_minmax(0,1fr)_28px] items-center gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2">{label}</span>
            <span aria-hidden="true" className="h-2 rounded-full bg-hair">
                <span className="block h-2 rounded-full" style={{ width: `${max ? (100 * value) / max : 0}%`, background: color }} />
            </span>
            <span className="text-right font-semibold tabular-nums">{value}</span>
        </li>
    );
}

export default function Summary({ stats, byStatus, byPriority, byAssignee, recent, late = 0 }) {
    const priorityMax = Math.max(1, ...Object.values(byPriority));
    const people = Object.entries(byAssignee).sort((a, b) => b[1] - a[1]);
    const peopleMax = Math.max(1, ...people.map(([, n]) => n));

    return (
        <ProjectLayout tab="summary">
            {({ create, open }) => (!stats.total ? (
                <EmptyState icon={LayoutDashboard} title="No tasks yet" text="Add the first task and this page will show how the project is going.">
                    <Button onClick={() => create()}>Create task</Button>
                </EmptyState>
            ) : (
                <>
                    <section aria-label="Progress" className="panel flex-none overflow-hidden">
                        <div className="flex flex-col gap-3.5 p-5">
                            <div className="flex items-end gap-3">
                                <span className="text-4xl font-semibold leading-10 tracking-tight tabular-nums">{stats.progress}%</span>
                                <span className="flex-1 text-sm leading-[26px] text-sub">{stats.done} of {stats.total} tasks done</span>
                                {late > 0 && <span className="text-sm font-medium leading-[26px] text-late">{late === 1 ? '1 task is late' : `${late} tasks are late`}</span>}
                            </div>
                            <Progress counts={byStatus} height={10} />
                        </div>
                        <dl className="grid grid-cols-2 gap-px border-t border-line bg-line sm:grid-cols-4">
                            {STATUSES.map((s) => (
                                <div key={s.id} className="flex flex-col gap-0.5 bg-white px-5 py-3.5">
                                    <dt className="flex items-center gap-2 text-[13px] text-sub"><StatusDot status={s.id} />{s.label}</dt>
                                    <dd className="text-2xl font-semibold leading-[30px] tabular-nums">{byStatus[s.id] ?? 0}</dd>
                                </div>
                            ))}
                        </dl>
                    </section>
                    <div className="grid flex-none gap-4 md:grid-cols-2">
                        <Panel title="Priority">
                            <ul>
                                {PRIORITIES.map((p) => (
                                    <Line key={p.id} value={byPriority[p.id] ?? 0} max={priorityMax} color={p.color} label={<><Flag size={14} strokeWidth={2.4} color={p.color} aria-hidden />{p.label}</>} />
                                ))}
                            </ul>
                        </Panel>
                        <Panel title="Assignee">
                            <ul>
                                {people.map(([name, n]) => (
                                    <Line key={name} value={n} max={peopleMax} color="var(--trac-primary)" label={<>{name !== 'Unassigned' && <Avatar name={name} />}<span className="truncate">{name}</span></>} />
                                ))}
                            </ul>
                        </Panel>
                    </div>
                    <Panel title="Recent activity" side="Last updated first" flush className="flex-none">
                        <ul>
                            {recent.map((t) => (
                                <li key={t.id} className="flex min-h-12 items-center gap-3 border-t border-hair px-5 text-sm">
                                    <span className="w-14 flex-none text-[13px] font-medium text-sub">{t.task_key}</span>
                                    <span className="min-w-0 flex-1"><TaskTitle task={t} onOpen={open} /></span>
                                    <span className="max-sm:hidden"><StatusBadge status={t.status} /></span>
                                    <span className="sm:hidden"><StatusDot status={t.status} /></span>
                                    <span className="w-6 flex-none">{t.assigned_user && <Avatar name={t.assigned_user.name} />}</span>
                                </li>
                            ))}
                        </ul>
                    </Panel>
                </>
            ))}
        </ProjectLayout>
    );
}
