import { useState } from 'react';
import { CircleDot, Flag, FolderKanban, Tag, User } from 'lucide-react';
import { Due, LabelBadge, MeetingMark, Person, Priority, ProjectName, StatusBadge } from '@/Components/ui';
import { fromMeeting, PRIORITIES, STATUSES } from '@/lib/tasks';

/** A task's title as a button, with the lime mark when it came from a meeting. */
export function TaskTitle({ task, onOpen, wrap }) {
    return (
        <span className="flex min-w-0 items-center gap-2">
            <button
                type="button"
                onClick={(e) => { e.stopPropagation(); onOpen(task); }}
                className={`min-w-0 rounded text-left font-medium hover:text-trac-800 ${wrap ? '' : 'truncate'}`}
            >
                {task.title}
            </button>
            {fromMeeting(task) && <MeetingMark title={task.source_ref?.meeting_title} />}
        </span>
    );
}

const COLUMNS = {
    key: ['Key', (t) => <span className="text-[13px] font-medium text-sub">{t.task_key}</span>],
    title: ['Task', (t, onOpen) => <TaskTitle task={t} onOpen={onOpen} />],
    project: ['Project', (t) => <ProjectName project={t.project} className="max-w-full" />],
    status: ['Status', (t) => <StatusBadge status={t.status} />],
    priority: ['Priority', (t) => <Priority value={t.priority} />],
    label: ['Label', (t) => <LabelBadge label={t.label} />],
    assignee: ['Assignee', (t) => <Person user={t.assigned_user} />],
    due: ['Due', (t) => <Due value={t.due_date} done={t.status === 'done'} />],
};

/** `columns` maps a column name to its width in percent. A row opens its task. */
export function TaskTable({ tasks, columns, minWidth = 720, caption, onOpen }) {
    const names = Object.keys(columns);
    return (
        <div className="panel flex-none overflow-x-auto">
            <table className="data-table" style={{ minWidth }}>
                <caption className="sr-only">{caption}</caption>
                <thead>
                    <tr>{names.map((n) => <th key={n} scope="col" style={{ width: `${columns[n]}%` }}>{COLUMNS[n][0]}</th>)}</tr>
                </thead>
                <tbody>
                    {tasks.map((task) => (
                        <tr key={task.id} className="is-link" onClick={() => onOpen(task)}>
                            {names.map((n, i) => (i
                                ? <td key={n}>{COLUMNS[n][1](task, onOpen)}</td>
                                : <th key={n} scope="row">{COLUMNS[n][1](task, onOpen)}</th>))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

export const FILTERS = {
    project: [FolderKanban, 'Project', ({ projects }) => projects.map((p) => ({ value: p.id, label: p.name }))],
    status: [CircleDot, 'Status', () => STATUSES.map((s) => ({ value: s.id, label: s.label }))],
    priority: [Flag, 'Priority', () => PRIORITIES.map((p) => ({ value: p.id, label: p.label }))],
    label: [Tag, 'Label', ({ labels }) => labels.map((l) => ({ value: l, label: l }))],
    assignee: [User, 'Assignee', ({ users }) => [{ value: 'none', label: 'Unassigned' }, ...users.map((u) => ({ value: u.id, label: u.name }))]],
};

/** Search and filter state for a list that is already on the page. */
export function useTaskFilters(names, lists) {
    const [search, setSearch] = useState('');
    const [values, setValues] = useState({});
    return {
        search,
        setSearch,
        query: { search, ...values },
        active: Boolean(search.trim()) || Object.values(values).some(Boolean),
        clear: () => { setSearch(''); setValues({}); },
        filters: names.map((name) => {
            const [icon, label, options] = FILTERS[name];
            return { icon, label, value: values[name] ?? '', onChange: (v) => setValues((old) => ({ ...old, [name]: v })), options: options(lists) };
        }),
    };
}
