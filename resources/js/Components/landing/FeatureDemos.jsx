import { animate, LayoutGroup, motion, Reorder, useDragControls, useInView, useMotionValue, useReducedMotion } from 'motion/react';
import { ArrowDown, GripVertical } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ColumnHeader, TaskCard } from '@/Components/TaskCard';
import { Avatar, cx, LabelBadge } from '@/Components/ui';
import { meeting, sample } from './HeroBoard';
import { EASE } from './Reveal';

/** Steps 0 to `last` on a timer when scrolled into view, and again when pointed at. */
function usePlay(last, ms) {
    const ref = useRef(null);
    const seen = useInView(ref, { once: true, amount: 0.5 });
    const still = useReducedMotion();
    const [step, setStep] = useState(0);

    useEffect(() => {
        if (still) { setStep(last); return undefined; }
        if (!seen || step >= last) return undefined;
        const timer = setTimeout(() => setStep((s) => s + 1), ms);
        return () => clearTimeout(timer);
    }, [seen, step, still, last, ms]);

    return [step, { ref, onPointerEnter: () => { if (!still && step >= last) setStep(0); } }];
}

/* ---------- cards hopping across a board ---------- */
const CARDS = [
    [sample('Book the photographer', 'EVT-4', 'Content', 'Kemi'), ['pending', 'pending', 'in-progress']],
    [sample('Draft the guest list', 'EVT-2', 'Design', 'Ada'), ['in-progress', 'done', 'done']],
    [sample('Venue contract', 'EVT-1', 'Launch', 'Tunde'), ['done', 'done', 'done']],
];

export function BoardDemo() {
    const [step, play] = usePlay(2, 1100);
    return (
        <div {...play} aria-hidden="true">
            <LayoutGroup>
                <div className="grid min-h-[272px] grid-cols-2 gap-2 sm:grid-cols-3">
                    {['pending', 'in-progress', 'done'].map((id) => {
                        const tasks = CARDS.filter(([, at]) => at[step] === id);
                        return (
                            <div key={id} className={cx('flex min-w-0 flex-col gap-2 rounded-[20px] bg-weak p-2', id === 'pending' && 'max-sm:hidden')}>
                                <ColumnHeader status={id} count={tasks.length} />
                                {tasks.map(([t]) => (
                                    <motion.div key={t.task_key} layout layoutId={t.task_key} transition={{ type: 'spring', stiffness: 220, damping: 26 }} className="relative z-10">
                                        <TaskCard task={{ ...t, status: id }} />
                                    </motion.div>
                                ))}
                            </div>
                        );
                    })}
                </div>
            </LayoutGroup>
        </div>
    );
}

/* ---------- a sentence becoming a task ---------- */
const WORDS = '“Kemi, please send the revised quote by Friday.”'.split(' ');

export function MeetingDemo() {
    const [step, play] = usePlay(WORDS.length + 2, 170);
    const shown = (at) => ({ opacity: step >= at ? 1 : 0 });
    return (
        <div {...play} aria-hidden="true" className="flex flex-col gap-2.5 text-ink">
            <p className="rounded-xl bg-white/10 px-3.5 py-3 text-sm text-white">
                {WORDS.map((w, i) => <motion.span key={w} initial={false} animate={shown(i + 1)} transition={{ duration: 0.25 }}>{w} </motion.span>)}
            </p>
            <motion.span initial={false} animate={{ ...shown(WORDS.length + 1), y: step > WORDS.length ? 0 : -8 }} className="self-center text-trac-lime"><ArrowDown size={18} strokeWidth={2.2} /></motion.span>
            <motion.div initial={false} animate={{ ...shown(WORDS.length + 2), y: step > WORDS.length + 1 ? 0 : -14, scale: step > WORDS.length + 1 ? 1 : 0.94 }} transition={{ type: 'spring', stiffness: 300, damping: 20 }}>
                <TaskCard task={sample('Send the revised quote', 'WEB-13', null, 'Kemi', meeting)} />
            </motion.div>
        </div>
    );
}

/* ---------- a chart you can read ---------- */
const DAYS = [['Monday', 3], ['Tuesday', 5], ['Wednesday', 4], ['Thursday', 6], ['Friday', 9], ['Saturday', 2], ['Sunday', 1]];

