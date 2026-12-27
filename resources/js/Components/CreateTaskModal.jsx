import { useForm } from '@inertiajs/react';
import { Tag } from 'lucide-react';
import { useId } from 'react';
import { Button, Dialog, Field, Two } from '@/Components/ui';
import { PRIORITIES, statusOf } from '@/lib/tasks';

/**
 * New task. On a board the project is fixed; from the workspace lists the person picks one of `projects`.
 * Mount it only while it is open, so each task starts from an empty form.
 */
export default function CreateTaskModal({ onClose, project, projects = [], users = [], labels = [], status = 'pending' }) {
    const listId = useId();
    const { data, setData, post, processing, errors } = useForm({
        project_id: project?.id ?? projects[0]?.id ?? '',
        title: '', description: '', status, label: '', priority: 'medium', assigned_to: '', due_date: '',
    });
    const set = (key) => (e) => setData(key, e.target.value);
    const submit = (e) => {
        e.preventDefault();
        post(route('tasks.store'), { preserveScroll: true, onSuccess: onClose });
    };

    return (
        <Dialog
            onClose={onClose} onSubmit={submit} title="Create task" width={560}
            sub={project ? `It will be added to ${project.name}, in ${statusOf(status).label}.` : undefined}
            footer={<>
                <Button kind="stroke" onClick={onClose} className="max-sm:hidden">Cancel</Button>
                <Button type="submit" disabled={processing} className="max-sm:btn-touch max-sm:w-full">{processing ? 'Creating…' : 'Create task'}</Button>
            </>}
        >
            <Field label="Title" placeholder="What needs doing?" value={data.title} onChange={set('title')} error={errors.title} maxLength={255} required autoFocus />
            {!project && (
                <Field label="Project" as="select" value={data.project_id} onChange={set('project_id')} error={errors.project_id} required>
                    {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </Field>
            )}
            <Field label="Description" as="textarea" rows={3} placeholder="Add any detail the owner will need" value={data.description} onChange={set('description')} error={errors.description} />
            <Two min={150}>
                <Field label="Assign to" as="select" value={data.assigned_to} onChange={set('assigned_to')} error={errors.assigned_to}>
                    <option value="">Unassigned</option>
                    {users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                </Field>
                <Field label="Due date" type="date" value={data.due_date} onChange={set('due_date')} error={errors.due_date} />
            </Two>
            <Two min={150}>
                <Field label="Priority" as="select" value={data.priority} onChange={set('priority')} error={errors.priority}>
                    {['medium', 'low', 'high', 'urgent'].map((id) => <option key={id} value={id}>{PRIORITIES.find((p) => p.id === id).label}</option>)}
                </Field>
                <Field label="Label" icon={Tag} placeholder="Content" list={listId} maxLength={50} value={data.label} onChange={set('label')} error={errors.label} />
            </Two>
            <datalist id={listId}>{labels.map((l) => <option key={l} value={l} />)}</datalist>
        </Dialog>
    );
}
