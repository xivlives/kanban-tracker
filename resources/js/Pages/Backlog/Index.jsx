import { useState } from 'react';
import { router } from '@inertiajs/react';
import { ArrowRight, Inbox, Plus, SearchX } from 'lucide-react';
import { Avatar, Button, EmptyState, Priority, ProjectName, Tools } from '@/Components/ui';
import { TaskTitle, useTaskFilters } from '@/Components/TaskTable';
import useTaskDialogs from '@/Components/useTaskDialogs';
import SidebarLayout from '@/Layouts/SidebarLayout';
import { matchesTask } from '@/lib/tasks';

export default function Index({ tasks = [], labels = [], projects = [], users = [] }) {
    const { search, setSearch, query, clear, filters } = useTaskFilters(['label', 'project'], { labels, projects });
    const { create, open, dialogs } = useTaskDialogs({ projects, users, labels });
    const [starting, setStarting] = useState(null);
    const shown = tasks.filter((t) => matchesTask(t, query));
    const canCreate = projects.length > 0;

    const start = (task) => router.patch(route('tasks.updateStatus', task.id), { status: 'in-progress' }, {
        preserveScroll: true,
        onStart: () => setStarting(task.id),
        onFinish: () => setStarting(null),
    });

    return (
        <SidebarLayout
            title="Backlog"
            sub="Tasks waiting to start, from all your projects"
            actions={canCreate && <Button icon={Plus} onClick={() => create()}>Create task</Button>}
            fab={canCreate ? { label: 'Create task', onClick: () => create() } : undefined}
        >
            {tasks.length > 0 && (
                <Tools search={search} onSearch={setSearch} placeholder="Search backlog" filters={filters}>
                    <span className="ml-auto text-[13px] text-sub">{shown.length} {shown.length === 1 ? 'task' : 'tasks'}</span>
                </Tools>
            )}
            {!tasks.length && (
                <EmptyState icon={Inbox} title="Backlog is empty" text="New tasks wait here until someone starts them.">
                    {canCreate && <Button onClick={() => create()}>Create task</Button>}
                </EmptyState>
            )}
            {tasks.length > 0 && !shown.length && (
                <EmptyState icon={SearchX} title="No tasks found" text="Try fewer filters or a different search."><Button kind="stroke" onClick={clear}>Clear all</Button></EmptyState>
            )}
            {shown.length > 0 && (
                <>
                    <ul className="panel flex-none overflow-hidden">
                        {shown.map((t) => (
                            <li key={t.id} className="flex min-h-[54px] items-center gap-3.5 border-t border-hair py-2 pl-5 pr-4 text-sm first:border-t-0 max-sm:py-3 max-sm:pl-4 max-sm:pr-3">
                                <span className="w-[52px] flex-none text-[13px] font-medium text-sub max-sm:hidden">{t.task_key}</span>
                                <span className="flex min-w-0 flex-1 flex-col gap-1">
                                    <TaskTitle task={t} onOpen={open} wrap />
                                    <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-sub sm:hidden">
                                        <span className="font-medium">{t.task_key}</span>
                                        <ProjectName project={t.project} />
                                        <Priority value={t.priority} />
                                    </span>
                                </span>
                                <span className="w-[146px] flex-none text-[13px] text-sub max-lg:hidden"><ProjectName project={t.project} className="max-w-full" /></span>
                                <span className="w-[84px] flex-none max-sm:hidden"><Priority value={t.priority} /></span>
                                <span className="flex w-7 flex-none max-sm:hidden">{t.assigned_user && <Avatar name={t.assigned_user.name} size={28} />}</span>
                                <Button kind="stroke" disabled={starting === t.id} onClick={() => start(t)} aria-label={`Start ${t.title}`} className="h-8 flex-none px-3 max-sm:h-11 max-sm:w-11 max-sm:px-0">
                                    <span className="max-sm:hidden">Start</span><ArrowRight size={16} strokeWidth={1.8} aria-hidden />
                                </Button>
                            </li>
                        ))}
                    </ul>
                    <p className="text-[13px] text-sub">Start moves a task to In progress on its board.</p>
                </>
            )}
            {dialogs}
        </SidebarLayout>
    );
}
