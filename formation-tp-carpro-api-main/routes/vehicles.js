var express = require('express');
var router = express.Router();
var dataStore = require('../lib/dataStore');

var ALLOWED_STATUS = ['for-sale', 'sold'];

function sendError(res, status, code, message, details) {
  return res.status(status).json({
    error: {
      code: code,
      message: message,
      details: details || null
    }
  });
}

function formatVehicle(vehicle) {
  return {
    id: vehicle.id,
    brand: vehicle.brand,
    model: vehicle.model,
    year: vehicle.year,
    price: vehicle.price,
    thumbnail: vehicle.thumbnail || null,
    photos: vehicle.photos || []
  };
}

router.get('/', function(req, res) {
  var vehicles = dataStore.getVehicles();
  var status = req.query.status;
  var q = req.query.q;

  if (status && ALLOWED_STATUS.indexOf(status) === -1) {
    return sendError(res, 400, 'INVALID_STATUS', 'Le parametre status est invalide.', {
      allowedValues: ALLOWED_STATUS
    });
  }

  if (status) {
    vehicles = vehicles.filter(function(vehicle) {
      return vehicle.status === status;
    });
  }

  if (q) {
    var lowered = String(q).toLowerCase();
    vehicles = vehicles.filter(function(vehicle) {
      return (
        vehicle.brand.toLowerCase().indexOf(lowered) !== -1 ||
        vehicle.model.toLowerCase().indexOf(lowered) !== -1
      );
    });
  }

  return res.json(vehicles.map(formatVehicle));
});

router.get('/:id', function(req, res) {
  var vehicleId = req.params.id;
  var vehicles = dataStore.getVehicles();
  var vehicle = vehicles.find(function(item) {
    return item.id === vehicleId;
  });

  if (!vehicle) {
    return sendError(res, 404, 'VEHICLE_NOT_FOUND', 'Vehicule introuvable.', {
      id: vehicleId
    });
  }

  return res.json(formatVehicle(vehicle));
});

module.exports = router;

