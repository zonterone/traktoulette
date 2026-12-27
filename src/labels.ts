export const genreName = (slug: string) =>
  slug
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

export const duration = (minutes: number) => {
  const hours = `${Math.floor(minutes / 60)}h`;
  return minutes % 60 === 0 ? hours : `${hours} ${minutes % 60}m`;
};
