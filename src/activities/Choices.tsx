type Props = { label: string; options: string[]; chosen?: string; onChoose(option: string): void };

/** A row of big answer buttons; the chosen one stays highlighted and can be changed until Check. */
export function Choices({ label, options, chosen, onChoose }: Props) {
  return (
    <div class="choices" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o}
          type="button"
          class={`tap-target choices__option${chosen === o ? ' is-selected' : ''}`}
          aria-pressed={chosen === o}
          onClick={() => onChoose(o)}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

/** Compares a typed answer loosely: case, outer spaces and a final full stop don't matter. */
export const sameAnswer = (typed: string, answer: string) => {
  const norm = (s: string) => s.trim().replace(/\s+/g, ' ').replace(/[.!?]$/, '').toLocaleLowerCase('en');
  return norm(typed) === norm(answer);
};
