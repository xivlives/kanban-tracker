import { useCallback, useState } from 'react';
import CreateTaskModal from '@/Components/CreateTaskModal';
import { MeetingPlayerFloating } from '@/Components/MeetingPlayer';
import TaskDetailModal from '@/Components/TaskDetailModal';

/**
 * The two task dialogs and the meeting player, ready for any page: `create(status)`,
 * `open(task)`, `play(task)` and `dialogs` to render.
 */
export default function useTaskDialogs({ project, projects, users = [], labels = [] }) {
    const [task, setTask] = useState(null);
    const [creating, setCreating] = useState(null);
    const [heard, setHeard] = useState(null);
    const stop = useCallback(() => setHeard(null), []);

    return {
        open: setTask,
        play: setHeard,
        create: (status) => setCreating(typeof status === 'string' ? status : 'pending'),
        dialogs: (
            <>
                {/* Opening the task that is playing moves its player beside it; opening another one ends it. */}
                {heard && !task && <MeetingPlayerFloating key={heard.id} task={heard} onClose={stop} />}
                {task && <TaskDetailModal key={task.id} task={task} users={users} labels={labels} playing={heard?.id === task.id} onClose={() => { setTask(null); stop(); }} />}
                {creating && <CreateTaskModal project={project} projects={projects} users={users} labels={labels} status={creating} onClose={() => setCreating(null)} />}
            </>
        ),
    };
}
