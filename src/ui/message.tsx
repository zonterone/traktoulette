type Props = { title: string; text: string };

export const Message = ({ title, text }: Props) => (
  <div role="status" className="flex flex-none flex-col gap-0.5 border-bs-2 border-fore px-5 py-3">
    <p className="text-lead leading-[1.3] font-semibold">{title}</p>
    <p className="text-ui leading-[1.3]">{text}</p>
  </div>
);
