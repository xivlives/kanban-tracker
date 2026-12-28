import { useState } from 'react';
import { List as ListIcon, SearchX } from 'lucide-react';
import { Button, EmptyState } from '@/Components/ui';
import { TaskTable, useTaskFilters } from '@/Components/TaskTable';
import ProjectLayout from '@/Layouts/ProjectLayout';
import { matchesTask } from '@/lib/tasks';

const PAGE = 25;
const COLUMNS = { key: 9, title: 38, status: 14, priority: 12, assignee: 14, due: 13 };

export default function List({ tasks, users = [], labels = [] }) {
    const { search, setSearch, query, clear, filters } = useTaskFilters(['status', 'priority', 'assignee'], { users, labels });
    const [limit, setLimit] = useState(PAGE);
    const found = tasks.filter((t) => matchesTask(t, query));
    const left = found.length - limit;
    const count = <span className="ml-auto text-sm text-sub" aria-live="polite">{found.length} {found.length === 1 ? 'task' : 'tasks'}</span>;

    return (
        <ProjectLayout tab="list" tools={{ search, onSearch: setSearch, filters, children: count }}>
            {({ create, open }) => {
                if (!tasks.length) return <EmptyState icon={ListIcon} title="No tasks yet" text="Every task in this project is listed here."><Button onClick={() => create()}>Create task</Button></EmptyState>;
                if (!found.length) return <EmptyState icon={SearchX} title="No tasks found" text="Try fewer filters or a different search."><Button kind="stroke" onClick={clear}>Clear all</Button></EmptyState>;
                return (
                    <>
                        <TaskTable tasks={found.slice(0, limit)} columns={COLUMNS} minWidth={820} caption="Tasks in this project" onOpen={open} />
                        {left > 0 && <button type="button" onClick={() => setLimit(limit + PAGE)} className="h-9 self-center rounded-[10px] px-3.5 text-sm font-semibold text-trac-800 hover:bg-trac-50 max-sm:h-11">Show {Math.min(left, PAGE)} more</button>}
                    </>
                );
            }}
        </ProjectLayout>
    );
}