/** Counts to its value when first seen, and again whenever the value changes. */
function CountTo({ value }) {
    const ref = useRef(null);
    const seen = useInView(ref, { once: true });
    const still = useReducedMotion();
    const at = useRef(0);
    const [shown, setShown] = useState(0);
    useEffect(() => {
        if (!seen) return undefined;
        const run = animate(at.current, value, { duration: still ? 0 : 0.6, ease: 'easeOut', onUpdate: (v) => { at.current = v; setShown(Math.round(v)); } });
        return () => run.stop();
    }, [seen, still, value]);
    return <span ref={ref} aria-hidden="true">{shown}</span>;
}

export function ReportDemo() {
    const [day, setDay] = useState(4);
    const [name, count] = DAYS[day];
    return (
        <div className="flex flex-col gap-4">
            <p className="text-sm text-sub" aria-live="polite"><span className="mr-1.5 text-[28px] font-semibold tabular-nums leading-8 tracking-tight text-ink"><CountTo value={count} /><span className="sr-only">{count}</span></span>{count === 1 ? 'task' : 'tasks'} done on {name}</p>
            <div className="flex h-[156px] gap-1">
                {DAYS.map(([d, n], i) => (
                    <button key={d} type="button" aria-label={`${d}, ${n} done`} aria-pressed={i === day} onPointerEnter={() => setDay(i)} onFocus={() => setDay(i)} onClick={() => setDay(i)} className="group flex min-w-0 flex-1 flex-col gap-2 rounded-lg px-1 outline-none focus-visible:ring-2 focus-visible:ring-trac-800">
                        <span className="flex w-full flex-1 items-end border-b border-line">
                            <motion.span
                                className={cx('w-full rounded-t-md transition-colors duration-200', i === day ? 'bg-trac' : 'bg-trac-100')}
                                initial={{ height: '0%' }} whileInView={{ height: `${(n / 9) * 100}%` }} viewport={{ once: true }}
                                transition={{ duration: 0.8, ease: EASE, delay: 0.15 + i * 0.07 }}
                            />
                        </span>
                        <span className={cx('text-center text-xs font-medium', i === day ? 'text-ink' : 'text-sub')} aria-hidden="true">{d.slice(0, 3)}</span>
                    </button>
                ))}
            </div>
        </div>
    );
}

/* ---------- a timeline you can move ---------- */
const WEEKS = 12;
const PLAN = [
    ['Research', 0, 5, 'var(--trac-primary-200)'],
    ['Design', 3, 6, 'var(--trac-primary)'],
    ['Content', 4, 6, 'oklch(82% 0.12 65)'],
    ['Launch', 8, 4, 'var(--trac-accent)'],
];

function TimelineBar({ label, start, length, color, index }) {
    const track = useRef(null);
    const x = useMotionValue(0);
    const [from, setFrom] = useState(start);
    const max = WEEKS - length;

    const move = (to, px) => {
        flushSync(() => setFrom(to));
        x.set(px);
        animate(x, 0, { type: 'spring', stiffness: 420, damping: 32 });
    };
    const week = () => track.current.offsetWidth / WEEKS;
    const drop = () => {
        const to = Math.max(0, Math.min(max, from + Math.round(x.get() / week())));
        move(to, x.get() - (to - from) * week());
    };
    const onKeyDown = (e) => {
        const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (!by) return;
        e.preventDefault();
        const to = Math.max(0, Math.min(max, from + by));
        if (to !== from) move(to, (from - to) * week());
    };

    return (
        <div ref={track} className="relative h-9 rounded-lg bg-weak">
            <motion.div
                role="slider" tabIndex={0} aria-label={`${label} start week`} aria-valuemin={1} aria-valuemax={max + 1} aria-valuenow={from + 1} aria-valuetext={`Weeks ${from + 1} to ${from + length}`}
                drag="x" dragConstraints={track} dragElastic={0.04} dragMomentum={false} onDragEnd={drop} onKeyDown={onKeyDown}
                initial={{ width: '0%' }} whileInView={{ width: `${(length / WEEKS) * 100}%` }} viewport={{ once: true }}
                transition={{ duration: 0.9, ease: EASE, delay: 0.15 + index * 0.16 }} whileDrag={{ boxShadow: '0 8px 20px rgb(0 42 54 / .22)' }}
                className="absolute inset-y-0 flex cursor-grab select-none items-center overflow-hidden whitespace-nowrap rounded-lg text-[13px] font-medium text-trac-950 outline-none focus-visible:ring-2 focus-visible:ring-trac-800 active:cursor-grabbing"
                style={{ x, left: `${(from / WEEKS) * 100}%`, background: color }}
            >
                <span className="px-2.5">{label}</span>
            </motion.div>
        </div>
    );
}

