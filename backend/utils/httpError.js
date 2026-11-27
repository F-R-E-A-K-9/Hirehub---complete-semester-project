// Small helper so controllers/middleware can throw errors that carry an HTTP status.
export const httpError = (status, message) => {
  const err = new Error(message);
  err.status = status;
  return err;
};
