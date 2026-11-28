exports.notFound = (req, res) =>
  req.originalUrl.startsWith('/api')
    ? res.status(404).json({ success: false, message: 'Route not found.' })
    : res.status(404).render('error', { message: 'Page not found.' });

// Never leaks stack traces, secrets or DB details to the client.
exports.errorHandler = (err, req, res, next) => {
  console.error(err.message);
  const status = err.status || 500;
  const message = status === 500 ? 'Something went wrong on our side. Please try again.' : err.message;
  if (req.originalUrl.startsWith('/api')) return res.status(status).json({ success: false, message });
  res.status(status).render('error', { message });
};
