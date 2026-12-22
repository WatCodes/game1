/** Field Manual button. Sits beside mute, where a lost player will look. */
export function HelpButton({ onOpen }: { onOpen: () => void }) {
  return (
    <button className="btn flex h-8 w-8 items-center justify-center !rounded-full font-display text-[16px] leading-none" onClick={onOpen} aria-label="Open the field manual">
      ?
    </button>
  );
}
