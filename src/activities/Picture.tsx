type Props = { image?: string; emoji?: string; class?: string };

/** Shows a ChatGPT image when it exists, otherwise the emoji placeholder. Decorative: words carry the meaning. */
export function Picture({ image, emoji, class: cls }: Props) {
  if (image) return <img class={cls} src={image} alt="" aria-hidden="true" />;
  return (
    <span class={cls} aria-hidden="true">
      {emoji}
    </span>
  );
}
