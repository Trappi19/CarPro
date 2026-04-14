import axios from 'axios'
import './style.css'
import { Chart } from 'chart.js';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000'
})

const app = document.querySelector('#app')

app.innerHTML = `
  <main class="page-shell">
    <section class="auth-panel">
      <div class="brand-block">
        <p class="eyebrow">CarPro</p>
        <h1>Connexion</h1>
        <p class="lead">Veuillez vous connecter.</p>
      </div>

      <form id="login-form" class="login-form">
        <label for="email">Email</label>
        <input id="email" name="email" type="email" autocomplete="email" placeholder="exemple@mail.com" required />

        <label for="password">Mot de passe</label>
        <input id="password" name="password" type="password" autocomplete="current-password" placeholder="Mot de passe" required />

        <button type="submit">Se connecter</button>
      </form>

      <div id="status" class="status">En attente de connexion.</div>
    </section>

    <section class="dashboard">
      <article class="panel">
        <h2>Session</h2>
        <pre id="me-output" class="output">Aucune session chargée.</pre>
      </article>

      <article class="panel">
        <h2>Véhicules</h2>
        <div id="vehicles-output" class="cards"></div>
      </article>

      <article class="panel">
        <h2>Ventes</h2>
        <pre id="sales-output" class="output">Aucune donnée chargée.</pre>
      </article>

      <div id="sales-chart-container">
        <canvas id="sales-chart"></canvas>
        <div id="pagination-controls">
          <button id="prev-page" disabled>Précédent</button>
          <span id="current-page">Page 1</span>
          <button id="next-page">Suivant</button>
        </div>
      </div>
    </section>
  </main>
`

const form = document.querySelector('#login-form')
const statusBox = document.querySelector('#status')
const meOutput = document.querySelector('#me-output')
const vehiclesOutput = document.querySelector('#vehicles-output')
const salesOutput = document.querySelector('#sales-output')

function setStatus(message, type = 'info') {
  statusBox.dataset.state = type
  statusBox.textContent = message
}

function setToken(token) {
  localStorage.setItem('carpro_token', token)
  api.defaults.headers.common.Authorization = `Bearer ${token}`
}

function clearToken() {
  localStorage.removeItem('carpro_token')
  delete api.defaults.headers.common.Authorization
}

