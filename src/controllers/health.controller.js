export const getHealth = (_req, res) => {
  res.json({
    status: "ok",
    message: "MediaTracker API is running",
  });
};
