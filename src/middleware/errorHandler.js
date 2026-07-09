export const errorHandler = (err, _req, res, _next) => {
  const statusCode = Number.isInteger(err.statusCode) ? err.statusCode : 500;

  const response = {
    message: statusCode === 500 ? "Internal server error" : err.message,
  };

  if (err.details) {
    response.errors = err.details;
  }

  if (process.env.NODE_ENV !== "production" && statusCode === 500) {
    response.errors = [{ message: err.message }];
  }

  res.status(statusCode).json(response);
};
