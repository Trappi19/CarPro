var express = require('express');
var fs = require('fs');
var path = require('path');
var router = express.Router();
var dataStore = require('../lib/dataStore');

var DAY_MS = 24 * 60 * 60 * 1000;

function sendError(res, status, code, message, details) {
  return res.status(status).json({
    error: {
      code: code,
      message: message,
      details: details || null
    }
  });
}

function normalizeVehicle(vehicle, fallbackId) {
  if (!vehicle) {
    return {
      id: fallbackId,
      thumbnail: null,
      photos: []
    };
  }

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

function formatSale(sale, vehicles) {
  var vehicle = vehicles.find(function(item) {
    return item.id === sale.vehicleId;
  });

  return {
    id: sale.id,
    vehicle: normalizeVehicle(vehicle, sale.vehicleId),
    client: sale.client,
    date: sale.soldAt,
    amount: sale.amount
  };
}

function toUtcDateKey(date) {
  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, '0'),
    String(date.getUTCDate()).padStart(2, '0')
  ].join('-');
}

function parseUtcDate(dateString) {
  return new Date(dateString + 'T00:00:00Z');
}

function paginate(items, page, limit) {
  var parsedPage = parseInt(page, 10);
  var parsedLimit = parseInt(limit, 10);

  if (!parsedPage || !parsedLimit || parsedPage < 1 || parsedLimit < 1) {
    return items;
  }

  var start = (parsedPage - 1) * parsedLimit;
  return items.slice(start, start + parsedLimit);
}

function aggregateBy(items, keyFactory) {
  var buckets = {};

  items.forEach(function(item) {
    var key = keyFactory(item);
    if (!buckets[key]) {
      buckets[key] = {
        count: 0,
        total: 0
      };
    }

    buckets[key].count += 1;
    buckets[key].total += Number(item.amount) || 0;
  });

  return buckets;
}

function resolveInvoicePath(invoicePath) {
  if (!invoicePath || typeof invoicePath !== 'string') {
    return null;
  }

  var normalizedRelativePath = invoicePath.replace(/^\/+/, '');
  if (normalizedRelativePath.indexOf('invoices/') !== 0) {
    return null;
  }

  var publicDir = path.resolve(__dirname, '..', 'public');
  var invoiceFilePath = path.resolve(publicDir, normalizedRelativePath);
  var invoiceRoot = path.resolve(publicDir, 'invoices');

  if (invoiceFilePath.indexOf(invoiceRoot) !== 0) {
    return null;
  }

  return invoiceFilePath;
}

router.get('/', function(req, res) {
  var sales = dataStore.getSales();
  var vehicles = dataStore.getVehicles();
  var vehicleId = req.query.vehicleId;

  if (vehicleId) {
    sales = sales.filter(function(sale) {
      return sale.vehicleId === vehicleId;
    });
  }

  sales = paginate(sales, req.query.page, req.query.limit);

  return res.json(sales.map(function(sale) {
    return formatSale(sale, vehicles);
  }));
});

router.get('/stats/daily', function(req, res) {
  var sales = dataStore.getSales();
  var now = new Date();
  var todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  var startUtc = todayUtc - (29 * DAY_MS);
  var filtered = sales.filter(function(sale) {
    var saleUtc = parseUtcDate(sale.soldAt).getTime();
    return saleUtc >= startUtc && saleUtc <= todayUtc;
  });

  var buckets = aggregateBy(filtered, function(sale) {
    return toUtcDateKey(parseUtcDate(sale.soldAt));
  });

  return res.json(Object.keys(buckets).sort().map(function(date) {
    return {
      date: date,
      count: buckets[date].count,
      total: buckets[date].total
    };
  }));
});

router.get('/stats/monthly', function(req, res) {
  var sales = dataStore.getSales();
  var now = new Date();
  var currentIndex = now.getUTCFullYear() * 12 + now.getUTCMonth();
  var minIndex = currentIndex - 11;
  var filtered = sales.filter(function(sale) {
    var saleDate = parseUtcDate(sale.soldAt);
    var saleIndex = saleDate.getUTCFullYear() * 12 + saleDate.getUTCMonth();
    return saleIndex >= minIndex && saleIndex <= currentIndex;
  });

  var buckets = aggregateBy(filtered, function(sale) {
    var saleDate = parseUtcDate(sale.soldAt);
    return [
      saleDate.getUTCFullYear(),
      String(saleDate.getUTCMonth() + 1).padStart(2, '0')
    ].join('-');
  });

  return res.json(Object.keys(buckets).sort().map(function(month) {
    return {
      month: month,
      count: buckets[month].count,
      total: buckets[month].total
    };
  }));
});

router.get('/stats/yearly', function(req, res) {
  var sales = dataStore.getSales();
  var buckets = aggregateBy(sales, function(sale) {
    return String(parseUtcDate(sale.soldAt).getUTCFullYear());
  });

  return res.json(Object.keys(buckets).sort().map(function(year) {
    return {
      year: Number(year),
      count: buckets[year].count,
      total: buckets[year].total
    };
  }));
});

router.get('/:id/invoice', function(req, res) {
  var saleId = req.params.id;
  var sales = dataStore.getSales();
  var sale = sales.find(function(item) {
    return item.id === saleId;
  });

  if (!sale) {
    return sendError(res, 404, 'SALE_NOT_FOUND', 'Vente introuvable.', {
      id: saleId
    });
  }

  var invoiceFilePath = resolveInvoicePath(sale.invoicePath);
  if (!invoiceFilePath || !fs.existsSync(invoiceFilePath)) {
    return sendError(res, 404, 'INVOICE_NOT_FOUND', 'Facture introuvable.', {
      id: saleId
    });
  }

  return res.sendFile(invoiceFilePath);
});

router.get('/:id', function(req, res) {
  var saleId = req.params.id;
  var sales = dataStore.getSales();
  var vehicles = dataStore.getVehicles();
  var sale = sales.find(function(item) {
    return item.id === saleId;
  });

  if (!sale) {
    return sendError(res, 404, 'SALE_NOT_FOUND', 'Vente introuvable.', {
      id: saleId
    });
  }

  return res.json(formatSale(sale, vehicles));
});

module.exports = router;

