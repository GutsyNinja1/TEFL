import { useEffect, useRef, useState } from 'preact/hooks';
import type { z } from 'zod';
import type { MapPrepositionsSchema } from '../content/schema';
import { speak } from '../audio/speak';
import { Picture } from './Picture';
import type { ActivityProps } from './types';

export type MapPrepositionsActivity = z.infer<typeof MapPrepositionsSchema>;

/**
 * The child hears one sentence at a time ("Put the cat under the table") and places the object:
 * tap the object, then tap the place (tablet-friendly), or drag it there. One try per sentence.
 */
export function MapPrepositions({ activity, mode, onComplete }: ActivityProps<MapPrepositionsActivity>) {
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [placed, setPlaced] = useState<Record<string, string>>({}); // objectId → slotId
  const mistakes = useRef<string[]>([]);
  const task = activity.tasks[step];

  useEffect(() => {
    if (mode !== 'print' && task) speak(task.say);
  }, [mode, step]);

  if (mode === 'print') {
    return (
      <div class="map-prep map-prep--print">
        <ol>
          {activity.tasks.map((t) => (
            <li key={t.say}>{t.say}</li>
          ))}
        </ol>
      </div>
    );
  }

  const place = (objectId: string | null, slotId: string) => {
    if (!objectId || !task) return;
    const rightObject = objectId === task.objectId;
    if (!rightObject || slotId !== task.slotId) mistakes.current.push(task.say);
    // A wrong object goes back to the tray so it is still there for its own sentence.
    if (rightObject) setPlaced({ ...placed, [objectId]: slotId });
    setSelected(null);
    const next = step + 1;
    setStep(next);
    if (next === activity.tasks.length) {
      const total = activity.tasks.length;
      onComplete({ correct: total - mistakes.current.length, total, mistakes: [...mistakes.current] });
    }
  };

  const objectIn = (slotId: string) => activity.objects.find((o) => placed[o.id] === slotId);
  const done = !task;

  return (
    <div class="map-prep">
      {task && (
        <p class="map-prep__task">
          <button type="button" class="tap-target map-prep__say" aria-label="Listen again" onClick={() => speak(task.say)}>
            🔊
          </button>
          <span>{task.say}</span>
        </p>
      )}
      <div class={`map-prep__scene${activity.scene === 'grid' ? ' map-prep__scene--grid' : ''}`}>
        {activity.scene !== 'grid' && <img class="map-prep__bg" src={activity.scene} alt="" aria-hidden="true" />}
        {activity.landmarks?.map((l) => (
          <span key={l.id} class="map-prep__landmark" style={{ left: `${l.x}%`, top: `${l.y}%` }} title={l.label}>
            <Picture image={l.image} emoji={l.emoji} class="map-prep__picture" />
            <small>{l.label}</small>
          </span>
        ))}
        {activity.slots.map((s) => {
          const o = objectIn(s.id);
          return (
            <div
              key={s.id}
              class={`map-prep__slot${selected ? ' is-ready' : ''}`}
              data-slot={s.id}
              style={{ left: `${s.x}%`, top: `${s.y}%` }}
              onClick={() => !done && place(selected, s.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (!done) place(e.dataTransfer?.getData('text/plain') || selected, s.id);
              }}
            >
              {o && <Picture image={o.image} emoji={o.emoji} class="map-prep__picture" />}
            </div>
          );
        })}
      </div>
      <div class="map-prep__objects">
        {activity.objects.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-label={o.label}
            aria-pressed={selected === o.id}
            class={`tap-target map-prep__object${selected === o.id ? ' is-selected' : ''}`}
            disabled={done || o.id in placed}
            draggable
            onClick={() => setSelected(o.id)}
            onDragStart={(e) => {
              setSelected(o.id);
              e.dataTransfer?.setData('text/plain', o.id);
            }}
          >
            <Picture image={o.image} emoji={o.emoji} class="map-prep__picture" /> {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}
