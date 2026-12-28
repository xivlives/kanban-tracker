import { Kanban, Target } from 'lucide-react';
import { Button, EmptyState } from '@/Components/ui';
import BoardLayout from '@/Layouts/BoardLayout';

export default function Goals({ board }) {
    return (
        <BoardLayout tab="goals">
            <EmptyState icon={Target} title="Goals are coming soon" text={`Set a target for ${board.name} and link tasks to it, so you can see how the work adds up.`} className="flex-1 justify-center !border-dashed !shadow-none">
                <Button kind="stroke" icon={Kanban} href={route('boards.show', board.id)}>Go to the board</Button>
            </EmptyState>
        </BoardLayout>
    );
}
