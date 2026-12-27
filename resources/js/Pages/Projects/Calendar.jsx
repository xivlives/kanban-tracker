import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Avatar, Button, cx, FilterSelect, IconButton, StatusDot } from '@/Components/ui';
import { useTaskFilters } from '@/Components/TaskTable';
import ProjectLayout from '@/Layouts/ProjectLayout';
import { addDays, dayOf, isoDay, longDay, matchesTask, shortDay, statusOf, toDate, today } from '@/lib/tasks';

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SHOWN = 3;

/** Whole weeks, Monday first, covering the month that `month` ("2026-12-01") starts. */
function weeks(month) {
    const first = toDate(month);
    const lead = (first.getDay() + 6) % 7;
    const length = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    return Array.from({ length: Math.ceil((lead + length) / 7) * 7 }, (_, i) => addDays(month, i - lead));
}

export default function Calendar({ tasks, users = [], labels = [] }) {
    const now = today();
    const thisMonth = `${now.slice(0, 7)}-01`;
    const [month, setMonth] = useState(thisMonth);
    const [openDays, setOpenDays] = useState([]);
    const { query, filters: [assignee] } = useTaskFilters(['assignee'], { users, labels });
    const move = (n) => { const d = toDate(month); setMonth(isoDay(new Date(d.getFullYear(), d.getMonth() + n, 1))); };

    const shown = tasks.filter((t) => matchesTask(t, query));
    const byDay = {};
    shown.forEach((t) => (byDay[dayOf(t.due_date) ?? 'none'] ??= []).push(t));
    const undated = byDay.none ?? [];

    return (
        <ProjectLayout tab="calendar">
            {({ open }) => (
                <>
                    <div className="flex flex-wrap items-center gap-2.5">
                        <h2 aria-live="polite" className="text-lg font-semibold tracking-tight max-sm:w-full">{toDate(month).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}</h2>
                        <IconButton icon={ChevronLeft} label="Previous month" onClick={() => move(-1)} />
                        <IconButton icon={ChevronRight} label="Next month" onClick={() => move(1)} />
                        <Button kind="stroke" className="h-9 max-sm:h-11" onClick={() => setMonth(thisMonth)}>Today</Button>
                        <span className="flex-1" />
                        <FilterSelect {...assignee} />
                    </div>
                    <div className="flex flex-wrap gap-5">
                        <div className="relative min-w-0 flex-[4_1_640px] self-start overflow-x-auto rounded-2xl border border-line shadow-xs max-sm:basis-full">
                            <div role="table" aria-label="Tasks by due date" className="grid min-w-[640px] grid-cols-7 gap-px bg-line">
                                <div role="row" className="contents">
                                    {WEEK.map((d) => <span key={d} role="columnheader" className="bg-weak px-2.5 py-2 text-[13px] font-medium text-sub">{d}</span>)}
                                </div>
                                {Array.from({ length: weeks(month).length / 7 }, (_, w) => (
                                    <div key={w} role="row" className="contents">
                                        {weeks(month).slice(w * 7, w * 7 + 7).map((day) => {
                                            const out = day.slice(0, 7) !== month.slice(0, 7);
                                            const list = byDay[day] ?? [];
                                            const all = openDays.includes(day) || list.length <= SHOWN + 1;
                                            return (
                                                <div key={day} role="cell" className={cx('flex min-h-28 min-w-0 flex-col gap-1 p-2', out ? 'bg-[#FBFCFD]' : 'bg-white')}>
                                                    <span
                                                        aria-current={day === now ? 'date' : undefined}
                                                        className={cx('flex h-6 min-w-6 items-center justify-center self-start whitespace-nowrap rounded-[7px] px-1 text-[13px] font-semibold', day === now ? 'bg-trac text-trac-950' : out && 'text-sub')}
                                                    >
                                                        <span aria-hidden="true">{out && day.endsWith('-01') ? shortDay(day) : Number(day.slice(8))}</span>
                                                        <span className="sr-only">{longDay(day)}</span>
                                                    </span>
                                                    {(all ? list : list.slice(0, SHOWN)).map((t) => (
                                                        <button
                                                            key={t.id} type="button" onClick={() => open(t)} title={t.title}
                                                            aria-label={`${t.title}, ${statusOf(t.status).label}`}
                                                            className={cx('flex h-6 flex-none items-center gap-1.5 rounded-md px-1.5 text-left text-xs font-medium hover:brightness-95', t.status === 'done' && 'text-sub')}
                                                            style={{ background: day < now && t.status !== 'done' ? 'oklch(95% 0.03 25)' : '#F5F7FA' }}
                                                        >
                                                            <StatusDot status={t.status} size={7} /><span className="truncate">{t.title}</span>
                                                        </button>
                                                    ))}
                                                    {!all && <button type="button" onClick={() => setOpenDays([...openDays, day])} className="h-6 rounded-md px-1.5 text-left text-xs font-medium text-trac-800 hover:bg-weak">{list.length - SHOWN} more</button>}
                                                </div>
                                            );
                                        })}
                                    </div>
                                ))}
                            </div>
                        </div>
                        {undated.length > 0 && (
                            <section className="flex min-w-0 flex-[1_1_200px] flex-col gap-2.5">
                                <h2 className="text-[15px] font-semibold">No due date ({undated.length})</h2>
                                <p className="text-[13px] text-sub">Open a task to give it a date.</p>
                                {undated.map((t) => (
                                    <button key={t.id} type="button" onClick={() => open(t)} className="flex flex-col gap-1 rounded-xl border border-line p-3 text-left text-sm font-medium hover:border-trac-200">
                                        {t.title}
                                        <span className="flex w-full items-center justify-between text-[13px] text-sub">{t.task_key}{t.assigned_user && <Avatar name={t.assigned_user.name} />}</span>
                                    </button>
                                ))}
                            </section>
                        )}
                    </div>
                </>
            )}
        </ProjectLayout>
    );
}
