import { useMemo } from 'react';
import { useTasksStore } from '@/shared/stores/tasks.store';
import { KIND_LABEL, useDeadlinesStore } from '@/shared/stores/deadlines.store';

/** One row on the timeline, from a task with a due date or from the deadlines table. */
export interface TimelineItem {
  key: string;
  title: string;
  due: string;
  label: string;
  origin: 'task' | 'notion' | 'manual';
  url: string | null;
  onDone: () => Promise<void>;
  onRemove?: () => Promise<void>;
}


/** Open tasks with a due date and open deadlines, merged and sorted by date. */
export function useTimelineItems(): { items: TimelineItem[]; notReady: boolean } {
  const tasks = useTasksStore((s) => s.items);
  const toggleTask = useTasksStore((s) => s.toggle);
  const deadlines = useDeadlinesStore((s) => s.items);
  const notReady = useDeadlinesStore((s) => s.notReady);
  const toggleDeadline = useDeadlinesStore((s) => s.toggle);
  const removeDeadline = useDeadlinesStore((s) => s.remove);

  const items = useMemo(() => {
    const fromTasks: TimelineItem[] = tasks
      .filter((t) => !t.done && t.due)
      .map((t) => ({
        key: `task-${t.id}`,
        title: t.title,
        due: t.due!.slice(0, 10),
        label: '할 일',
        origin: 'task',
        url: null,
        onDone: async () => {
          await toggleTask(t.id, true);
        },
      }));
    const fromDeadlines: TimelineItem[] = deadlines
      .filter((d) => !d.done)
      .map((d) => ({
        key: `deadline-${d.id}`,
        title: d.title,
        due: d.due_date,
        label: KIND_LABEL[d.kind],
        origin: d.source,
        url: d.url,
        onDone: () => toggleDeadline(d.id, true),
        onRemove: d.source === 'manual' ? () => removeDeadline(d.id) : undefined,
      }));
    return [...fromTasks, ...fromDeadlines].sort((a, b) => a.due.localeCompare(b.due) || a.title.localeCompare(b.title));
  }, [tasks, deadlines, toggleTask, toggleDeadline, removeDeadline]);

  return { items, notReady };
}
