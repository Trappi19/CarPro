var express = require('express');
var router = express.Router();

/* GET home page. */
router.get('/', function(req, res) {
  res.json({
    service: 'carpro-api',
    version: '1.0.0',
    endpoints: [
      '/auth/login',
      '/auth/me',
      '/vehicles',
      '/vehicles/:id',
      '/sales',
      '/sales/:id',
      '/sales/:id/invoice',
      '/sales/stats/daily',
      '/sales/stats/monthly',
      '/sales/stats/yearly'
    ]
  });
});

module.exports = router;