function loadToken() {
  const token = localStorage.getItem('carpro_token')
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`
  }
  return token
}

async function login(email, password) {
  const response = await api.post('/auth/login', { email, password })
  return response.data
}

async function getMe() {
  const response = await api.get('/auth/me')
  return response.data
}

async function getVehicles(params = {}) {
  const response = await api.get('/vehicles', { params })
  return response.data
}

async function getVehicleById(id) {
  const response = await api.get(`/vehicles/${id}`)
  return response.data
}

async function getSales() {
  const response = await api.get('/sales')
  return response.data
}

function renderMe(user) {
  meOutput.textContent = JSON.stringify(user, null, 2)
}

function renderVehicles(vehicles) {
  if (!vehicles.length) {
    vehiclesOutput.innerHTML = '<p class="empty">Aucun véhicule trouvé.</p>'
    return
  }

  vehiclesOutput.innerHTML = vehicles
    .slice(0, 6)
    .map(function (vehicle) {
      return `
        <article class="vehicle-card">
          <h3>${vehicle.brand} ${vehicle.model}</h3>
          <p>${vehicle.year}</p>
          <strong>${Number(vehicle.price).toLocaleString('fr-FR')} €</strong>
        </article>
      `
    })
    .join('')
}

function renderSales(sales) {
  salesOutput.textContent = JSON.stringify(sales.slice(0, 5), null, 2)
}

function setLoading(state) {
  salesOutput.textContent = state ? 'Chargement...' : '';
}

function renderSalesChart(sales) {
  const labels = sales.map((sale) => sale.date);
  const data = sales.map((sale) => sale.amount);

  const ctx = document.getElementById('sales-chart').getContext('2d');

  if (salesChart) {
    salesChart.destroy();
  }

  salesChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'Montant des ventes (€)',
          data,
          backgroundColor: 'rgba(75, 192, 192, 0.2)',
          borderColor: 'rgba(75, 192, 192, 1)',
          borderWidth: 1,
        },
      ],
    },
    options: {
      responsive: true,
      plugins: {
        legend: {
          position: 'top',
        },
      },
    },
  });
}

function updatePaginationControls() {
  document.getElementById('prev-page').disabled = currentPage === 1;
  document.getElementById('next-page').disabled = currentPage * itemsPerPage >= totalSales.length;
  document.getElementById('current-page').textContent = `Page ${currentPage}`;
}

async function loadSalesPage(page) {
  setLoading(true);
  const start = (page - 1) * itemsPerPage;
  const end = start + itemsPerPage;
  const sales = totalSales.slice(start, end);
  renderSalesChart(sales);
  updatePaginationControls();
  setLoading(false);
}

async function refreshSales() {
  try {
    setLoading(true);
    totalSales = await getSales();
    currentPage = 1;
    await loadSalesPage(currentPage);
  } catch (error) {
    salesOutput.textContent = 'Erreur lors du chargement des ventes.';
  } finally {
    setLoading(false);
  }
}

// Ajouter des écouteurs pour la pagination
document.getElementById('prev-page').addEventListener('click', async () => {
  if (currentPage > 1) {
    currentPage--;
    await loadSalesPage(currentPage);
  }
});

document.getElementById('next-page').addEventListener('click', async () => {
  if (currentPage * itemsPerPage < totalSales.length) {
    currentPage++;
    await loadSalesPage(currentPage);
  }
});

// Appeler refreshSales lors du chargement du tableau de bord
refreshSales();

async function refreshDashboard() {
  try {
    const [me, vehicles, sales] = await Promise.all([
      getMe(),
      getVehicles(),
      getSales()
    ])

    renderMe(me)
    renderVehicles(vehicles)
    renderSales(sales)
    setStatus(`Connecté en tant que ${me.name}.`, 'success')

    logoutButton.style.display = 'block' // Afficher le bouton de déconnexion
    form.style.display = 'none' // Cacher le formulaire de connexion

    if (vehicles[0]?.id) {
      await getVehicleById(vehicles[0].id)
    }
  } catch (error) {
    logout() // Déconnecter en cas d'erreur
  }
}

form.addEventListener('submit', async function (event) {
  event.preventDefault()

  const email = form.email.value.trim()
  const password = form.password.value.trim()

  if (!email || !password) {
    setStatus('Merci de remplir les deux champs.', 'error')
    return
  }

  try {
    setStatus('Connexion en cours...', 'info')
    const data = await login(email, password)
    setToken(data.token)
    await refreshDashboard()
  } catch (error) {
    clearToken()
    const message = error.response?.data?.error?.message || 'Identifiants invalides.'
    setStatus(message, 'error')
  }
})

loadToken()

if (api.defaults.headers.common.Authorization) {
  refreshDashboard()
}

// Ajouter un bouton de déconnexion dans l'interface utilisateur
const logoutButton = document.createElement('button');
logoutButton.textContent = 'Déconnexion';
logoutButton.id = 'logout-button';
logoutButton.style.display = 'none'; // Caché par défaut
app.querySelector('.auth-panel').appendChild(logoutButton);

// Fonction pour gérer la déconnexion
function logout() {
  clearToken();
  meOutput.textContent = 'Aucune session chargée.';
  vehiclesOutput.innerHTML = '';
  salesOutput.textContent = 'Aucune donnée chargée.';
  setStatus('Déconnecté.', 'info');
  logoutButton.style.display = 'none'; // Cacher le bouton de déconnexion
  form.style.display = 'block'; // Réafficher le formulaire de connexion
}

// Ajouter un écouteur d'événement pour le bouton de déconnexion
logoutButton.addEventListener('click', logout);
