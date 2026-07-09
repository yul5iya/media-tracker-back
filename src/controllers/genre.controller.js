import { getGenres } from "../services/genre.service.js";

export const listGenres = async (_req, res) => {
  const genres = await getGenres();
  res.json({ items: genres });
};
