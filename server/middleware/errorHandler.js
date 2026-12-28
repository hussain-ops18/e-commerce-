/**
 * Centralized Express error handler.
 */
export function errorHandler(err, _req, res, _next) {
  if (err?.name === 'ValidationError') {
    const messages = Object.values(err.errors || {}).map((e) => e.message);
    return res.status(400).json({ message: messages[0] || 'Validation failed', errors: messages });
  }

  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    return res.status(409).json({ message: `A record with this ${field} already exists.` });
  }

  if (err?.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid resource ID format.' });
  }

  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ message: 'Image file size must be 5 MB or less.' });
  }

  const statusCode = err?.statusCode || 500;
  return res.status(statusCode).json({
    message: err?.message || 'Internal server error',
  });
}
