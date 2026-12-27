import { Kanban, Target } from 'lucide-react';
import { Button, EmptyState } from '@/Components/ui';
import ProjectLayout from '@/Layouts/ProjectLayout';

export default function Goals({ project }) {
    return (
        <ProjectLayout tab="goals">
            <EmptyState icon={Target} title="Goals are coming soon" text={`Set a target for ${project.name} and link tasks to it, so you can see how the work adds up.`} className="flex-1 justify-center !border-dashed !shadow-none">
                <Button kind="stroke" icon={Kanban} href={route('projects.show', project.id)}>Go to the board</Button>
            </EmptyState>
        </ProjectLayout>
    );
}
