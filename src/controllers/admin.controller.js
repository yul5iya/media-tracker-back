import {
  createAdminGenre,
  deleteAdminGenre,
  getAdminStatistics,
  getAdminUserDetails,
  listAdminGenres,
  listAdminUsers,
  updateAdminGenre,
  updateUserRole,
  updateUserStatus,
} from "../services/admin.service.js";

export const checkAdminAccess = async (_req, res) => {
  res.json({
    status: "ok",
    message: "Administrator access confirmed",
  });
};

export const getUsers = async (req, res) => {
  const users = await listAdminUsers(req.validatedQuery);
  res.json(users);
};

export const getUserById = async (req, res) => {
  const user = await getAdminUserDetails(req.validatedParams.id);
  res.json(user);
};

export const patchUserStatus = async (req, res) => {
  const user = await updateUserStatus(req.user.id, req.validatedParams.id, req.validatedBody.status);
  res.json(user);
};

export const patchUserRole = async (req, res) => {
  const user = await updateUserRole(req.user.id, req.validatedParams.id, req.validatedBody.role);
  res.json(user);
};

export const getGenres = async (req, res) => {
  const genres = await listAdminGenres(req.validatedQuery);
  res.json(genres);
};

export const postGenre = async (req, res) => {
  const genre = await createAdminGenre(req.validatedBody);
  res.status(201).json(genre);
};

export const patchGenre = async (req, res) => {
  const genre = await updateAdminGenre(req.validatedParams.id, req.validatedBody);
  res.json(genre);
};

export const deleteGenre = async (req, res) => {
  await deleteAdminGenre(req.validatedParams.id);
  res.status(204).send();
};

export const getStatistics = async (_req, res) => {
  const statistics = await getAdminStatistics();
  res.json(statistics);
};
