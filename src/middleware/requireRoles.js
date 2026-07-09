import { HttpError } from "../utils/httpError.js";

export const requireRoles = (...roles) => (req, _res, next) => {
  if (!req.user) {
    next(new HttpError(401, "Authentication is required"));
    return;
  }

  if (!roles.includes(req.user.role)) {
    next(new HttpError(403, "Insufficient permissions"));
    return;
  }

  next();
};

export const requireRole = (role) => requireRoles(role);
