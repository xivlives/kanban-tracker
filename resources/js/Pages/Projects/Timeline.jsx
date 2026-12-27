import { useState } from 'react';
import { CalendarRange, ChevronLeft, ChevronRight } from 'lucide-react';
import { Avatar, Button, cx, EmptyState, IconButton, StatusDot } from '@/Components/ui';
import ProjectLayout from '@/Layouts/ProjectLayout';
import { addDays, dayOf, daysBetween, isoDay, shortDay, statusOf, STATUSES, toDate, today } from '@/lib/tasks';

const DAYS = 24;
const GRID = { display: 'grid', gridTemplateColumns: `repeat(${DAYS}, minmax(0, 1fr))` };
const COLS = 'grid grid-cols-[minmax(130px,280px)_minmax(560px,1fr)]';
const weekend = (day) => [0, 6].includes(toDate(day).getDay());

/** The Monday of last week, so there is some past on screen and more of what is next. */
const firstDay = () => {
    const now = today();
    return addDays(now, -((toDate(now).getDay() + 6) % 7) - 7);
};

function months(days) {
    const out = [];
    days.forEach((day, i) => {
        const name = toDate(day).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
        if (out.at(-1)?.name === name) out.at(-1).span += 1;
        else out.push({ name, span: 1, start: i });
    });
    return out;
}

export default function Timeline({ project, tasks }) {
    const [start, setStart] = useState(firstDay);
    const now = today();
    const end = addDays(start, DAYS - 1);
    const days = Array.from({ length: DAYS }, (_, i) => addDays(start, i));

    const dated = tasks.filter((t) => t.due_date).map((t) => {
        const due = dayOf(t.due_date);
        const added = isoDay(new Date(t.created_at));
        return { task: t, due, from: added < due ? added : due };
    });
    const rows = dated.filter((r) => r.due >= start && r.from <= end);
    const undated = tasks.length - dated.length;

    return (
        <ProjectLayout tab="timeline">
            {({ open }) => (!dated.length ? (
                <EmptyState icon={CalendarRange} title="Nothing is scheduled" text="Give tasks a due date to see them on the calendar and timeline.">
                    <Button kind="stroke" href={route('projects.show', project.id)}>Open the board</Button>
                </EmptyState>
            ) : (
                <>
                    <div className="flex flex-wrap items-center gap-2.5">
                        <Button kind="stroke" className="h-9 max-sm:h-11" onClick={() => setStart(firstDay())}>Today</Button>
                        <IconButton icon={ChevronLeft} label="Earlier" onClick={() => setStart(addDays(start, -7))} />
                        <IconButton icon={ChevronRight} label="Later" onClick={() => setStart(addDays(start, 7))} />
                        <h2 aria-live="polite" className="flex-1 whitespace-nowrap text-[15px] font-semibold">{shortDay(start)} to {shortDay(end)}</h2>
                        <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-sub">
                            {STATUSES.map((s) => <li key={s.id} className="flex items-center gap-1.5"><StatusDot status={s.id} />{s.label}</li>)}
                        </ul>
                    </div>
                    <div className="panel flex-none overflow-x-auto">
                        <div className="min-w-[700px]">
                            <div className={COLS}>
                                <div className="flex items-end border-r border-line px-4 pb-3 text-[13px] font-medium text-sub">Task</div>
                                <div aria-hidden="true">
                                    <div style={GRID} className="h-[30px] border-b border-hair text-[13px] font-semibold">
                                        {months(days).map((m) => (
                                            <span key={m.name} style={{ gridColumn: `span ${m.span}` }} className={cx('truncate px-2.5 py-1.5', m.start > 0 && 'border-l border-line')}>{m.span > 3 ? m.name : ''}</span>
                                        ))}
                                    </div>
                                    <div style={GRID} className="h-11">
                                        {days.map((day) => (
                                            <span key={day} className={cx('flex flex-col items-center justify-center text-xs', weekend(day) && 'bg-weak', day === now ? 'text-ink' : 'text-sub')}>
                                                <span>{'SMTWTFS'[toDate(day).getDay()]}</span>
                                                <span className={cx('font-semibold', day === now && 'min-w-[22px] rounded-md bg-trac text-center text-trac-950')}>{toDate(day).getDate()}</span>
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            </div>
                            {!rows.length && <p className="border-t border-hair px-4 py-10 text-center text-sm text-sub">No tasks are due around these dates.</p>}
                            {rows.map(({ task, from, due }) => {
                                const a = Math.max(0, daysBetween(start, from));
                                const b = Math.min(DAYS - 1, daysBetween(start, due));
                                const late = due < now && task.status !== 'done';
                                return (
                                    <div key={task.id} className={cx(COLS, 'border-t border-hair')}>
                                        <div className="flex h-[52px] min-w-0 items-center gap-2.5 border-r border-line px-4 text-sm">
                                            <span className="w-[50px] flex-none text-[13px] font-medium text-sub max-sm:hidden">{task.task_key}</span>
                                            <span className="truncate font-medium" title={task.title}>{task.title}</span>
                                        </div>
                                        <div style={GRID} className="h-[52px]">
                                            {days.map((day, i) => (day === now || weekend(day)) && (
                                                <span key={day} aria-hidden="true" style={{ gridRow: 1, gridColumn: i + 1 }} className={cx('relative', weekend(day) && 'bg-weak')}>
                                                    {day === now && <span className="absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-trac" />}
                                                </span>
                                            ))}
                                            <button
                                                type="button" onClick={() => open(task)}
                                                aria-label={`${task.title}, ${statusOf(task.status).label}, due ${shortDay(due)}${late ? ', late' : ''}`}
                                                style={{ gridRow: 1, gridColumn: `${a + 1} / ${b + 2}`, background: statusOf(task.status).bar }}
                                                className={cx('relative flex h-8 min-w-8 items-center gap-2 self-center whitespace-nowrap rounded-[9px] border px-1 text-[13px] font-medium hover:brightness-95', late ? 'border-late' : 'border-black/10', b - a < 3 && 'justify-center')}
                                            >
                                                {task.assigned_user && <Avatar name={task.assigned_user.name} size={22} ring="transparent" />}
                                                {b - a >= 3 && <span className="truncate pr-1">{shortDay(due)}{late && ', late'}</span>}
                                            </button>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                    <p className="text-sm text-sub">
                        Each bar runs from the day a task was added to its due date.
                        {undated > 0 && ` ${undated === 1 ? '1 task has' : `${undated} tasks have`} no due date.`}
                    </p>
                </>
            ))}
        </ProjectLayout>
    );
}
