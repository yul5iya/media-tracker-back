import { loginUser, registerUser } from "../services/auth.service.js";

export const register = async (req, res) => {
  const result = await registerUser(req.validatedBody);
  res.status(201).json(result);
};

export const login = async (req, res) => {
  const result = await loginUser(req.validatedBody);
  res.json(result);
};

export const getCurrentUser = async (req, res) => {
  res.json({ user: req.user });
};
