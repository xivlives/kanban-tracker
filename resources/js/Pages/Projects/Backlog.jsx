import { Inbox, SearchX } from 'lucide-react';
import { Avatar, Button, Due, EmptyState, Panel, Priority, StatusBadge } from '@/Components/ui';
import { TaskTitle, useTaskFilters } from '@/Components/TaskTable';
import ProjectLayout from '@/Layouts/ProjectLayout';
import { matchesTask, priorityRank } from '@/lib/tasks';

export default function Backlog({ tasks, users = [], labels = [] }) {
    const { search, setSearch, query, clear, filters } = useTaskFilters(['priority', 'assignee'], { users, labels });
    const sorted = [...tasks].sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority));
    const shown = sorted.filter((t) => matchesTask(t, query));

    return (
        <ProjectLayout tab="backlog" tools={{ search, onSearch: setSearch, placeholder: 'Search this backlog', filters }}>
            {({ create, open }) => {
                if (!tasks.length) return <EmptyState icon={Inbox} title="Backlog is empty" text="Tasks that are not done yet are listed here."><Button onClick={() => create()}>Create task</Button></EmptyState>;
                if (!shown.length) return <EmptyState icon={SearchX} title="No tasks found" text="Try fewer filters or a different search."><Button kind="stroke" onClick={clear}>Clear all</Button></EmptyState>;
                return (
                    <Panel title="Backlog" side={`${shown.length} open ${shown.length === 1 ? 'task' : 'tasks'}, most urgent first`} flush className="flex-none">
                        <ol>
                            {shown.map((t) => (
                                <li key={t.id} className="flex min-h-[54px] flex-wrap items-center gap-x-3.5 gap-y-1.5 border-t border-hair px-5 py-2 text-sm max-sm:py-3">
                                    <span className="w-[52px] flex-none text-[13px] font-medium text-sub max-sm:order-1">{t.task_key}</span>
                                    <span className="min-w-0 flex-[1_1_240px] max-sm:basis-full"><TaskTitle task={t} onOpen={open} wrap /></span>
                                    <span className="flex-none sm:w-[84px] max-sm:order-1"><Priority value={t.priority} /></span>
                                    <span className="flex-none sm:w-[104px] max-sm:order-1"><StatusBadge status={t.status} /></span>
                                    <span className="flex-none text-[13px] sm:w-[92px] max-sm:order-1"><Due value={t.due_date} /></span>
                                    <span className="w-6 flex-none max-sm:hidden">{t.assigned_user && <Avatar name={t.assigned_user.name} />}</span>
                                </li>
                            ))}
                        </ol>
                    </Panel>
                );
            }}
        </ProjectLayout>
    );
}
