import { useEffect, useRef, useState } from 'react';
import { Star, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { STATUS_LABEL, statusPatch } from '@/lib/books';
import { localDate } from '@/lib/time';
import { cn } from '@/lib/utils';
import { useLearningStore, type Book } from '@/shared/stores/learning.store';
import { useToastStore } from '@/shared/stores/toast.store';
import { BookCover } from './BookCover';
import { StatusPicker } from './BookSearch';

export function BookSheet({ book, onClose }: { book: Book; onClose: () => void }) {
  const { updateBook, removeBook } = useLearningStore();
  const toast = useToastStore((s) => s.add);
  const [note, setNote] = useState(book.note ?? '');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const progress = book.progress ?? 0;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 md:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="book-sheet-title"
        onClick={(e) => e.stopPropagation()}
        className="animate-pop max-h-[90vh] w-full max-w-[560px] overflow-y-auto rounded-t-2xl border border-border bg-card p-5 md:rounded-2xl md:p-6"
      >
        <div className="flex gap-5">
          <div className="w-24 shrink-0 md:w-28">
            <BookCover title={book.title} cover={book.cover} />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex items-start justify-between gap-2">
              <h2 id="book-sheet-title" className="font-heading text-xl leading-snug font-black">
                {book.title}
              </h2>
              <button ref={closeRef} type="button" onClick={onClose} aria-label="닫기" className="grid size-9 shrink-0 place-items-center rounded-md hover:bg-muted">
                <X size={18} aria-hidden />
              </button>
            </div>
            {book.author && <p className="text-sm text-muted-foreground">{book.author}</p>}
            <p className="text-xs text-subtle-foreground">
              {[book.pages && `${book.pages}쪽`, book.startedAt && `${book.startedAt} 시작`, book.finishedAt && `${book.finishedAt} 완독`]
                .filter(Boolean)
                .join(' · ')}
            </p>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-5">
          <StatusPicker
            value={book.status}
            onChange={async (s) => {
              if (await updateBook(book.id, statusPatch(book, s, localDate()))) toast(`'${book.title}' 저장했어요 · ${STATUS_LABEL[s]}`, 'success');
            }}
            label="읽기 상태"
          />

          {book.status === 'reading' && (
            <div className="flex flex-col gap-2">
              <label htmlFor="book-progress" className="flex justify-between text-sm font-bold">
                <span>진행률</span>
                <span className="font-mono text-primary">{progress}%</span>
              </label>
              <input
                id="book-progress"
                type="range"
                min={0}
                max={100}
                step={5}
                defaultValue={progress}
                onPointerUp={(e) => updateBook(book.id, { progress: Number(e.currentTarget.value) })}
                onKeyUp={(e) => updateBook(book.id, { progress: Number(e.currentTarget.value) })}
                className="accent-[var(--primary)]"
              />
              {book.pages && <span className="text-xs text-muted-foreground">약 {Math.round((book.pages * progress) / 100)}쪽 / {book.pages}쪽</span>}
            </div>
          )}

          {book.status === 'completed' && (
            <div className="flex flex-wrap items-center gap-5">
              <div className="flex flex-col gap-1.5">
                <span className="text-sm font-bold">별점</span>
                <div role="radiogroup" aria-label="별점" className="flex">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      role="radio"
                      aria-checked={book.rating === n}
                      aria-label={`${n}점`}
                      onClick={() => updateBook(book.id, { rating: book.rating === n ? null : n })}
                      className="grid size-9 place-items-center"
                    >
                      <Star size={20} aria-hidden className={cn((book.rating ?? 0) >= n ? 'fill-warning text-warning' : 'text-input')} />
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="book-finished" className="text-sm font-bold">
                  다 읽은 날
                </label>
                <input
                  id="book-finished"
                  type="date"
                  value={book.finishedAt ?? ''}
                  max={localDate()}
                  onChange={(e) => e.target.value && updateBook(book.id, { finishedAt: e.target.value })}
                  className="min-h-10 rounded-md border border-input bg-background px-3 text-sm"
                />
              </div>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label htmlFor="book-note" className="text-sm font-bold">
              한 줄 메모
            </label>
            <textarea
              id="book-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              onBlur={() => note !== (book.note ?? '') && updateBook(book.id, { note: note.trim() || null })}
              placeholder="기억하고 싶은 문장이나 느낀 점"
              className="rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
            />
          </div>

          <div className="flex justify-end">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                if (!confirmDelete) return setConfirmDelete(true);
                removeBook(book.id);
                onClose();
              }}
              className={cn(confirmDelete && 'text-danger')}
            >
              <Trash2 size={14} aria-hidden />
              {confirmDelete ? '한 번 더 누르면 지워요' : '서재에서 빼기'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
