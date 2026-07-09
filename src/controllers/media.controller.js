import {
  createMedia,
  deleteMedia,
  getMedia,
  getMediaById,
  getMediaStatistics,
  updateMedia,
} from "../services/media.service.js";

export const listMedia = async (req, res) => {
  const media = await getMedia(req.user.id, req.validatedQuery);
  res.json(media);
};

export const getMediaItem = async (req, res) => {
  const media = await getMediaById(req.user.id, req.validatedParams.id);
  res.json(media);
};

export const postMedia = async (req, res) => {
  const media = await createMedia(req.user.id, req.validatedBody);
  res.status(201).json(media);
};

export const patchMedia = async (req, res) => {
  const media = await updateMedia(req.user.id, req.validatedParams.id, req.validatedBody);
  res.json(media);
};

export const removeMedia = async (req, res) => {
  await deleteMedia(req.user.id, req.validatedParams.id);
  res.status(204).send();
};

export const getMediaStats = async (req, res) => {
  const statistics = await getMediaStatistics(req.user.id);
  res.json(statistics);
};
