const http = require('http');
const app = require('../app');

function request(port, path, method, body, headers) {
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        path,
        method: method || 'GET',
        headers: headers || {}
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => {
          chunks.push(chunk);
        });
        res.on('end', () => {
          resolve({
            status: res.statusCode,
            headers: res.headers,
            body: Buffer.concat(chunks)
          });
        });
      }
    );

    req.on('error', reject);

    if (body) {
      req.write(body);
    }

    req.end();
  });
}

async function requestJson(port, path, method, body, headers) {
  const response = await request(port, path, method, body, headers);

  try {
    const json = JSON.parse(response.body.toString('utf8') || '{}');
    return { status: response.status, json, headers: response.headers };
  } catch (error) {
    throw new Error(`JSON invalide sur ${path}: ${error.message}`);
  }
}

async function run() {
  const server = app.listen(0);
  const port = server.address().port;

  try {
    const unauthorizedVehicles = await requestJson(port, '/vehicles');
    if (unauthorizedVehicles.status !== 401) {
      throw new Error('Les routes protégées doivent refuser sans token');
    }

    const login = await requestJson(
      port,
      '/auth/login',
      'POST',
      JSON.stringify({ email: 'admin@carpro.local', password: 'admin123' }),
      { 'Content-Type': 'application/json' }
    );
    if (login.status !== 200 || !login.json.token) {
      throw new Error('Connexion invalide');
    }

    const me = await requestJson(
      port,
      '/auth/me',
      'GET',
      null,
      { Authorization: `Bearer ${login.json.token}` }
    );
    if (me.status !== 200 || me.json.id !== 'usr-001' || me.json.role !== 'admin') {
      throw new Error('Profil authentifié invalide');
    }

    const authHeaders = { Authorization: `Bearer ${login.json.token}` };

    const vehicles = await requestJson(port, '/vehicles', 'GET', null, authHeaders);
    if (vehicles.status !== 200 || !Array.isArray(vehicles.json) || vehicles.json.length === 0) {
      throw new Error('Catalogue vehicules invalide');
    }

    if (typeof vehicles.json[0].thumbnail !== 'string' || !vehicles.json[0].thumbnail.length) {
      throw new Error('Thumbnail véhicule invalide');
    }

    if (!Array.isArray(vehicles.json[0].photos) || vehicles.json[0].photos.length < 3 || vehicles.json[0].photos.length > 8) {
      throw new Error('Format photos véhicule invalide');
    }

    const vehicleDetail = await requestJson(port, '/vehicles/veh-003', 'GET', null, authHeaders);
    if (
      vehicleDetail.status !== 200 ||
      vehicleDetail.json.id !== 'veh-003' ||
      typeof vehicleDetail.json.thumbnail !== 'string' ||
      !Array.isArray(vehicleDetail.json.photos)
    ) {
      throw new Error('Détail véhicule invalide');
    }

    const sales = await requestJson(port, '/sales', 'GET', null, authHeaders);
    if (sales.status !== 200 || !Array.isArray(sales.json) || sales.json.length === 0) {
      throw new Error('Liste des ventes invalide');
    }

    if (!sales.json[0].vehicle || !sales.json[0].date) {
      throw new Error('Historique des ventes invalide');
    }

    const pagedSales = await requestJson(port, '/sales?page=1&limit=1', 'GET', null, authHeaders);
    if (pagedSales.status !== 200 || pagedSales.json.length !== 1) {
      throw new Error('Pagination ventes invalide');
    }

    const daily = await requestJson(port, '/sales/stats/daily', 'GET', null, authHeaders);
    const monthly = await requestJson(port, '/sales/stats/monthly', 'GET', null, authHeaders);
    const yearly = await requestJson(port, '/sales/stats/yearly', 'GET', null, authHeaders);
    if (daily.status !== 200 || !Array.isArray(daily.json) || monthly.status !== 200 || !Array.isArray(monthly.json) || yearly.status !== 200 || !Array.isArray(yearly.json)) {
      throw new Error('Statistiques ventes invalides');
    }

    const invoice = await request(port, '/sales/sale-001/invoice', 'GET', null, authHeaders);
    if (invoice.status !== 200 || !String(invoice.headers['content-type'] || '').includes('application/pdf')) {
      throw new Error('Facture PDF invalide');
    }

    console.log('Smoke tests OK');
  } finally {
    server.close();
  }
}

run().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
