import { useEffect, useRef, useState } from 'react';
import { router } from '@inertiajs/react';
import { CircleDot, Plus, SearchX } from 'lucide-react';
import { Button, EmptyState, Tools } from '@/Components/ui';
import { FILTERS, TaskTable } from '@/Components/TaskTable';
import useTaskDialogs from '@/Components/useTaskDialogs';
import SidebarLayout from '@/Layouts/SidebarLayout';

// Filter name on screen, and the query parameter the server reads.
const PARAMS = { status: 'status', label: 'label', priority: 'priority', project: 'project_id', assignee: 'assigned_to' };
const COLUMNS = { key: 8, title: 30, project: 16, status: 12, priority: 10, label: 12, assignee: 12 };

export default function Index({ tasks, labels = [], projects = [], users = [], filters = {} }) {
    const [values, setValues] = useState(() => ({
        search: filters.search ?? '',
        ...Object.fromEntries(Object.values(PARAMS).map((p) => [p, filters[p] ?? ''])),
    }));
    const { create, open, dialogs } = useTaskDialogs({ projects, users, labels });
    const timer = useRef();
    const latest = useRef(values);
    useEffect(() => () => clearTimeout(timer.current), []);

    const change = (part, wait = 0) => {
        latest.current = { ...latest.current, ...part };
        setValues(latest.current);
        clearTimeout(timer.current);
        // Clearing several filters at once ends in a single request.
        timer.current = setTimeout(() => {
            const params = Object.fromEntries(Object.entries(latest.current).filter(([, v]) => String(v).trim() !== ''));
            router.get(route('issues.index'), params, { preserveState: true, preserveScroll: true, replace: true });
        }, wait);
    };
    const clearAll = () => change(Object.fromEntries(Object.keys(values).map((k) => [k, ''])));

    const canCreate = projects.length > 0;
    const filtering = Object.values(values).some((v) => String(v).trim() !== '');
    const page = (label, href) => (href
        ? <Button kind="stroke" href={href} preserveState preserveScroll>{label}</Button>
        : <Button kind="stroke" disabled>{label}</Button>);

    return (
        <SidebarLayout
            title="Issues"
            sub="Every task in the workspace"
            actions={canCreate && <Button icon={Plus} onClick={() => create()}>Create task</Button>}
            fab={canCreate ? { label: 'Create task', onClick: () => create() } : undefined}
        >
            {(tasks.total > 0 || filtering) && (
                <Tools
                    search={values.search}
                    onSearch={(search) => change({ search }, 300)}
                    placeholder="Search issues"
                    filters={Object.entries(PARAMS).map(([name, param]) => {
                        const [icon, label, options] = FILTERS[name];
                        return { icon, label, value: values[param], onChange: (v) => change({ [param]: v }), options: options({ labels, projects, users }) };
                    })}
                />
            )}
            {tasks.data.length > 0 ? (
                <>
                    <TaskTable tasks={tasks.data} columns={COLUMNS} minWidth={960} caption="All tasks" onOpen={open} />
                    <div className="flex flex-wrap items-center gap-2.5">
                        <span className="flex-1 basis-48 text-[13px] text-sub">Showing {tasks.from} to {tasks.to} of {tasks.total} {tasks.total === 1 ? 'issue' : 'issues'}</span>
                        {tasks.last_page > 1 && <>{page('Previous', tasks.prev_page_url)}{page('Next', tasks.next_page_url)}</>}
                    </div>
                </>
            ) : filtering ? (
                <EmptyState icon={SearchX} title="No issues found" text="Try fewer filters or a different search."><Button kind="stroke" onClick={clearAll}>Clear all</Button></EmptyState>
            ) : (
                <EmptyState icon={CircleDot} title="No issues yet" text="Every task in your workspace is listed here.">{canCreate && <Button onClick={() => create()}>Create task</Button>}</EmptyState>
            )}
            {dialogs}
        </SidebarLayout>
    );
}
