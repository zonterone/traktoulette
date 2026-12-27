import type { Movie } from "../movie";
import { useImdbRating } from "../use-imdb-rating";

type Props = { movie: Movie };

export const Ratings = ({ movie: { id, ratingPercent } }: Props) => {
  const imdb = useImdbRating(id);
  if (ratingPercent === null && imdb === null) return null;

  return (
    <p className="mbs-0.5 flex flex-wrap gap-x-5 text-ui leading-[1.4] font-semibold">
      {ratingPercent !== null && <span>{`Trakt ${ratingPercent}%`}</span>}
      {imdb !== null && <span>{`IMDb ${imdb.toFixed(1)}`}</span>}
    </p>
  );
};
