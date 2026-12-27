type Props = { label: string; href: string };

export const TextLink = ({ label, href }: Props) => (
  <a
    href={href}
    target="_blank"
    rel="noreferrer"
    className="inline-flex min-block-11 items-center text-ui font-semibold whitespace-nowrap text-signal underline underline-offset-4"
  >
    {label}
  </a>
);
