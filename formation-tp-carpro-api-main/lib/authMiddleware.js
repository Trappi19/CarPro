var jwt = require('jsonwebtoken');
var dataStore = require('./dataStore');

var JWT_SECRET = process.env.JWT_SECRET || 'carpro-api-secret';

function sendError(res, status, code, message, details) {
  return res.status(status).json({
    error: {
      code: code,
      message: message,
      details: details || null
    }
  });
}

function getBearerToken(req) {
  var header = req.headers.authorization || '';
  var parts = header.split(' ');

  if (parts.length !== 2 || parts[0] !== 'Bearer') {
    return null;
  }

  return parts[1];
}

function isPublicRoute(req) {
  return req.method === 'POST' && req.path === '/auth/login';
}

function authMiddleware(req, res, next) {
  if (isPublicRoute(req)) {
    return next();
  }

  var token = getBearerToken(req);
  if (!token) {
    return sendError(res, 401, 'MISSING_TOKEN', 'Token d\'authentification manquant.');
  }

  try {
    var payload = jwt.verify(token, JWT_SECRET);
    var users = dataStore.getUsers();
    var user = users.find(function(item) {
      return item.id === payload.sub;
    });

    if (!user) {
      return sendError(res, 401, 'INVALID_TOKEN', 'Token invalide.');
    }

    req.user = {
      id: user.id,
      name: user.name,
      role: user.role
    };
    req.auth = payload;

    return next();
  } catch (error) {
    return sendError(res, 401, 'INVALID_TOKEN', 'Token invalide.');
  }
}

module.exports = authMiddleware;

