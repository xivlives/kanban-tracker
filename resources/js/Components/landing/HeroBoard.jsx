import { DragDropContext, Draggable, Droppable } from '@hello-pangea/dnd';
import { AnimatePresence, motion } from 'motion/react';
import { Check, MousePointer2, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ColumnHeader, TaskCard } from '@/Components/TaskCard';
import { Avatar, cx, Tile } from '@/Components/ui';
import { statusOf } from '@/lib/tasks';

export const sample = (title, task_key, label, who, more = {}) => ({ title, task_key, label, assigned_user: { name: who }, ...more });
export const meeting = { source_app: 'MeenitsApp' };

const START = {
    pending: [
        sample('Confirm launch date with the client', 'WEB-14', null, 'Ada', meeting),
        sample('Write the pricing page', 'WEB-12', 'Content', 'Kemi'),
        sample('Collect customer quotes', 'WEB-15', 'Content', 'Sam'),
    ],
    'in-progress': [
        sample('Send the revised quote by Friday', 'WEB-13', null, 'Kemi', meeting),
        sample('Design the sign-up form', 'WEB-9', 'Design', 'Tunde'),
    ],
    done: [
        sample('Choose the web host', 'WEB-3', 'Development', 'Sam'),
        sample('Agree the page list', 'WEB-1', 'Design', 'Ada'),
    ],
};
const COLUMNS = Object.keys(START);
const TOTAL = COLUMNS.reduce((n, id) => n + START[id].length, 0);
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const USER_EVENTS = ['pointerdown', 'touchstart', 'wheel', 'keydown', 'scroll'];

/**
 * Moves one card by itself, once, to show the board can be used.
 * It drives the real drag library, and gives way as soon as the visitor does anything.
 */
function playDemo(api, frame, { setCursor, setDemo }) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    let raf, timer, drag, visible = false, moving = false, over = false;

    const finish = () => {
        if (over) return;
        over = true;
        clearTimeout(timer);
        cancelAnimationFrame(raf);
        observer.disconnect();
        USER_EVENTS.forEach((e) => window.removeEventListener(e, onUser, true));
        setCursor(null);
    };
    const wait = () => {
        clearTimeout(timer);
        if (visible) timer = setTimeout(run, 1100);
    };
    // Reading down the page only puts the move off. Anything done once it has begun ends it.
    const onUser = (e) => {
        if (moving || (e.type === 'pointerdown' && frame.contains(e.target)) || e.type === 'keydown') stop();
        else wait();
    };
    const stop = () => {
        if (drag?.isActive()) drag.cancel();
        finish();
    };
    const glide = (from, to, ms, onStep, onEnd) => {
        const began = performance.now();
        const step = (now) => {
            if (over) return;
            const t = Math.min(1, (now - began) / ms);
            const k = ease(t);
            onStep({ x: from.x + (to.x - from.x) * k, y: from.y + (to.y - from.y) * k });
            if (t < 1) raf = requestAnimationFrame(step);
            else onEnd();
        };
        raf = requestAnimationFrame(step);
    };
    const run = () => {
        moving = true;
        const phone = window.innerWidth < 640;
        const [card, column] = phone ? ['WEB-12', 'in-progress'] : ['WEB-13', 'done'];
        const cardEl = frame.querySelector(`[data-rfd-draggable-id="${card}"]`);
        const columnEl = frame.querySelector(`[data-rfd-droppable-id="${column}"]`);
        if (!cardEl || !columnEl) return finish();
        const c = cardEl.getBoundingClientRect();
        const d = columnEl.getBoundingClientRect();
        const grab = { x: c.left + c.width * 0.6, y: c.top + c.height * 0.6 };
        const drop = { x: d.left + d.width * 0.6, y: d.top + c.height * 0.72 };

        glide({ x: grab.x + 90, y: grab.y + 150 }, grab, 800, setCursor, () => {
            const ready = api.tryGetLock(card, finish);
            if (!ready) return finish();
            setDemo(true);
            drag = ready.fluidLift(grab);
            glide(grab, drop, 1200, (p) => {
                if (!drag.isActive()) return finish();
                drag.move(p);
                setCursor(p);
            }, () => {
                timer = setTimeout(() => {
                    if (drag.isActive()) drag.drop();
                    finish();
                }, 180);
            });
        });
        return undefined;
    };
    const observer = new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (!moving) wait();
    }, { threshold: window.innerWidth < 640 ? 0.4 : 0.7 });

    observer.observe(frame);
    USER_EVENTS.forEach((e) => window.addEventListener(e, onUser, { capture: true, passive: true }));
    return stop;
}

