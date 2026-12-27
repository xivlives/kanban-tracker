import { useForm, router } from '@inertiajs/react';
import { DialogTitle } from '@headlessui/react';
import { ArrowUpRight, Flag, Pause, Play, Tag, Trash2, X, Zap } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { MeetingPlayerBeside } from '@/Components/MeetingPlayer';
import { Button, ConfirmDialog, cx, Dialog, Field, IconButton, MeetingBadge } from '@/Components/ui';
import { clock, dayOf, fromMeeting, PRIORITIES, STATUSES } from '@/lib/tasks';

const safeUrl = (url) => (/^https?:\/\//i.test(url ?? '') ? url : null);

/** Open one task to read, change or delete it. */
export default function TaskDetailModal({ task, users = [], labels = [], playing = false, onClose }) {
    const listId = useId();
    const titleRef = useRef(null);
    const [confirming, setConfirming] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const { data, setData, put, processing, errors } = useForm({
        title: task.title || '',
        description: task.description || '',
        status: task.status || 'pending',
        label: task.label || '',
        priority: task.priority || 'medium',
        assigned_to: task.assigned_to || '',
        due_date: dayOf(task.due_date) || '',
    });
    const set = (key) => (e) => setData(key, e.target.value);
    const meeting = fromMeeting(task) ? task.source_ref ?? {} : null;
    const meetingLink = safeUrl(task.meeting_link);
    const [playerOpen, setPlayerOpen] = useState(playing);
    const [playback, setPlayback] = useState(null);
    const player = useRef(null);
    const playingThis = playerOpen && playback?.playing && playback.item === playback.own;
    // Until the player has something to play (still loading, or asking to sign in) a press closes it again.
    const pressPlay = () => (playerOpen && playback ? player.current.toggle() : setPlayerOpen(!playerOpen));
    const closePlayer = () => { setPlayerOpen(false); setPlayback(null); };

    // The title grows with its text instead of scrolling inside one line.
    useEffect(() => {
        const el = titleRef.current;
        if (el) { el.style.height = 'auto'; el.style.height = `${el.scrollHeight}px`; }
    }, [data.title]);

    const save = (e) => {
        e.preventDefault();
        put(route('tasks.update', task.id), { preserveScroll: true, onSuccess: onClose });
    };
    const destroy = () => {
        setDeleting(true);
        router.delete(route('tasks.destroy', task.id), { preserveScroll: true, onSuccess: onClose, onFinish: () => setDeleting(false) });
    };

    return (
        <Dialog
            onClose={onClose} onSubmit={save} width={880}
            side={playerOpen && <MeetingPlayerBeside ref={player} task={task} onPlayback={setPlayback} onClose={closePlayer} />}
            header={
                <div className="flex items-center gap-2.5 border-b border-line py-3 pl-6 pr-3 max-sm:py-1.5 max-sm:pl-5 max-sm:pr-2">
                    <DialogTitle className="text-sm font-semibold text-sub"><span className="sr-only">Task </span>{task.task_key || `#${task.id}`}</DialogTitle>
                    {meeting && <MeetingBadge />}
                    <span className="flex-1" />
                    <IconButton icon={X} label="Close" onClick={onClose} className="max-sm:h-11 max-sm:w-11" />
                </div>
            }
            footer={<>
                <Button kind="danger" icon={Trash2} onClick={() => setConfirming(true)} className="mr-auto max-sm:h-11"><span className="max-sm:sr-only">Delete task</span></Button>
                <Button kind="stroke" onClick={onClose} className="max-sm:h-11">Cancel</Button>
                <Button type="submit" disabled={processing} className="max-sm:h-11">{processing ? 'Saving…' : 'Save'}</Button>
                <ConfirmDialog
                    open={confirming} onClose={() => setConfirming(false)} busy={deleting} onConfirm={destroy}
                    title="Delete this task?" text={`“${task.title}” will be removed for everyone. This cannot be undone.`} action="Delete task"
                />
            </>}
        >
            <div className="flex flex-1 flex-col sm:flex-row">
                <div className="flex min-w-0 flex-col gap-5 px-6 pb-6 pt-5 max-sm:px-5 max-sm:pb-0 sm:flex-[3]">
                    <div>
                        <textarea
                            ref={titleRef} rows={1} aria-label="Task title" value={data.title} maxLength={255} required
                            onChange={(e) => setData('title', e.target.value.replace(/\n/g, ' '))}
                            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.form.requestSubmit(); } }}
                            className="block w-full resize-none overflow-hidden rounded-md border-0 bg-transparent p-0 text-[22px] font-semibold leading-[30px] tracking-tight text-ink focus:ring-0 max-sm:text-xl"
                        />
                        {errors.title && <p className="mt-1 text-[13px] text-late">{errors.title}</p>}
                    </div>
                    <Field label="Description" as="textarea" rows={7} placeholder="Add a description" value={data.description} onChange={set('description')} error={errors.description} inputClassName="max-sm:h-28" />
                    {meeting && (
                        <div className="flex items-center gap-3 rounded-xl border border-line bg-weak px-3.5 py-3">
                            <span className="inline-flex h-9 w-9 flex-none items-center justify-center rounded-[10px] bg-trac-lime text-trac-950"><Zap size={17} strokeWidth={2.2} aria-hidden /></span>
                            <div className="min-w-0 flex-1">
                                <div className="text-[13px] leading-[18px] text-sub">From meeting</div>
                                <div className="truncate text-sm font-medium">{meeting.meeting_title || 'A Meenits meeting'}</div>
                            </div>
                            {task.meeting_player ? (
                                <button
                                    type="button" aria-pressed={Boolean(playingThis)} onClick={pressPlay}
                                    className={cx('inline-flex h-9 flex-none items-center gap-1.5 whitespace-nowrap rounded-[10px] border px-3 text-sm font-semibold max-sm:h-11', playingThis ? 'border-trac bg-trac-50 text-trac-800' : 'border-line bg-white hover:bg-weak')}
                                >
                                    {playingThis ? <Pause size={15} strokeWidth={2.2} aria-hidden /> : <Play size={15} strokeWidth={2.2} aria-hidden />}
                                    {playerOpen && Number.isFinite(playback?.at) ? `${playingThis ? 'Playing' : 'Play'} from ${clock(playback.at)}` : playingThis ? 'Playing' : 'Play recording'}
                                </button>
                            ) : meetingLink && (
                                <a href={meetingLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 whitespace-nowrap text-sm font-semibold text-trac-800 hover:text-trac-950">
                                    Open meeting<ArrowUpRight size={15} aria-hidden />
                                </a>
                            )}
                        </div>
                    )}
                </div>
                <div className="flex min-w-0 flex-col gap-4 px-6 pb-6 pt-5 max-sm:px-5 sm:flex-[2] sm:border-l sm:border-line sm:bg-[#FBFCFD]">
                    <Field label="Status" as="select" value={data.status} onChange={set('status')} error={errors.status}>
                        {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                    </Field>
                    <div className="flex flex-col gap-1.5">
                        <span id={`${listId}-priority`} className="text-sm font-medium">Priority</span>
                        <div role="group" aria-labelledby={`${listId}-priority`} className="grid grid-cols-2 gap-1.5">
                            {PRIORITIES.map((p) => (
                                <button
                                    key={p.id} type="button" aria-pressed={data.priority === p.id} onClick={() => setData('priority', p.id)}
                                    className={cx('flex h-9 items-center gap-1.5 rounded-[9px] border px-2.5 text-[13px] font-medium max-sm:h-11', data.priority === p.id ? 'border-trac bg-trac-50' : 'border-line bg-white hover:bg-weak')}
                                >
                                    <Flag size={14} strokeWidth={2.4} color={p.color} aria-hidden />{p.label}
                                </button>
                            ))}
                        </div>
                    </div>
                    <Field label="Assignee" as="select" value={data.assigned_to} onChange={set('assigned_to')} error={errors.assigned_to}>
                        <option value="">Unassigned</option>
                        {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                    </Field>
                    <Field label="Due date" type="date" value={data.due_date} onChange={set('due_date')} error={errors.due_date} />
                    <Field label="Label" icon={Tag} placeholder="For example, Content" list={listId} maxLength={50} value={data.label} onChange={set('label')} error={errors.label} />
                    <datalist id={listId}>{labels.map((l) => <option key={l} value={l} />)}</datalist>
                </div>
            </div>
        </Dialog>
    );
}
