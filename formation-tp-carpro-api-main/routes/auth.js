var express = require('express');
var jwt = require('jsonwebtoken');
const {getUsers} = require("../lib/dataStore");
var router = express.Router();

var JWT_SECRET = process.env.JWT_SECRET || 'carpro-api-secret';
var JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '8h';

function sendError(res, status, code, message, details) {
  return res.status(status).json({
    error: {
      code: code,
      message: message,
      details: details || null
    }
  });
}

function buildUserResponse(user) {
  return {
    id: user.id,
    name: user.name,
    role: user.role
  };
}

router.post('/login', function(req, res) {
  var email = req.body.email || req.body.username || req.body.identifier;
  var password = req.body.password;
  var users = getUsers();
  var user = users.find(function(item) {
    return item.email === email && item.password === password;
  });

  if (!email || !password) {
    return sendError(res, 400, 'INVALID_CREDENTIALS', 'Les identifiants sont incomplets.');
  }

  if (!user) {
    return sendError(res, 401, 'INVALID_CREDENTIALS', 'Identifiants invalides.');
  }

  var token = jwt.sign(
    {
      sub: user.id,
      name: user.name,
      role: user.role
    },
    JWT_SECRET,
    {
      expiresIn: JWT_EXPIRES_IN
    }
  );

  return res.json({
    token: token
  });
});

router.get('/me', function(req, res) {
  if (!req.user) {
    return sendError(res, 401, 'INVALID_TOKEN', 'Token invalide.');
  }

  return res.json(buildUserResponse(req.user));
});

module.exports = router;


