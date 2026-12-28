import { useForm } from '@inertiajs/react';
import { Button, Dialog, Field } from '@/Components/ui';

/** Shared "New project" dialog — a project is the container boards sit in. */
export default function CreateProjectModal({ show, onClose }) {
    const { data, setData, post, processing, errors, reset, clearErrors } = useForm({ name: '', description: '' });
    const close = () => { clearErrors(); onClose?.(); };
    const submit = (e) => {
        e.preventDefault();
        post(route('projects.store'), { onSuccess: () => { reset(); close(); } });
    };

    return (
        <Dialog
            open={Boolean(show)} onClose={close} onSubmit={submit} title="New project" width={480}
            sub="A project holds boards — one per meeting, per sprint, or however you work."
            footer={<>
                <Button kind="stroke" onClick={close} className="max-sm:h-11">Cancel</Button>
                <Button type="submit" disabled={processing} className="max-sm:h-11">{processing ? 'Creating…' : 'Create project'}</Button>
            </>}
        >
            <Field label="Project name" placeholder="For example, Client work" value={data.name} onChange={(e) => setData('name', e.target.value)} error={errors.name} maxLength={255} required autoFocus />
            <Field label="Description (optional)" as="textarea" rows={3} placeholder="What is this project about?" value={data.description} onChange={(e) => setData('description', e.target.value)} error={errors.description} />
        </Dialog>
    );
}
