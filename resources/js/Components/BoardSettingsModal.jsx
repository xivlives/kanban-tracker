import { useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import { Button, ConfirmDialog, Dialog, Field } from '@/Components/ui';

/**
 * Rename a board, move it to another project, or delete it. The move is the one
 * that matters: a board pushed over from Meenits lands wherever the push put it,
 * and this is how it gets filed where it belongs.
 */
export default function BoardSettingsModal({ show, onClose, board, projects = [] }) {
    const [confirming, setConfirming] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const { data, setData, put, processing, errors, clearErrors } = useForm({
        name: board.name,
        description: board.description ?? '',
        project_id: board.project_id ?? '',
    });

    const close = () => { clearErrors(); onClose?.(); };
    const submit = (e) => { e.preventDefault(); put(route('boards.update', board.id), { onSuccess: close }); };
    const remove = () => {
        setDeleting(true);
        router.delete(route('boards.destroy', board.id), { onFinish: () => { setDeleting(false); setConfirming(false); } });
    };

    return (
        <>
            <Dialog
                open={Boolean(show)} onClose={close} onSubmit={submit} title="Board settings" width={480}
                footer={<>
                    <Button kind="stroke" onClick={() => setConfirming(true)} className="mr-auto text-late max-sm:h-11">Delete board</Button>
                    <Button kind="stroke" onClick={close} className="max-sm:h-11">Cancel</Button>
                    <Button type="submit" disabled={processing} className="max-sm:h-11">{processing ? 'Saving…' : 'Save'}</Button>
                </>}
            >
                <Field label="Board name" value={data.name} onChange={(e) => setData('name', e.target.value)} error={errors.name} maxLength={255} required autoFocus />
                <Field
                    label="Project" as="select" value={data.project_id} error={errors.project_id}
                    hint="Move this board to another project."
                    onChange={(e) => setData('project_id', e.target.value)}
                >
                    {!board.project_id && <option value="">Unfiled</option>}
                    {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </Field>
                <Field label="Description (optional)" as="textarea" rows={3} value={data.description} onChange={(e) => setData('description', e.target.value)} error={errors.description} />
            </Dialog>
            <ConfirmDialog
                open={confirming} onClose={() => setConfirming(false)} title={`Delete ${board.name}?`}
                text="Every task on this board goes with it. This cannot be undone."
                action="Delete board" onConfirm={remove} busy={deleting}
            />
        </>
    );
}
