function notFound(req, res) {
  res.status(404).render('errors/404', { pageTitle: 'Página não encontrada' });
}

function errorHandler(error, req, res, next) {
  console.error(error);
  if (res.headersSent) return next(error);

  const status = Number.isInteger(error.status) ? error.status : 500;
  const message = status === 500
    ? 'Ocorreu um erro interno. Tente novamente ou consulte o registro do servidor.'
    : error.message;

  res.status(status).render('errors/500', {
    pageTitle: 'Não foi possível concluir',
    errorMessage: message
  });
}

module.exports = { notFound, errorHandler };
