import { useState } from 'react';
import CreateTaskModal from '@/Components/CreateTaskModal';
import TaskDetailModal from '@/Components/TaskDetailModal';

/** The two task dialogs, ready for any page: `create(status)`, `open(task)` and `dialogs` to render. */
export default function useTaskDialogs({ project, projects, users = [], labels = [] }) {
    const [task, setTask] = useState(null);
    const [creating, setCreating] = useState(null);

    return {
        open: setTask,
        create: (status) => setCreating(typeof status === 'string' ? status : 'pending'),
        dialogs: (
            <>
                {task && <TaskDetailModal key={task.id} task={task} users={users} labels={labels} onClose={() => setTask(null)} />}
                {creating && <CreateTaskModal project={project} projects={projects} users={users} labels={labels} status={creating} onClose={() => setCreating(null)} />}
            </>
        ),
    };
}