export default function HeroBoard() {
    const [columns, setColumns] = useState(START);
    const [closed, setClosed] = useState(null);
    const [cursor, setCursor] = useState(null);
    const [demo, setDemo] = useState(false);
    const frame = useRef(null);
    const demoing = useRef(false);
    demoing.current = demo;

    const sensors = useMemo(() => [function useDemo(api) {
        useEffect(() => playDemo(api, frame.current, { setCursor, setDemo }), []); // eslint-disable-line react-hooks/exhaustive-deps
    }], []);

    useEffect(() => {
        if (!closed) return undefined;
        const timer = setTimeout(() => setClosed(null), 1800);
        return () => clearTimeout(timer);
    }, [closed]);

    // The self-playing move is only for the eye, so screen readers are not told about it.
    const quiet = (_, provided) => { if (demoing.current) provided.announce(' '); };

    const onDragEnd = ({ source, destination, draggableId }, provided) => {
        quiet(null, provided);
        setDemo(false);
        if (!destination) return;
        setColumns((all) => {
            const next = { ...all, [source.droppableId]: [...all[source.droppableId]] };
            const [task] = next[source.droppableId].splice(source.index, 1);
            next[destination.droppableId] = [...next[destination.droppableId]];
            next[destination.droppableId].splice(destination.index, 0, task);
            return next;
        });
        if (destination.droppableId === 'done' && source.droppableId !== 'done') setClosed(draggableId);
    };

    const done = columns.done.length;

    return (
        <div className="flex min-w-0 flex-[1_1_560px] flex-col gap-3 max-sm:basis-full">
            <div ref={frame} className="rounded-[37px] border border-white/20 bg-white/[.12] p-2">
                <div className="overflow-hidden rounded-[28px] bg-white text-ink">
                    <div className="flex items-center gap-2.5 px-5 py-[18px]">
                        <Tile name="Website launch" size={28} color="var(--trac-primary)" />
                        <span className="min-w-0 flex-1 truncate text-[15px] font-semibold">Website launch</span>
                        <span className="text-[13px] font-medium tabular-nums text-sub">{done} of {TOTAL} done</span>
                        <span className="flex gap-1 max-sm:hidden" aria-hidden="true">{['Ada', 'Tunde', 'Kemi'].map((n) => <Avatar key={n} name={n} />)}</span>
                    </div>
                    <div className="h-[3px] bg-line" aria-hidden="true">
                        <motion.div className="h-full rounded-r-full bg-trac" initial={false} animate={{ width: `${(done / TOTAL) * 100}%` }} transition={{ type: 'spring', stiffness: 140, damping: 20 }} />
                    </div>
                    <DragDropContext sensors={sensors} autoScrollerOptions={{ disabled: demo }} onDragStart={quiet} onDragUpdate={quiet} onDragEnd={onDragEnd}>
                        <div className="scrollbar-none grid auto-cols-[minmax(172px,1fr)] grid-flow-col gap-2 overflow-x-auto p-2 [@media(min-width:640px)_and_(min-height:860px)]:min-h-[560px]">
                            {COLUMNS.map((id) => (
                                <section key={id} aria-label={statusOf(id).label} className="flex min-w-0 flex-col gap-2 rounded-[20px] bg-weak p-2">
                                    <ColumnHeader status={id} count={columns[id].length} />
                                    <Droppable droppableId={id}>
                                        {(drop, { isDraggingOver }) => (
                                            <div ref={drop.innerRef} {...drop.droppableProps} className={cx('-mb-2 min-h-[120px] flex-1 rounded-xl transition-colors', isDraggingOver && 'bg-trac-100/60')}>
                                                {columns[id].map((task, index) => (
                                                    <Draggable key={task.task_key} draggableId={task.task_key} index={index}>
                                                        {(item, { isDragging, isDropAnimating }) => (
                                                            <div ref={item.innerRef} {...item.draggableProps} {...item.dragHandleProps} className="relative mb-2 select-none rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-trac-800">
                                                                {/* The newest task arrives from a meeting as the page opens. */}
                                                                <motion.div initial={task.task_key === 'WEB-14' && columns === START ? { opacity: 0, y: -28, scale: 0.92 } : false} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 260, damping: 18, delay: 0.45 }}>
                                                                    <TaskCard
                                                                        task={{ ...task, status: id }}
                                                                        className={cx('transition-[transform,box-shadow,border-color] duration-200', isDragging && !isDropAnimating ? 'rotate-[2deg] border-trac shadow-lift' : 'border-line shadow-xs hover:-translate-y-0.5 hover:border-trac')}
                                                                    />
                                                                </motion.div>
                                                                <AnimatePresence>
                                                                    {closed === task.task_key && (
                                                                        <motion.span aria-hidden="true" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 18 }} className="absolute right-2.5 top-2.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-trac-lime text-trac-950">
                                                                            <Check size={16} strokeWidth={2.8} />
                                                                        </motion.span>
                                                                    )}
                                                                </AnimatePresence>
                                                            </div>
                                                        )}
                                                    </Draggable>
                                                ))}
                                                {drop.placeholder}
                                            </div>
                                        )}
                                    </Droppable>
                                </section>
                            ))}
                        </div>
                    </DragDropContext>
                </div>
            </div>
            <div className="flex min-h-11 items-center justify-center gap-3 text-sm text-white/85">
                <span className="[@media(pointer:coarse)]:hidden">Try it. Drag a card to another column.</span>
                <span className="hidden [@media(pointer:coarse)]:inline">Try it. Press and hold a card, then drag it.</span>
                {columns !== START && (
                    <button type="button" onClick={() => setColumns(START)} className="inline-flex h-11 items-center gap-1.5 rounded-lg px-2 font-medium text-white hover:text-trac-lime"><RotateCcw size={15} aria-hidden />Reset</button>
                )}
            </div>
            {cursor && <MousePointer2 aria-hidden size={26} strokeWidth={1.6} className="pointer-events-none fixed left-0 top-0 z-[6000] fill-trac-950 text-white" style={{ transform: `translate(${cursor.x}px, ${cursor.y}px)` }} />}
        </div>
    );
}
