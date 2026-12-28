import { useEffect, useState } from 'react';
import { router } from '@inertiajs/react';
import { DragDropContext, Draggable, Droppable } from '@hello-pangea/dnd';
import { Tag, User } from 'lucide-react';
import { ColumnHeader, TaskCard } from '@/Components/TaskCard';
import { cx, StatusDot } from '@/Components/ui';
import ProjectLayout from '@/Layouts/ProjectLayout';
import { matchesTask, STATUSES } from '@/lib/tasks';

const DONE_SHOWN = 4;

/** Moves a task to where it was dropped among the tasks on screen, keeping hidden ones in place. */
function place(columns, shown, { source, destination, draggableId }) {
    const id = Number(draggableId);
    const task = columns[source.droppableId].find((t) => t.id === id);
    const next = { ...columns, [source.droppableId]: columns[source.droppableId].filter((t) => t.id !== id) };
    const list = [...next[destination.droppableId]];
    const visible = shown[destination.droppableId].filter((t) => t.id !== id);
    const before = visible[destination.index];
    const after = visible[visible.length - 1];
    const at = before ? list.findIndex((t) => t.id === before.id) : after ? list.findIndex((t) => t.id === after.id) + 1 : list.length;
    list.splice(at, 0, { ...task, status: destination.droppableId });
    return { ...next, [destination.droppableId]: list };
}

function Column({ status, count, tasks, hidden, onMore, onAdd, onOpen, onPlay, phoneActive }) {
    return (
        <section aria-label={status.label} className={cx('min-h-0 min-w-0 flex-col gap-2 overflow-hidden rounded-[20px] bg-weak p-2 lg:flex', phoneActive ? 'flex' : 'hidden')}>
            <ColumnHeader status={status.id} count={count} onAdd={onAdd} />
            <Droppable droppableId={status.id}>
                {(drop, { isDraggingOver }) => (
                    // The tasks scroll inside their own column: a long list must not stretch the board.
                    <div ref={drop.innerRef} {...drop.droppableProps} className={cx('scrollbar-slim min-h-24 flex-1 overflow-y-auto overscroll-contain rounded-xl transition-colors', isDraggingOver && 'bg-trac-50 outline-dashed outline-[1.5px] -outline-offset-1 outline-trac')}>
                        {tasks.map((task, index) => (
                            <Draggable key={task.id} draggableId={String(task.id)} index={index}>
                                {(drag, { isDragging }) => (
                                    <div
                                        ref={drag.innerRef} {...drag.draggableProps} {...drag.dragHandleProps}
                                        onClick={() => onOpen(task)}
                                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onOpen(task); } }}
                                        className="cursor-pointer rounded-xl pb-2"
                                    >
                                        <TaskCard task={task} onPlay={onPlay} className={isDragging ? '-rotate-2 border-trac shadow-lift' : 'border-line shadow-xs hover:border-trac-200'} />
                                    </div>
                                )}
                            </Draggable>
                        ))}
                        {drop.placeholder}
                        {!tasks.length && !isDraggingOver && <p className="px-2 py-6 text-center text-[13px] text-sub">No tasks</p>}
                    </div>
                )}
            </Droppable>
            {hidden > 0 && <button type="button" onClick={onMore} className="h-9 rounded-[10px] text-sm font-medium text-sub hover:bg-hair hover:text-ink max-lg:h-11">Show {hidden} more</button>}
        </section>
    );
}

export default function Show({ tasks, users = [], labels = [] }) {
    const [columns, setColumns] = useState(tasks);
    const [search, setSearch] = useState('');
    const [assignee, setAssignee] = useState('');
    const [label, setLabel] = useState('');
    const [allDone, setAllDone] = useState(false);
    const [phoneColumn, setPhoneColumn] = useState('pending');
    useEffect(() => setColumns(tasks), [tasks]);

    const filtered = Object.fromEntries(STATUSES.map(({ id }) => [id, (columns[id] || []).filter((t) => matchesTask(t, { search, assignee, label }))]));
    const shown = { ...filtered, done: allDone ? filtered.done : filtered.done.slice(0, DONE_SHOWN) };

    const onDragEnd = (result) => {
        const { source, destination, draggableId } = result;
        if (!destination || (source.droppableId === destination.droppableId && source.index === destination.index)) return;
        const next = place(columns, shown, result);
        const undo = () => {
            setColumns(columns);
            window.dispatchEvent(new CustomEvent('trac:toast', { detail: { type: 'error', message: 'The task could not be moved. Try again.' } }));
        };
        const saveOrder = () => window.axios
            .post(route('tasks.reorder'), { tasks: next[destination.droppableId].map((t, i) => ({ id: t.id, sort_order: i })) })
            .then(() => router.reload({ only: ['tasks', 'project'] }))
            .catch(() => router.reload({ only: ['tasks', 'project'], onFinish: undo }));

        setColumns(next);
        if (source.droppableId === destination.droppableId) return saveOrder();
        // `only` skips the board refresh here: it follows once the new order is saved too.
        router.patch(route('tasks.updateStatus', draggableId), { status: destination.droppableId }, {
            preserveScroll: true, preserveState: true, only: ['flash'], onSuccess: saveOrder, onError: undo,
        });
    };

    const filters = [
        { icon: User, label: 'Assignee', value: assignee, onChange: setAssignee, options: [{ value: 'none', label: 'Unassigned' }, ...users.map((u) => ({ value: u.id, label: u.name }))] },
        { icon: Tag, label: 'Label', value: label, onChange: setLabel, options: labels.map((l) => ({ value: l, label: l })) },
    ];

    return (
        <ProjectLayout tab="board" fill tools={{ search, onSearch: setSearch, filters }}>
            {({ create, open, play }) => (
                <>
                    <div role="group" aria-label="Column" className="scrollbar-none -mx-4 flex flex-none gap-2 overflow-x-auto px-4 py-0.5 lg:hidden">
                        {STATUSES.map((s) => (
                            <button
                                key={s.id} type="button" aria-pressed={s.id === phoneColumn} onClick={() => setPhoneColumn(s.id)}
                                className={cx('inline-flex h-11 flex-none items-center gap-[7px] whitespace-nowrap rounded-[10px] border px-3 text-sm font-medium', s.id === phoneColumn ? 'border-trac bg-trac-50' : 'border-line bg-white')}
                            >
                                <StatusDot status={s.id} />{s.label}<span className="text-sub">{filtered[s.id].length}</span>
                            </button>
                        ))}
                    </div>
                    <DragDropContext onDragEnd={onDragEnd}>
                        <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[repeat(auto-fit,minmax(min(230px,100%),1fr))]">
                            {STATUSES.map((s) => (
                                <Column
                                    key={s.id} status={s} tasks={shown[s.id]} count={filtered[s.id].length} hidden={filtered[s.id].length - shown[s.id].length}
                                    onMore={() => setAllDone(true)} onAdd={() => create(s.id)} onOpen={open} onPlay={play} phoneActive={s.id === phoneColumn}
                                />
                            ))}
                        </div>
                    </DragDropContext>
                </>
            )}
        </ProjectLayout>
    );
}
