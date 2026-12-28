import { useState } from 'react';
import { Link } from '@inertiajs/react';
import { ChevronRight, FolderKanban, Plus, SquareKanban } from 'lucide-react';
import CreateProjectModal from '@/Components/CreateProjectModal';
import { Button, EmptyState, IconButton, Tile } from '@/Components/ui';
import SidebarLayout from '@/Layouts/SidebarLayout';
import { boardColor } from '@/lib/tasks';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

function ProjectCard({ project }) {
    const boards = project.boards ?? [];
    const tasks = boards.reduce((n, b) => n + (b.tasks_count || 0), 0);

    return (
        <article className="panel flex flex-col gap-4 p-5 max-sm:gap-3 max-sm:p-4">
            <Link href={route('projects.show', project.id)} className="group flex items-start gap-3 -outline-offset-2">
                <span className="mt-px inline-flex h-10 w-10 flex-none items-center justify-center rounded-xl border border-line text-trac-800">
                    <FolderKanban size={19} strokeWidth={1.8} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                        <span className="truncate text-base font-semibold leading-[22px] tracking-tight group-hover:text-trac-800">{project.name}</span>
                        <ChevronRight size={15} strokeWidth={2} aria-hidden className="flex-none text-mute group-hover:text-trac-800" />
                    </span>
                    <span className="block text-[13px] leading-[18px] text-sub">{plural(project.boards_count ?? boards.length, 'board')} · {plural(tasks, 'task')}</span>
                </span>
            </Link>
            {project.description && <p className="line-clamp-2 text-sm text-sub">{project.description}</p>}
            {boards.length > 0 && (
                <ul className="flex flex-col gap-px overflow-hidden rounded-xl border border-hair bg-hair">
                    {boards.slice(0, 5).map((board) => (
                        <li key={board.id}>
                            <Link href={route('boards.show', board.id)} className="flex items-center gap-2.5 bg-white px-3 py-2.5 text-sm -outline-offset-2 hover:bg-weak">
                                <Tile name={board.name} color={boardColor(board.id)} size={22} />
                                <span className="min-w-0 flex-1 truncate font-medium">{board.name}</span>
                                <span className="flex-none text-[13px] tabular-nums text-sub">{board.tasks_count || 0}</span>
                            </Link>
                        </li>
                    ))}
                    {boards.length > 5 && (
                        <li className="bg-white px-3 py-2 text-[13px] text-sub">
                            <Link href={route('projects.show', project.id)} className="hover:text-ink">+ {boards.length - 5} more</Link>
                        </li>
                    )}
                </ul>
            )}
            {boards.length === 0 && (
                <p className="flex items-center gap-2 rounded-xl border border-dashed border-line px-3 py-3 text-sm text-sub">
                    <SquareKanban size={16} strokeWidth={1.8} aria-hidden className="text-mute" />No boards yet.
                </p>
            )}
        </article>
    );
}

export default function ProjectsIndex({ projects = [] }) {
    const [creating, setCreating] = useState(false);
    const add = () => setCreating(true);

    return (
        <SidebarLayout
            title="Projects" sub="Each project holds the boards your meetings and sprints create."
            bodyClass="gap-5 max-sm:gap-4"
            actions={<Button icon={Plus} onClick={add}>New project</Button>}
            phoneAction={<IconButton icon={Plus} label="New project" onClick={add} />}
        >
            {projects.length === 0 ? (
                <EmptyState icon={FolderKanban} title="No projects yet" text="A project is where boards live — one per client, per product, or however you work.">
                    <Button icon={Plus} onClick={add}>New project</Button>
                </EmptyState>
            ) : (
                <div className="grid gap-4 max-sm:gap-3 xl:grid-cols-2">
                    {projects.map((project) => <ProjectCard key={project.id} project={project} />)}
                </div>
            )}
            <CreateProjectModal show={creating} onClose={() => setCreating(false)} />
        </SidebarLayout>
    );
}
