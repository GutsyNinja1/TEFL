import { ActivityHost } from '../activities/ActivityHost';
import type { Unit } from '../content/schema';

type Props = {
  units: Unit[];
  unitId: string;
  lessonId: string;
  /** Defaults to the browser's print dialog. */
  onPrint?(): void;
};

const ignore = () => {};

/** A4 print page for one lesson: the child's name line and every printable activity in print mode. */
export function PrintView({ units, unitId, lessonId, onPrint }: Props) {
  const unit = units.find(u => u.id === unitId);
  const lesson = unit?.lessons.find(l => l.id === lessonId);
  if (!unit || !lesson) {
    return (
      <main class="print-page">
        <p role="alert">This lesson was not found. <span lang="tr">Bu ders bulunamadı.</span></p>
        <a href="#/" class="print-page__back">⬅️ Teacher view</a>
      </main>
    );
  }
  const printable = lesson.activities.filter(a => a.printable);
  return (
    <main class="print-page">
      <div class="print-page__toolbar no-print">
        <a href="#/" class="print-page__back">⬅️ Teacher view</a>
        <button type="button" class="tap-target" onClick={() => (onPrint ? onPrint() : window.print())}>
          🖨️ Yazdır / Print
        </button>
      </div>
      <header class="print-page__header">
        <h1>{`Unit ${unit.order}: ${unit.title} · ${lesson.title}`}</h1>
        <p class="print-page__name">Name / Adı: <span class="print-page__name-line" aria-hidden="true"></span></p>
      </header>
      {printable.length === 0 ? (
        <p>This lesson has no printable pages.</p>
      ) : (
        printable.map(a => <ActivityHost key={a.id} activity={a} mode="print" onResult={ignore} />)
      )}
    </main>
  );
}
