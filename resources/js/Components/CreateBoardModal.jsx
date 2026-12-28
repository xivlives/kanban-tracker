import { useForm } from '@inertiajs/react';
import { Button, Dialog, Field } from '@/Components/ui';

/**
 * Shared "New board" dialog. A board lives in a project: on a project page that
 * project is fixed, elsewhere the person picks one from `projects`.
 */
export default function CreateBoardModal({ show, onClose, project, projects = [] }) {
    const { data, setData, post, processing, errors, reset, clearErrors } = useForm({
        project_id: project?.id ?? projects[0]?.id ?? '',
        name: '',
        description: '',
    });
    const close = () => { clearErrors(); onClose?.(); };
    const submit = (e) => {
        e.preventDefault();
        post(route('boards.store'), { onSuccess: () => { reset(); close(); } });
    };

    return (
        <Dialog
            open={Boolean(show)} onClose={close} onSubmit={submit} title="New board" width={480}
            sub={project ? `It will sit in ${project.name}.` : undefined}
            footer={<>
                <Button kind="stroke" onClick={close} className="max-sm:h-11">Cancel</Button>
                <Button type="submit" disabled={processing} className="max-sm:h-11">{processing ? 'Creating…' : 'Create board'}</Button>
            </>}
        >
            <Field label="Board name" placeholder="For example, Kickoff with Acme" value={data.name} onChange={(e) => setData('name', e.target.value)} error={errors.name} maxLength={255} required autoFocus />
            {!project && (
                <Field label="Project" as="select" value={data.project_id} onChange={(e) => setData('project_id', e.target.value)} error={errors.project_id} required>
                    {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </Field>
            )}
            <Field label="Description (optional)" as="textarea" rows={3} placeholder="What is this board for?" value={data.description} onChange={(e) => setData('description', e.target.value)} error={errors.description} />
        </Dialog>
    );
}
