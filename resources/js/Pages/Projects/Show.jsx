import { useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { ChevronRight, Pencil, Plus, SquareKanban, Trash2 } from 'lucide-react';
import CreateBoardModal from '@/Components/CreateBoardModal';
import { Avatars, Button, ConfirmDialog, Dialog, EmptyState, Field, IconButton, Progress, StatusDot, Tile } from '@/Components/ui';
import SidebarLayout from '@/Layouts/SidebarLayout';
import { boardColor, STATUSES } from '@/lib/tasks';

function BoardCard({ board, users }) {
    const total = board.tasks_count || 0;
    const counts = {
        pending: board.pending_tasks_count, 'in-progress': board.in_progress_tasks_count,
        'in-review': board.in_review_tasks_count, done: board.done_tasks_count,
    };
    const percent = total ? Math.round((counts.done / total) * 100) : 0;

    return (
        <Link href={route('boards.show', board.id)} className="panel flex flex-col gap-4 p-5 hover:border-trac-200 max-sm:gap-3 max-sm:p-3.5">
            <div className="flex items-center gap-3">
                <Tile name={board.name} color={boardColor(board.id)} />
                <div className="min-w-0 flex-1">
                    <h3 className="truncate text-base font-semibold leading-[22px] tracking-tight max-sm:text-[15px]">{board.name}</h3>
                    {board.description && <p className="truncate text-sm text-sub max-sm:hidden">{board.description}</p>}
                </div>
                <span className="max-sm:hidden"><Avatars people={users} /></span>
                <span className="text-sm font-semibold sm:hidden">{percent}%</span>
            </div>
            <div className="flex flex-col gap-2.5">
                <div className="flex justify-between text-[13px] text-sub max-sm:hidden">
                    <span>{total ? `${counts.done} of ${total} tasks done` : 'No tasks yet'}</span>
                    <span className="font-semibold text-ink">{percent}%</span>
                </div>
                <Progress counts={counts} />
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-sub max-sm:hidden">
                    {STATUSES.map((s) => <span key={s.id} className="inline-flex items-center gap-1.5 whitespace-nowrap"><StatusDot status={s.id} />{s.label} {counts[s.id] || 0}</span>)}
                </div>
            </div>
        </Link>
    );
}

function RenameDialog({ project, open, onClose }) {
    const { data, setData, put, processing, errors, clearErrors } = useForm({
        name: project.name, description: project.description ?? '',
    });
    const close = () => { clearErrors(); onClose(); };
    const submit = (e) => { e.preventDefault(); put(route('projects.update', project.id), { onSuccess: close }); };

    return (
        <Dialog open={open} onClose={close} onSubmit={submit} title="Edit project" width={480}
            footer={<>
                <Button kind="stroke" onClick={close} className="max-sm:h-11">Cancel</Button>
                <Button type="submit" disabled={processing} className="max-sm:h-11">{processing ? 'Saving…' : 'Save'}</Button>
            </>}
        >
            <Field label="Project name" value={data.name} onChange={(e) => setData('name', e.target.value)} error={errors.name} maxLength={255} required autoFocus />
            <Field label="Description (optional)" as="textarea" rows={3} value={data.description} onChange={(e) => setData('description', e.target.value)} error={errors.description} />
        </Dialog>
    );
}

export default function ProjectShow({ project, boards = [], users = [] }) {
    const [creating, setCreating] = useState(false);
    const [editing, setEditing] = useState(false);
    const [confirming, setConfirming] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const add = () => setCreating(true);

    const remove = () => {
        setDeleting(true);
        router.delete(route('projects.destroy', project.id), {
            onFinish: () => { setDeleting(false); setConfirming(false); },
        });
    };

    const tasks = boards.reduce((n, b) => n + (b.tasks_count || 0), 0);
    const done = boards.reduce((n, b) => n + (b.done_tasks_count || 0), 0);

    return (
        <SidebarLayout
            title={project.name} bodyClass="gap-5 max-sm:gap-4"
            header={<>
                <Head title={project.name} />
                <header className="flex min-h-[72px] flex-none flex-wrap items-center gap-3 border-b border-line px-8 py-3 max-lg:sr-only">
                    <div className="min-w-0 flex-1 basis-60">
                        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 pb-1 text-[13px] text-sub">
                            <Link href={route('projects.index')} className="hover:text-ink">Projects</Link>
                            <ChevronRight size={13} strokeWidth={1.8} aria-hidden className="text-mute" />
                            <span className="truncate text-ink">{project.name}</span>
                        </nav>
                        <h1 className="text-xl font-semibold tracking-tight">{project.name}</h1>
                        <p className="text-sm text-sub">{boards.length} {boards.length === 1 ? 'board' : 'boards'} · {done} of {tasks} tasks done</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5 max-lg:hidden">
                        <Button kind="stroke" icon={Pencil} onClick={() => setEditing(true)}>Edit</Button>
                        <Button kind="stroke" icon={Trash2} onClick={() => setConfirming(true)}>Delete</Button>
                        <Button icon={Plus} onClick={add}>New board</Button>
                    </div>
                </header>
            </>}
            phoneAction={<IconButton icon={Plus} label="New board" onClick={add} />}
        >
            {project.description && <p className="max-w-[70ch] text-sm text-sub">{project.description}</p>}
            {boards.length === 0 ? (
                <EmptyState icon={SquareKanban} title="No boards yet" text="Boards are where the work sits — one per meeting, usually. Meenits can create them here too.">
                    <Button icon={Plus} onClick={add}>New board</Button>
                </EmptyState>
            ) : (
                <div className="grid gap-4 max-sm:gap-3 xl:grid-cols-2">
                    {boards.map((board) => <BoardCard key={board.id} board={board} users={users} />)}
                </div>
            )}
            <CreateBoardModal show={creating} project={project} onClose={() => setCreating(false)} />
            {editing && <RenameDialog project={project} open onClose={() => setEditing(false)} />}
            <ConfirmDialog
                open={confirming} onClose={() => setConfirming(false)} title={`Delete ${project.name}?`}
                text={boards.length
                    ? `This project still holds ${boards.length} ${boards.length === 1 ? 'board' : 'boards'}. Move or delete ${boards.length === 1 ? 'it' : 'them'} first.`
                    : 'This cannot be undone.'}
                action="Delete project" onConfirm={remove} busy={deleting}
            />
        </SidebarLayout>
    );
}
