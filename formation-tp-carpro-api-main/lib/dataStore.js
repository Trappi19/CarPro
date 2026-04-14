const fs = require('fs');
const path = require('path');

function readJsonFile(relativePath) {
  const filePath = path.join(__dirname, '..', relativePath);
  const content = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(content);
}

function getVehicles() {
  return readJsonFile(path.join('data', 'vehicles.json'));
}

function getSales() {
  return readJsonFile(path.join('data', 'sales.json'));
}

function getUsers() {
  return readJsonFile(path.join('data', 'users.json'));
}

module.exports = {
  getVehicles,
  getSales,
  getUsers
};

