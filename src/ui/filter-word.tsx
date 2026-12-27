type Props = { name: string; value: string; isSet: boolean; isOpen: boolean; onClick: () => void };

const reveal = (word: HTMLButtonElement | null) => word?.scrollIntoView({ block: "nearest" });

export const FilterWord = ({ name, value, isSet, isOpen, onClick }: Props) => (
  <button
    ref={isOpen ? reveal : undefined}
    type="button"
    aria-label={`${name}: ${value}`}
    aria-expanded={isOpen}
    data-set={isSet}
    onClick={onClick}
    className="min-block-11 max-inline-full min-inline-11 scroll-my-1 text-start uppercase underline decoration-dotted decoration-[3px] underline-offset-[0.12em] not-aria-expanded:text-fore not-aria-expanded:data-[set=true]:text-signal data-[set=true]:decoration-solid aria-expanded:bg-signal aria-expanded:text-ground"
  >
    {value}
  </button>
);
