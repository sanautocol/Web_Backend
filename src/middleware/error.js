export const errorHandler = (e, req, res, next) => {
  const status =
    e.status ||
    (e.code === 11000
      ? 409
      : ['ValidationError', 'CastError', 'MulterError', 'SyntaxError'].includes(e.name)
        ? 400
        : 500);
  if (status === 500) console.error(e);
  res
    .status(status)
    .json({
      error:
        e.code === 11000
          ? 'That name already exists'
          : status === 500
            ? 'Something went wrong on the server'
            : e.message,
    });
};
