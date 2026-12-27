import { Plus } from 'lucide-react';
import { Avatar, cx, Due, LabelBadge, MeetingBadge, Priority, StatusDot } from '@/Components/ui';
import { fromMeeting, statusOf } from '@/lib/tasks';

/** What a task looks like on a board. */
export function TaskCard({ task, className, titleClass, onPlay, children }) {
    const done = task.status === 'done';
    const flagged = !done && ['urgent', 'high'].includes(task.priority);
    const meeting = fromMeeting(task);
    return (
        <div className={cx('flex flex-col gap-2.5 rounded-xl border bg-white p-3.5 text-left', className ?? 'border-line shadow-xs')}>
            {(task.label || meeting) && <div className="flex flex-wrap gap-1.5"><LabelBadge label={task.label} />{meeting && <MeetingBadge title={task.source_ref?.meeting_title} onPlay={onPlay && task.meeting_player ? () => onPlay(task) : undefined} />}</div>}
            {children ?? <div className={cx('break-words text-sm font-medium', done && 'text-sub', titleClass)}>{task.title}</div>}
            <div className="flex min-h-6 flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                <span className="font-medium text-sub">{task.task_key}</span>
                {flagged && <Priority value={task.priority} className="!gap-1 !text-xs" />}
                <Due value={task.due_date} done={done} icon empty={null} />
                <span className="flex-1" />
                {task.assigned_user && <Avatar name={task.assigned_user.name} />}
            </div>
        </div>
    );
}

export function ColumnHeader({ status, count, onAdd }) {
    const { label } = statusOf(status);
    return (
        <div className="flex h-8 items-center gap-2 pl-2 pr-1">
            <StatusDot status={status} />
            <h2 className="text-sm font-semibold">{label}</h2>
            <span className="text-[13px] font-medium text-sub">{count}</span>
            <span className="flex-1" />
            {onAdd && (
                <button type="button" aria-label={`Add a task to ${label}`} title="Add a task" onClick={onAdd} className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-sub hover:bg-hair hover:text-ink">
                    <Plus size={16} strokeWidth={1.8} aria-hidden />
                </button>
            )}
        </div>
    );
}
