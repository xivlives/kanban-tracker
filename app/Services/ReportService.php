<?php

namespace App\Services;

use App\Models\Board;
use App\Models\Report;
use Illuminate\Support\Facades\Log;

class ReportService
{
    public function generateReportForBoard(Board $board): Report
    {
        Log::info('Generating report for board', ['board_id' => $board->id]);
        
        $taskStats = $this->aggregateTaskStats($board);
        
        $report = Report::updateOrCreate(
            ['board_id' => $board->id],
            [
                'total_tasks' => $taskStats['total'],
                'completed_tasks' => $taskStats['completed'],
                'pending_tasks' => $taskStats['pending'],
                'in_progress_tasks' => $taskStats['in_progress'],
                'last_generated_at' => now(),
            ]
        );
        
        Log::info('Report generated successfully', [
            'board_id' => $board->id,
            'report_id' => $report->id,
            'stats' => $taskStats
        ]);
        
        return $report;
    }

    public function generateAllReports(): array
    {
        Log::info('Generating reports for all boards');
        
        $boards = Board::all();
        $reports = [];
        
        foreach ($boards as $board) {
            $reports[] = $this->generateReportForBoard($board);
        }
        
        Log::info('All reports generated successfully', ['count' => count($reports)]);
        
        return $reports;
    }

    protected function aggregateTaskStats(Board $board): array
    {
        $tasks = $board->tasks;
        
        return [
            'total' => $tasks->count(),
            'completed' => $tasks->where('status', 'done')->count(),
            'pending' => $tasks->where('status', 'pending')->count(),
            'in_progress' => $tasks->where('status', 'in-progress')->count(),
        ];
    }
}