export function TimelineDemo() {
    return (
        <div className="relative flex flex-col gap-2 pt-8">
            {PLAN.map(([label, start, length, color], i) => <TimelineBar key={label} {...{ label, start, length, color }} index={i} />)}
            <motion.div aria-hidden="true" initial={{ left: '0%', opacity: 0 }} whileInView={{ left: '62%', opacity: 1 }} viewport={{ once: true }} transition={{ duration: 1.5, ease: EASE, delay: 0.3 }} className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-trac-950">
                <span className="absolute left-1/2 top-0 -translate-x-1/2 rounded-md bg-trac-950 px-2 py-0.5 text-xs font-medium text-white">Today</span>
            </motion.div>
        </div>
    );
}

/* ---------- the team, arriving ---------- */
export function TeamDemo() {
    return [['Ada', 4], ['Tunde', 2], ['Kemi', 3], ['Sam', 1]].map(([name, n], i) => (
        <motion.div key={name} aria-hidden="true" initial={{ opacity: 0, x: -20 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ duration: 0.5, ease: EASE, delay: 0.1 + i * 0.1 }} className="flex h-[54px] items-center gap-3 border-b border-line text-sm font-medium">
            <Avatar name={name} size={32} /><span className="flex-1">{name}</span>
            <span className="flex gap-1">{Array.from({ length: n }, (_, k) => <motion.span key={k} initial={{ scale: 0 }} whileInView={{ scale: 1 }} viewport={{ once: true }} transition={{ type: 'spring', stiffness: 400, damping: 18, delay: 0.45 + i * 0.1 + k * 0.07 }} className="h-2 w-5 rounded-full bg-trac" />)}</span>
            <span className="w-[92px] text-right font-normal text-sub">{n} open {n === 1 ? 'task' : 'tasks'}</span>
        </motion.div>
    ));
}

/* ---------- a list you can put in order ---------- */
const IDEAS = { 'Referral page': 'Content', 'Dark theme': 'Design', 'Export to CSV': 'Development', 'Launch email': 'Launch' };

function Idea({ title, onNudge }) {
    const controls = useDragControls();
    const onKeyDown = (e) => {
        const by = { ArrowUp: -1, ArrowDown: 1 }[e.key];
        if (!by) return;
        e.preventDefault();
        onNudge(title, by);
    };
    return (
        <Reorder.Item value={title} dragListener={false} dragControls={controls} whileDrag={{ scale: 1.02, boxShadow: '0 10px 24px rgb(0 42 54 / .16)', borderRadius: 12 }} className="relative flex h-[46px] items-center gap-1 border-b border-line bg-white pr-2 text-sm font-medium">
            <button type="button" aria-label={`Move ${title}. Use the up and down arrow keys.`} onPointerDown={(e) => controls.start(e)} onKeyDown={onKeyDown} className="-ml-3 inline-flex h-11 w-11 flex-none cursor-grab touch-none items-center justify-center rounded-lg text-sub outline-none hover:text-ink focus-visible:ring-2 focus-visible:ring-trac-800 active:cursor-grabbing"><GripVertical size={16} aria-hidden /></button>
            <span className="min-w-0 flex-1 truncate">{title}</span><LabelBadge label={IDEAS[title]} />
        </Reorder.Item>
    );
}

export function BacklogDemo() {
    const [order, setOrder] = useState(Object.keys(IDEAS));
    const nudge = (title, by) => setOrder((all) => {
        const at = all.indexOf(title);
        const to = at + by;
        if (to < 0 || to >= all.length) return all;
        const next = [...all];
        [next[at], next[to]] = [next[to], next[at]];
        return next;
    });
    return <Reorder.Group axis="y" values={order} onReorder={setOrder}>{order.map((t) => <Idea key={t} title={t} onNudge={nudge} />)}</Reorder.Group>;
}
