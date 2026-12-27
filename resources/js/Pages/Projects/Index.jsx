import { useState } from 'react';
import { Link } from '@inertiajs/react';
import { FolderKanban, Plus } from 'lucide-react';
import CreateProjectModal from '@/Components/CreateProjectModal';
import { Button, EmptyState, Tile } from '@/Components/ui';
import SidebarLayout from '@/Layouts/SidebarLayout';
import { projectColor } from '@/lib/tasks';

export default function Index({ projects = [] }) {
    const [creating, setCreating] = useState(false);
    const start = () => setCreating(true);

    return (
        <SidebarLayout
            title="Projects"
            sub={`${projects.length} ${projects.length === 1 ? 'project' : 'projects'} in this workspace`}
            actions={<Button icon={Plus} onClick={start}>New project</Button>}
            fab={{ label: 'New project', onClick: start }}
        >
            {projects.length > 0 ? (
                <ul className="panel flex-none overflow-hidden">
                    {projects.map((p) => (
                        <li key={p.id} className="border-t border-hair first:border-t-0">
                            <Link href={route('projects.show', p.id)} className="flex items-center gap-3.5 px-5 py-3.5 text-sm hover:bg-weak">
                                <Tile name={p.name} color={projectColor(p.id)} size={36} />
                                <span className="min-w-0 flex-1">
                                    <span className="block truncate font-medium">{p.name}</span>
                                    {p.description && <span className="block truncate text-[13px] text-sub">{p.description}</span>}
                                </span>
                                <span className="flex-none text-[13px] text-sub">{p.tasks_count} {p.tasks_count === 1 ? 'task' : 'tasks'}</span>
                            </Link>
                        </li>
                    ))}
                </ul>
            ) : (
                <EmptyState icon={FolderKanban} title="No projects yet" text="Create a project to give your tasks a board."><Button onClick={start}>New project</Button></EmptyState>
            )}
            <CreateProjectModal show={creating} onClose={() => setCreating(false)} />
        </SidebarLayout>
    );
}
