// E-Waste Management System - Frontend controller

// Global State
const state = {
  currentView: 'dashboard',
  users: [],
  centers: [],
  items: [],
  collections: [],
  recycling: [],
  reports: {
    collectionByCenter: [],
    recyclingByCenter: [],
    monthlyTrends: [],
    userContributions: []
  },
  searchQueries: {
    users: '',
    centers: '',
    items: '',
    collections: '',
    recycling: ''
  },
  filters: {
    itemCategory: '',
    collectionCenter: '',
    recyclingCenter: ''
  },
  pagination: {
    users: { page: 1, limit: 5 },
    centers: { page: 1, limit: 5 },
    items: { page: 1, limit: 5 },
    collections: { page: 1, limit: 5 },
    recycling: { page: 1, limit: 5 }
  },
  charts: {
    trends: null,
    centers: null
  },
  deleteTarget: {
    type: '', // 'users', 'centers', 'items', 'collections', 'recycling'
    id: null
  }
};

// Bootstrap Modals Instances
let modals = {};

// API Helpers
async function apiRequest(endpoint, options = {}) {
  try {
    const response = await fetch(`/api${endpoint}`, {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers
      },
      ...options
    });
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'Something went wrong.');
    }
    return data;
  } catch (error) {
    showToast(error.message, 'danger');
    throw error;
  }
}

// Toast System
function showToast(message, type = 'success') {
  const wrapper = document.getElementById('toast-wrapper');
  const id = 'toast-' + Date.now();
  
  const icon = type === 'success' ? 'fa-circle-check' : 'fa-circle-exclamation';
  const headerText = type === 'success' ? 'Success' : 'Error';
  const bgClass = type === 'success' ? 'bg-success' : 'bg-danger';

  const html = `
    <div id="${id}" class="toast toast-custom border-0" role="alert" aria-live="assertive" aria-atomic="true">
      <div class="toast-header ${bgClass} text-white border-0">
        <i class="fa-solid ${icon} me-2"></i>
        <strong class="me-auto">${headerText}</strong>
        <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close" onclick="this.closest('.toast').remove()"></button>
      </div>
      <div class="toast-body">
        ${message}
      </div>
    </div>
  `;
  
  wrapper.insertAdjacentHTML('beforeend', html);
  const toastEl = document.getElementById(id);
  const bsToast = new bootstrap.Toast(toastEl, { delay: 4000 });
  bsToast.show();
  
  toastEl.addEventListener('hidden.bs.toast', () => {
    toastEl.remove();
  });
}

// SPA Routing
function switchView(viewId) {
  state.currentView = viewId;
  
  // Update nav link classes
  document.querySelectorAll('.nav-link-custom').forEach(link => {
    if (link.getAttribute('data-view') === viewId) {
      link.classList.add('active');
    } else {
      link.classList.remove('active');
    }
  });

  // Toggle visible views
  document.querySelectorAll('.app-view').forEach(view => {
    if (view.id === `view-${viewId}`) {
      view.classList.add('active');
    } else {
      view.classList.remove('active');
    }
  });

  // Update Topbar Title text
  const titleMap = {
    dashboard: 'Dashboard Overview',
    users: 'User Management',
    centers: 'Collection Center Management',
    items: 'E-Waste Item Catalog',
    collections: 'Collection Records',
    recycling: 'Recycling Activity Records',
    reports: 'Reports & Environmental Impact'
  };
  document.getElementById('current-view-title').innerText = titleMap[viewId] || 'System Portal';

  // Load specific view data
  loadViewData(viewId);
}

// Load views data
async function loadViewData(viewId) {
  try {
    if (viewId === 'dashboard') {
      await fetchDashboardStats();
    } else if (viewId === 'users') {
      state.users = await apiRequest('/users');
      renderUsersTable();
    } else if (viewId === 'centers') {
      state.centers = await apiRequest('/centers');
      renderCentersTable();
    } else if (viewId === 'items') {
      state.items = await apiRequest('/items');
      renderItemsTable();
    } else if (viewId === 'collections') {
      state.collections = await apiRequest('/collections');
      await populateFilterDropdowns();
      renderCollectionsTable();
    } else if (viewId === 'recycling') {
      state.recycling = await apiRequest('/recycling');
      await populateFilterDropdowns();
      renderRecyclingTable();
    } else if (viewId === 'reports') {
      state.reports = await apiRequest('/reports');
      renderReports();
    }
  } catch (err) {
    console.error('Error loading data for view:', viewId, err);
  }
}

// ==========================================
// 1. DASHBOARD COMPONENT
// ==========================================
async function fetchDashboardStats() {
  const stats = await apiRequest('/dashboard/stats');
  
  // Set UI stats card values
  document.getElementById('stat-users').innerText = stats.totalUsers;
  document.getElementById('stat-centers').innerText = stats.totalCenters;
  document.getElementById('stat-collected').innerText = stats.totalCollectedWeight.toFixed(1) + ' kg';
  document.getElementById('stat-recycled').innerText = stats.totalRecycledWeight.toFixed(1) + ' kg';
  
  // Update DB indicator tag text
  const tag = document.getElementById('db-status-badge');
  tag.innerHTML = `<i class="fa-solid fa-database me-1"></i> Mode: ${stats.databaseMode}`;
  if (stats.databaseMode.includes('Fallback')) {
    tag.className = 'db-status-badge badge bg-warning-subtle text-warning border border-warning-subtle py-2 px-3';
  } else {
    tag.className = 'db-status-badge badge bg-success-subtle text-success border border-success-subtle py-2 px-3';
  }

  // Activity Timeline renderer
  const timeline = document.getElementById('recent-activities-timeline');
  if (!stats.recentActivities || stats.recentActivities.length === 0) {
    timeline.innerHTML = '<div class="text-center py-4 text-muted"><i class="fa-solid fa-circle-info me-1"></i> No activities recorded yet.</div>';
    return;
  }

  timeline.innerHTML = stats.recentActivities.map(act => {
    const itemTypeClass = act.type === 'Recycling' ? 'type-recycling' : '';
    const dateFormatted = new Date(act.date).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
    
    return `
      <div class="activity-item ${itemTypeClass}">
        <div class="activity-marker"></div>
        <div class="activity-time">${dateFormatted} &bull; <span class="badge ${act.type === 'Recycling' ? 'bg-info-subtle text-info' : 'bg-success-subtle text-success'} font-size-sm">${act.type}</span></div>
        <div class="activity-desc">${act.description}</div>
      </div>
    `;
  }).join('');
}

// ==========================================
// CLIENT TABLE RENDERING & PAGINATION
// ==========================================
function paginateData(data, paginationKey) {
  const { page, limit } = state.pagination[paginationKey];
  const start = (page - 1) * limit;
  const end = start + limit;
  return {
    paginated: data.slice(start, end),
    totalPages: Math.ceil(data.length / limit),
    totalItems: data.length
  };
}

function renderPaginationFooter(containerId, totalPages, currentPage, paginationKey, renderCallback) {
  const footer = document.getElementById(containerId);
  if (totalPages <= 1) {
    footer.innerHTML = `<span class="text-muted font-size-sm">Showing all items</span>`;
    return;
  }

  const startIdx = (currentPage - 1) * state.pagination[paginationKey].limit + 1;
  const totalItems = state.pagination[paginationKey].totalCount || 0;
  
  footer.innerHTML = `
    <span class="text-muted font-size-sm">Page ${currentPage} of ${totalPages}</span>
    <div class="btn-group btn-group-sm">
      <button class="btn btn-outline-success" ${currentPage === 1 ? 'disabled' : ''} onclick="changePage('${paginationKey}', ${currentPage - 1}, ${renderCallback})">
        <i class="fa-solid fa-angle-left"></i> Prev
      </button>
      <button class="btn btn-outline-success" ${currentPage === totalPages ? 'disabled' : ''} onclick="changePage('${paginationKey}', ${currentPage + 1}, ${renderCallback})">
        Next <i class="fa-solid fa-angle-right"></i>
      </button>
    </div>
  `;
}

window.changePage = function(paginationKey, newPage, renderCallback) {
  state.pagination[paginationKey].page = newPage;
  renderCallback();
};

// ==========================================
// 2. USERS MANAGEMENT
// ==========================================
function renderUsersTable() {
  const query = state.searchQueries.users.toLowerCase();
  
  const filtered = state.users.filter(u => 
    u.name.toLowerCase().includes(query) || 
    u.email.toLowerCase().includes(query) || 
    (u.address && u.address.toLowerCase().includes(query)) ||
    (u.phone && u.phone.includes(query))
  );

  state.pagination.users.totalCount = filtered.length;
  const { paginated, totalPages } = paginateData(filtered, 'users');
  
  const tbody = document.getElementById('users-table-body');
  if (paginated.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-muted">No users found matching search.</td></tr>';
    document.getElementById('users-pagination').innerHTML = '';
    return;
  }

  tbody.innerHTML = paginated.map(u => `
    <tr>
      <td><span class="badge bg-secondary-subtle text-secondary font-weight-bold">USR-${u.user_id}</span></td>
      <td><strong>${u.name}</strong></td>
      <td><a href="mailto:${u.email}" class="text-success text-decoration-none">${u.email}</a></td>
      <td>${u.phone || '<span class="text-muted font-size-sm">N/A</span>'}</td>
      <td><span class="text-truncate d-inline-block" style="max-width: 180px;" title="${u.address || ''}">${u.address || '<span class="text-muted font-size-sm">N/A</span>'}</span></td>
      <td class="text-end">
        <button class="btn btn-sm btn-icon me-1 text-success" title="View Collection History" onclick="viewUserHistory(${u.user_id})">
          <i class="fa-solid fa-clock-rotate-left"></i>
        </button>
        <button class="btn btn-sm btn-icon me-1 text-primary" title="Edit User" onclick="editUser(${u.user_id})">
          <i class="fa-solid fa-pen-to-square"></i>
        </button>
        <button class="btn btn-sm btn-icon text-danger" title="Delete User" onclick="confirmDelete('users', ${u.user_id})">
          <i class="fa-solid fa-trash-can"></i>
        </button>
      </td>
    </tr>
  `).join('');

  renderPaginationFooter('users-pagination', totalPages, state.pagination.users.page, 'users', 'renderUsersTable');
}

window.viewUserHistory = async function(userId) {
  try {
    const user = state.users.find(u => u.user_id === userId);
    if (!user) return;

    document.getElementById('modal-history-user-name').innerText = user.name;
    const history = await apiRequest(`/users/${userId}/history`);

    const tbody = document.getElementById('user-history-table-body');
    const emptyMsg = document.getElementById('user-history-empty-message');

    if (history.length === 0) {
      tbody.innerHTML = '';
      emptyMsg.classList.remove('d-none');
    } else {
      emptyMsg.classList.add('d-none');
      tbody.innerHTML = history.map(h => {
        const dateFormatted = new Date(h.collection_date).toLocaleDateString();
        const catBadge = getCategoryBadgeClass(h.category);
        return `
          <tr>
            <td><span class="badge bg-secondary-subtle text-secondary">COL-${h.collection_id}</span></td>
            <td>${dateFormatted}</td>
            <td><strong>${h.item_name}</strong></td>
            <td><span class="badge-category ${catBadge}">${h.category}</span></td>
            <td>${h.quantity}</td>
            <td class="text-end font-weight-bold">${h.total_weight.toFixed(1)} kg</td>
          </tr>
        `;
      }).join('');
    }

    modals.history.show();
  } catch (err) {
    console.error(err);
  }
};

window.editUser = function(userId) {
  const user = state.users.find(u => u.user_id === userId);
  if (!user) return;

  document.getElementById('modalUserTitle').innerText = 'Edit User';
  document.getElementById('form-user-id').value = user.user_id;
  document.getElementById('form-user-name').value = user.name;
  document.getElementById('form-user-email').value = user.email;
  document.getElementById('form-user-phone').value = user.phone || '';
  document.getElementById('form-user-address').value = user.address || '';

  document.getElementById('form-user').classList.remove('was-validated');
  modals.user.show();
};

// ==========================================
// 3. CENTERS MANAGEMENT
// ==========================================
function renderCentersTable() {
  const query = state.searchQueries.centers.toLowerCase();
  
  const filtered = state.centers.filter(c => 
    c.center_name.toLowerCase().includes(query) || 
    c.location.toLowerCase().includes(query) ||
    (c.contact_number && c.contact_number.includes(query))
  );

  state.pagination.centers.totalCount = filtered.length;
  const { paginated, totalPages } = paginateData(filtered, 'centers');

  const tbody = document.getElementById('centers-table-body');
  if (paginated.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-muted">No centers found matching search.</td></tr>';
    document.getElementById('centers-pagination').innerHTML = '';
    return;
  }

  tbody.innerHTML = paginated.map(c => `
    <tr>
      <td><span class="badge bg-secondary-subtle text-secondary">CNT-${c.center_id}</span></td>
      <td><strong>${c.center_name}</strong></td>
      <td>${c.location}</td>
      <td>${c.contact_number || '<span class="text-muted font-size-sm">N/A</span>'}</td>
      <td class="text-end">
        <button class="btn btn-sm btn-icon me-1 text-primary" title="Edit Center" onclick="editCenter(${c.center_id})">
          <i class="fa-solid fa-pen-to-square"></i>
        </button>
        <button class="btn btn-sm btn-icon text-danger" title="Delete Center" onclick="confirmDelete('centers', ${c.center_id})">
          <i class="fa-solid fa-trash-can"></i>
        </button>
      </td>
    </tr>
  `).join('');

  renderPaginationFooter('centers-pagination', totalPages, state.pagination.centers.page, 'centers', 'renderCentersTable');
}

window.editCenter = function(id) {
  const center = state.centers.find(c => c.center_id === id);
  if (!center) return;

  document.getElementById('modalCenterTitle').innerText = 'Edit Collection Center';
  document.getElementById('form-center-id').value = center.center_id;
  document.getElementById('form-center-name').value = center.center_name;
  document.getElementById('form-center-location').value = center.location;
  document.getElementById('form-center-contact').value = center.contact_number || '';

  document.getElementById('form-center').classList.remove('was-validated');
  modals.center.show();
};

// ==========================================
// 4. ITEMS MANAGEMENT
// ==========================================
function renderItemsTable() {
  const query = state.searchQueries.items.toLowerCase();
  const filterCat = state.filters.itemCategory;
  
  const filtered = state.items.filter(i => {
    const matchesQuery = i.item_name.toLowerCase().includes(query);
    const matchesCat = filterCat === '' || i.category === filterCat;
    return matchesQuery && matchesCat;
  });

  state.pagination.items.totalCount = filtered.length;
  const { paginated, totalPages } = paginateData(filtered, 'items');

  const tbody = document.getElementById('items-table-body');
  if (paginated.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="text-center py-4 text-muted">No items found matching search filters.</td></tr>';
    document.getElementById('items-pagination').innerHTML = '';
    return;
  }

  tbody.innerHTML = paginated.map(i => {
    const catBadge = getCategoryBadgeClass(i.category);
    return `
      <tr>
        <td><span class="badge bg-secondary-subtle text-secondary">ITM-${i.item_id}</span></td>
        <td><strong>${i.item_name}</strong></td>
        <td><span class="badge-category ${catBadge}">${i.category}</span></td>
        <td>${Number(i.weight).toFixed(2)} kg</td>
        <td class="text-end">
          <button class="btn btn-sm btn-icon me-1 text-primary" title="Edit Item" onclick="editItem(${i.item_id})">
            <i class="fa-solid fa-pen-to-square"></i>
          </button>
          <button class="btn btn-sm btn-icon text-danger" title="Delete Item" onclick="confirmDelete('items', ${i.item_id})">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </td>
      </tr>
    `;
  }).join('');

  renderPaginationFooter('items-pagination', totalPages, state.pagination.items.page, 'items', 'renderItemsTable');
}

window.editItem = function(id) {
  const item = state.items.find(i => i.item_id === id);
  if (!item) return;

  document.getElementById('modalItemTitle').innerText = 'Edit Catalog Item';
  document.getElementById('form-item-id').value = item.item_id;
  document.getElementById('form-item-name').value = item.item_name;
  document.getElementById('form-item-category').value = item.category;
  document.getElementById('form-item-weight').value = item.weight;

  document.getElementById('form-item').classList.remove('was-validated');
  modals.item.show();
};

function getCategoryBadgeClass(category) {
  const mapping = {
    'Mobile Phones': 'cat-mobile',
    'Laptops': 'cat-laptops',
    'Batteries': 'cat-batteries',
    'Monitors': 'cat-monitors',
    'Printers': 'cat-printers',
    'Televisions': 'cat-televisions',
    'Other Electronics': 'cat-other'
  };
  return mapping[category] || 'cat-other';
}

// ==========================================
// 5. COLLECTIONS RECORDS MODULE
// ==========================================
function renderCollectionsTable() {
  const query = state.searchQueries.collections.toLowerCase();
  const centerFilter = state.filters.collectionCenter;

  const filtered = state.collections.filter(c => {
    const matchesQuery = 
      c.user_name.toLowerCase().includes(query) || 
      c.item_name.toLowerCase().includes(query) || 
      c.center_name.toLowerCase().includes(query);
    const matchesCenter = centerFilter === '' || String(c.center_id) === centerFilter;
    return matchesQuery && matchesCenter;
  });

  state.pagination.collections.totalCount = filtered.length;
  const { paginated, totalPages } = paginateData(filtered, 'collections');

  const tbody = document.getElementById('collections-table-body');
  if (paginated.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" class="text-center py-4 text-muted">No collection records found.</td></tr>';
    document.getElementById('collections-pagination').innerHTML = '';
    return;
  }

  tbody.innerHTML = paginated.map(c => {
    const dateFormatted = new Date(c.collection_date).toLocaleDateString();
    return `
      <tr>
        <td><span class="badge bg-secondary-subtle text-secondary">COL-${c.collection_id}</span></td>
        <td><strong>${c.user_name}</strong></td>
        <td>${c.item_name} <small class="text-muted d-block font-size-sm">${c.category}</small></td>
        <td>${c.center_name}</td>
        <td>${dateFormatted}</td>
        <td>${c.quantity}</td>
        <td><strong>${Number(c.total_weight).toFixed(1)} kg</strong></td>
        <td class="text-end">
          <button class="btn btn-sm btn-icon me-1 text-primary" title="Edit Record" onclick="editCollection(${c.collection_id})">
            <i class="fa-solid fa-pen-to-square"></i>
          </button>
          <button class="btn btn-sm btn-icon text-danger" title="Delete Record" onclick="confirmDelete('collections', ${c.collection_id})">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </td>
      </tr>
    `;
  }).join('');

  renderPaginationFooter('collections-pagination', totalPages, state.pagination.collections.page, 'collections', 'renderCollectionsTable');
}

window.editCollection = async function(id) {
  const col = state.collections.find(c => c.collection_id === id);
  if (!col) return;

  await populateModalDropdowns('collection');
  
  document.getElementById('modalCollectionTitle').innerText = 'Edit Collection Record';
  document.getElementById('form-collection-id').value = col.collection_id;
  document.getElementById('form-collection-user').value = col.user_id;
  document.getElementById('form-collection-item').value = col.item_id;
  document.getElementById('form-collection-center').value = col.center_id;
  
  // Format Date for HTML Input
  const colDate = new Date(col.collection_date).toISOString().substring(0, 10);
  document.getElementById('form-collection-date').value = colDate;
  document.getElementById('form-collection-qty').value = col.quantity;

  document.getElementById('form-collection').classList.remove('was-validated');
  modals.collection.show();
};

// ==========================================
// 6. RECYCLING RECORDS MODULE
// ==========================================
function renderRecyclingTable() {
  const query = state.searchQueries.recycling.toLowerCase();
  const centerFilter = state.filters.recyclingCenter;

  const filtered = state.recycling.filter(r => {
    const matchesQuery = 
      r.item_name.toLowerCase().includes(query) || 
      r.center_name.toLowerCase().includes(query);
    const matchesCenter = centerFilter === '' || String(r.center_id) === centerFilter;
    return matchesQuery && matchesCenter;
  });

  state.pagination.recycling.totalCount = filtered.length;
  const { paginated, totalPages } = paginateData(filtered, 'recycling');

  const tbody = document.getElementById('recycling-table-body');
  if (paginated.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-muted">No recycling records found.</td></tr>';
    document.getElementById('recycling-pagination').innerHTML = '';
    return;
  }

  tbody.innerHTML = paginated.map(r => {
    const dateFormatted = new Date(r.recycling_date).toLocaleDateString();
    return `
      <tr>
        <td><span class="badge bg-secondary-subtle text-secondary">RCY-${r.recycling_id}</span></td>
        <td><strong>${r.item_name}</strong> <small class="text-muted d-block font-size-sm">${r.category}</small></td>
        <td>${r.center_name}</td>
        <td>${dateFormatted}</td>
        <td><strong>${Number(r.recycled_weight).toFixed(1)} kg</strong></td>
        <td class="text-end">
          <button class="btn btn-sm btn-icon me-1 text-primary" title="Edit Record" onclick="editRecycling(${r.recycling_id})">
            <i class="fa-solid fa-pen-to-square"></i>
          </button>
          <button class="btn btn-sm btn-icon text-danger" title="Delete Record" onclick="confirmDelete('recycling', ${r.recycling_id})">
            <i class="fa-solid fa-trash-can"></i>
          </button>
        </td>
      </tr>
    `;
  }).join('');

  renderPaginationFooter('recycling-pagination', totalPages, state.pagination.recycling.page, 'recycling', 'renderRecyclingTable');
}

window.editRecycling = async function(id) {
  const rcy = state.recycling.find(r => r.recycling_id === id);
  if (!rcy) return;

  await populateModalDropdowns('recycling');

  document.getElementById('modalRecyclingTitle').innerText = 'Edit Recycling Activity';
  document.getElementById('form-recycling-id').value = rcy.recycling_id;
  document.getElementById('form-recycling-item').value = rcy.item_id;
  document.getElementById('form-recycling-center').value = rcy.center_id;
  
  const rcyDate = new Date(rcy.recycling_date).toISOString().substring(0, 10);
  document.getElementById('form-recycling-date').value = rcyDate;
  document.getElementById('form-recycling-weight').value = rcy.recycled_weight;

  document.getElementById('form-recycling').classList.remove('was-validated');
  modals.recycling.show();
};

// Dropdowns Helpers
async function populateFilterDropdowns() {
  try {
    if (state.centers.length === 0) {
      state.centers = await apiRequest('/centers');
    }

    const cFilterHtml = '<option value="">All Centers</option>' + 
      state.centers.map(c => `<option value="${c.center_id}">${c.center_name}</option>`).join('');

    document.getElementById('collections-filter-center').innerHTML = cFilterHtml;
    document.getElementById('recycling-filter-center').innerHTML = cFilterHtml;
  } catch (err) {
    console.error(err);
  }
}

async function populateModalDropdowns(formType) {
  try {
    if (state.users.length === 0) state.users = await apiRequest('/users');
    if (state.centers.length === 0) state.centers = await apiRequest('/centers');
    if (state.items.length === 0) state.items = await apiRequest('/items');

    const usersOptions = '<option value="" selected disabled>Select User</option>' + 
      state.users.map(u => `<option value="${u.user_id}">${u.name} (${u.email})</option>`).join('');
    
    const centersOptions = '<option value="" selected disabled>Select Center</option>' + 
      state.centers.map(c => `<option value="${c.center_id}">${c.center_name}</option>`).join('');
    
    const itemsOptions = '<option value="" selected disabled>Select Item</option>' + 
      state.items.map(i => `<option value="${i.item_id}">${i.item_name} (${i.category} - ${Number(i.weight).toFixed(2)} kg)</option>`).join('');

    if (formType === 'collection') {
      document.getElementById('form-collection-user').innerHTML = usersOptions;
      document.getElementById('form-collection-item').innerHTML = itemsOptions;
      document.getElementById('form-collection-center').innerHTML = centersOptions;
    } else if (formType === 'recycling') {
      document.getElementById('form-recycling-item').innerHTML = itemsOptions;
      document.getElementById('form-recycling-center').innerHTML = centersOptions;
    }
  } catch (err) {
    console.error(err);
  }
}

// ==========================================
// 7. REPORTS & ANALYTICS VIEWS
// ==========================================
function renderReports() {
  const { collectionByCenter, recyclingByCenter, monthlyTrends, userContributions } = state.reports;

  // 1. User Leaderboard Table
  const leaderboardBody = document.getElementById('report-leaderboard-body');
  if (userContributions.length === 0) {
    leaderboardBody.innerHTML = '<tr><td colspan="4" class="text-center py-3">No contributions recorded.</td></tr>';
  } else {
    leaderboardBody.innerHTML = userContributions.slice(0, 5).map((u, index) => `
      <tr>
        <td>
          <span class="badge ${index === 0 ? 'bg-warning text-dark' : index === 1 ? 'bg-secondary' : index === 2 ? 'bg-danger-subtle text-danger' : 'bg-light text-dark'}">
            #${index + 1}
          </span>
        </td>
        <td><strong>${u.name}</strong> <small class="text-muted d-block">${u.email}</small></td>
        <td class="text-end">${u.total_collections}</td>
        <td class="text-end font-weight-bold">${u.total_weight.toFixed(1)} kg</td>
      </tr>
    `).join('');
  }

  // 2. Recycling by Center Table
  const recyclingBody = document.getElementById('report-recycling-center-body');
  if (recyclingByCenter.length === 0) {
    recyclingBody.innerHTML = '<tr><td colspan="2" class="text-center py-3">No recycling events.</td></tr>';
  } else {
    recyclingBody.innerHTML = recyclingByCenter.map(c => `
      <tr>
        <td><strong>${c.center_name}</strong></td>
        <td class="text-end font-weight-bold">${c.total_weight.toFixed(1)} kg</td>
      </tr>
    `).join('');
  }

  // 3. Render Chart.js - Center Collection Distribution (Pie/Doughnut)
  renderCenterCollectionsChart(collectionByCenter);

  // 4. Render Chart.js - Monthly Trends (Line)
  renderMonthlyTrendsChart(monthlyTrends);
}

function renderCenterCollectionsChart(data) {
  if (state.charts.centers) {
    state.charts.centers.destroy();
  }

  const canvas = document.getElementById('chart-center-collections');
  if (data.length === 0) {
    // Clear canvas
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    return;
  }

  const labels = data.map(d => d.center_name);
  const weights = data.map(d => d.total_weight);

  state.charts.centers = new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels: labels,
      datasets: [{
        data: weights,
        backgroundColor: [
          '#198754', // Emerald
          '#20c997', // Mint
          '#ffc107', // Warning Yellow
          '#0dcaf0', // Info Blue
          '#6c757d'  // Grey
        ],
        borderWidth: 2,
        borderColor: '#ffffff'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: {
            font: { family: 'Outfit', size: 12 },
            padding: 15
          }
        },
        tooltip: {
          callbacks: {
            label: function(context) {
              return ` ${context.label}: ${Number(context.raw).toFixed(1)} kg`;
            }
          }
        }
      }
    }
  });
}

function renderMonthlyTrendsChart(data) {
  if (state.charts.trends) {
    state.charts.trends.destroy();
  }

  const canvas = document.getElementById('chart-monthly-trends');
  if (data.length === 0) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    return;
  }

  // Format month labels (e.g. "2026-05" -> "May 2026")
  const labels = data.map(d => {
    const [year, month] = d.month.split('-');
    const date = new Date(year, parseInt(month) - 1, 1);
    return date.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
  });
  
  const collected = data.map(d => d.collected);
  const recycled = data.map(d => d.recycled);

  state.charts.trends = new Chart(canvas, {
    type: 'line',
    data: {
      labels: labels,
      datasets: [
        {
          label: 'E-Waste Collected (kg)',
          data: collected,
          borderColor: '#198754',
          backgroundColor: 'rgba(25, 135, 84, 0.05)',
          fill: true,
          tension: 0.3,
          borderWidth: 3,
          pointBackgroundColor: '#198754'
        },
        {
          label: 'E-Waste Recycled (kg)',
          data: recycled,
          borderColor: '#0dcaf0',
          backgroundColor: 'rgba(13, 202, 240, 0.05)',
          fill: true,
          tension: 0.3,
          borderWidth: 3,
          pointBackgroundColor: '#0dcaf0'
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'top',
          labels: { font: { family: 'Outfit', size: 12 } }
        }
      },
      scales: {
        y: {
          beginAtZero: true,
          title: {
            display: true,
            text: 'Weight (kg)',
            font: { family: 'Outfit', weight: 'bold' }
          },
          grid: { color: '#f0f4f1' }
        },
        x: {
          grid: { display: false }
        }
      }
    }
  });
}

// ==========================================
// FORM SUBMISSIONS & CRUD ACTIONS
// ==========================================

// G. Delete triggers
window.confirmDelete = function(type, id) {
  state.deleteTarget.type = type;
  state.deleteTarget.id = id;
  modals.confirmDelete.show();
};

document.getElementById('btn-confirm-delete-action').addEventListener('click', async () => {
  const { type, id } = state.deleteTarget;
  if (!type || !id) return;

  try {
    await apiRequest(`/${type}/${id}`, { method: 'DELETE' });
    showToast(`${type.slice(0, -1).toUpperCase()} deleted successfully!`);
    modals.confirmDelete.hide();
    loadViewData(state.currentView);
  } catch (err) {
    modals.confirmDelete.hide();
  }
});

// A. Users Add/Edit
document.getElementById('form-user').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  
  if (!form.checkValidity()) {
    e.stopPropagation();
    form.classList.add('was-validated');
    return;
  }

  const id = document.getElementById('form-user-id').value;
  const payload = {
    name: document.getElementById('form-user-name').value,
    email: document.getElementById('form-user-email').value,
    phone: document.getElementById('form-user-phone').value || null,
    address: document.getElementById('form-user-address').value || null
  };

  try {
    if (id) {
      await apiRequest(`/users/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
      showToast('User profile updated successfully!');
    } else {
      await apiRequest('/users', { method: 'POST', body: JSON.stringify(payload) });
      showToast('New user registered successfully!');
    }
    modals.user.hide();
    loadViewData('users');
  } catch (err) {
    // Error notification handled by apiRequest
  }
});

// B. Centers Add/Edit
document.getElementById('form-center').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  
  if (!form.checkValidity()) {
    e.stopPropagation();
    form.classList.add('was-validated');
    return;
  }

  const id = document.getElementById('form-center-id').value;
  const payload = {
    center_name: document.getElementById('form-center-name').value,
    location: document.getElementById('form-center-location').value,
    contact_number: document.getElementById('form-center-contact').value || null
  };

  try {
    if (id) {
      await apiRequest(`/centers/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
      showToast('Collection Center updated successfully!');
    } else {
      await apiRequest('/centers', { method: 'POST', body: JSON.stringify(payload) });
      showToast('Collection Center added successfully!');
    }
    modals.center.hide();
    loadViewData('centers');
  } catch (err) {}
});

// C. Items Add/Edit
document.getElementById('form-item').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  
  if (!form.checkValidity()) {
    e.stopPropagation();
    form.classList.add('was-validated');
    return;
  }

  const id = document.getElementById('form-item-id').value;
  const payload = {
    item_name: document.getElementById('form-item-name').value,
    category: document.getElementById('form-item-category').value,
    weight: parseFloat(document.getElementById('form-item-weight').value)
  };

  try {
    if (id) {
      await apiRequest(`/items/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
      showToast('Catalog item updated successfully!');
    } else {
      await apiRequest('/items', { method: 'POST', body: JSON.stringify(payload) });
      showToast('Catalog item added successfully!');
    }
    modals.item.hide();
    loadViewData('items');
  } catch (err) {}
});

// D. Collections Add/Edit
document.getElementById('form-collection').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  
  if (!form.checkValidity()) {
    e.stopPropagation();
    form.classList.add('was-validated');
    return;
  }

  const id = document.getElementById('form-collection-id').value;
  const payload = {
    user_id: parseInt(document.getElementById('form-collection-user').value),
    item_id: parseInt(document.getElementById('form-collection-item').value),
    center_id: parseInt(document.getElementById('form-collection-center').value),
    collection_date: document.getElementById('form-collection-date').value,
    quantity: parseInt(document.getElementById('form-collection-qty').value)
  };

  try {
    if (id) {
      await apiRequest(`/collections/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
      showToast('Collection record updated!');
    } else {
      await apiRequest('/collections', { method: 'POST', body: JSON.stringify(payload) });
      showToast('Collection record logged successfully!');
    }
    modals.collection.hide();
    loadViewData('collections');
  } catch (err) {}
});

// E. Recycling Add/Edit
document.getElementById('form-recycling').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  
  if (!form.checkValidity()) {
    e.stopPropagation();
    form.classList.add('was-validated');
    return;
  }

  const id = document.getElementById('form-recycling-id').value;
  const payload = {
    item_id: parseInt(document.getElementById('form-recycling-item').value),
    center_id: parseInt(document.getElementById('form-recycling-center').value),
    recycling_date: document.getElementById('form-recycling-date').value,
    recycled_weight: parseFloat(document.getElementById('form-recycling-weight').value)
  };

  try {
    if (id) {
      await apiRequest(`/recycling/${id}`, { method: 'PUT', body: JSON.stringify(payload) });
      showToast('Recycling record updated!');
    } else {
      await apiRequest('/recycling', { method: 'POST', body: JSON.stringify(payload) });
      showToast('Recycling activity logged successfully!');
    }
    modals.recycling.hide();
    loadViewData('recycling');
  } catch (err) {}
});


// ==========================================
// WINDOW & EVENTS LISTENERS SETUP
// ==========================================
document.addEventListener('DOMContentLoaded', async () => {
  // Initialize Modals
  modals.user = new bootstrap.Modal(document.getElementById('modal-user-form'));
  modals.center = new bootstrap.Modal(document.getElementById('modal-center-form'));
  modals.item = new bootstrap.Modal(document.getElementById('modal-item-form'));
  modals.collection = new bootstrap.Modal(document.getElementById('modal-collection-form'));
  modals.recycling = new bootstrap.Modal(document.getElementById('modal-recycling-form'));
  modals.history = new bootstrap.Modal(document.getElementById('modal-user-history'));
  modals.confirmDelete = new bootstrap.Modal(document.getElementById('modal-confirm-delete'));

  // Mobile Sidebar Toggling
  const sidebar = document.getElementById('sidebar');
  const sidebarToggle = document.getElementById('sidebar-toggle');
  
  // Create & append backdrop overlay for mobile
  const overlay = document.createElement('div');
  overlay.className = 'sidebar-overlay';
  document.body.appendChild(overlay);

  const toggleSidebar = () => {
    sidebar.classList.toggle('show');
    overlay.classList.toggle('show');
  };

  sidebarToggle.addEventListener('click', toggleSidebar);
  overlay.addEventListener('click', toggleSidebar);

  // Bind Sidebar Nav Clicks
  document.querySelectorAll('.nav-link-custom').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const targetView = link.getAttribute('data-view');
      if (targetView) {
        switchView(targetView);
        // Hide sidebar on mobile click
        if (sidebar.classList.contains('show')) {
          toggleSidebar();
        }
      }
    });
  });

  // Bind Quick Actions buttons
  document.getElementById('action-btn-new-collection').addEventListener('click', async () => {
    document.getElementById('modalCollectionTitle').innerText = 'Record New Collection';
    document.getElementById('form-collection-id').value = '';
    document.getElementById('form-collection-qty').value = '1';
    document.getElementById('form-collection-date').value = new Date().toISOString().substring(0, 10);
    document.getElementById('form-collection').classList.remove('was-validated');
    await populateModalDropdowns('collection');
    modals.collection.show();
  });

  document.getElementById('action-btn-new-recycling').addEventListener('click', async () => {
    document.getElementById('modalRecyclingTitle').innerText = 'Record Recycling Activity';
    document.getElementById('form-recycling-id').value = '';
    document.getElementById('form-recycling-weight').value = '';
    document.getElementById('form-recycling-date').value = new Date().toISOString().substring(0, 10);
    document.getElementById('form-recycling').classList.remove('was-validated');
    await populateModalDropdowns('recycling');
    modals.recycling.show();
  });

  document.getElementById('action-btn-new-user').addEventListener('click', () => {
    document.getElementById('modalUserTitle').innerText = 'Register New User';
    document.getElementById('form-user-id').value = '';
    document.getElementById('form-user').reset();
    document.getElementById('form-user').classList.remove('was-validated');
    modals.user.show();
  });

  document.getElementById('action-btn-view-reports').addEventListener('click', () => {
    switchView('reports');
  });

  // Header button binds (same as quick action buttons)
  document.getElementById('btn-add-user').addEventListener('click', () => {
    document.getElementById('modalUserTitle').innerText = 'Register New User';
    document.getElementById('form-user-id').value = '';
    document.getElementById('form-user').reset();
    document.getElementById('form-user').classList.remove('was-validated');
    modals.user.show();
  });

  document.getElementById('btn-add-center').addEventListener('click', () => {
    document.getElementById('modalCenterTitle').innerText = 'Add Collection Center';
    document.getElementById('form-center-id').value = '';
    document.getElementById('form-center').reset();
    document.getElementById('form-center').classList.remove('was-validated');
    modals.center.show();
  });

  document.getElementById('btn-add-item').addEventListener('click', () => {
    document.getElementById('modalItemTitle').innerText = 'Add Catalog Item';
    document.getElementById('form-item-id').value = '';
    document.getElementById('form-item').reset();
    document.getElementById('form-item').classList.remove('was-validated');
    modals.item.show();
  });

  document.getElementById('btn-add-collection').addEventListener('click', async () => {
    document.getElementById('modalCollectionTitle').innerText = 'Record New Collection';
    document.getElementById('form-collection-id').value = '';
    document.getElementById('form-collection-qty').value = '1';
    document.getElementById('form-collection-date').value = new Date().toISOString().substring(0, 10);
    document.getElementById('form-collection').classList.remove('was-validated');
    await populateModalDropdowns('collection');
    modals.collection.show();
  });

  document.getElementById('btn-add-recycling').addEventListener('click', async () => {
    document.getElementById('modalRecyclingTitle').innerText = 'Record Recycling Activity';
    document.getElementById('form-recycling-id').value = '';
    document.getElementById('form-recycling-weight').value = '';
    document.getElementById('form-recycling-date').value = new Date().toISOString().substring(0, 10);
    document.getElementById('form-recycling').classList.remove('was-validated');
    await populateModalDropdowns('recycling');
    modals.recycling.show();
  });

  // Bind Search and Filters Inputs
  document.getElementById('users-search').addEventListener('input', (e) => {
    state.searchQueries.users = e.target.value;
    state.pagination.users.page = 1;
    renderUsersTable();
  });

  document.getElementById('centers-search').addEventListener('input', (e) => {
    state.searchQueries.centers = e.target.value;
    state.pagination.centers.page = 1;
    renderCentersTable();
  });

  document.getElementById('items-search').addEventListener('input', (e) => {
    state.searchQueries.items = e.target.value;
    state.pagination.items.page = 1;
    renderItemsTable();
  });

  document.getElementById('items-filter-category').addEventListener('change', (e) => {
    state.filters.itemCategory = e.target.value;
    state.pagination.items.page = 1;
    renderItemsTable();
  });

  document.getElementById('collections-search').addEventListener('input', (e) => {
    state.searchQueries.collections = e.target.value;
    state.pagination.collections.page = 1;
    renderCollectionsTable();
  });

  document.getElementById('collections-filter-center').addEventListener('change', (e) => {
    state.filters.collectionCenter = e.target.value;
    state.pagination.collections.page = 1;
    renderCollectionsTable();
  });

  document.getElementById('recycling-search').addEventListener('input', (e) => {
    state.searchQueries.recycling = e.target.value;
    state.pagination.recycling.page = 1;
    renderRecyclingTable();
  });

  document.getElementById('recycling-filter-center').addEventListener('change', (e) => {
    state.filters.recyclingCenter = e.target.value;
    state.pagination.recycling.page = 1;
    renderRecyclingTable();
  });

  // Check Authentication Status
  function checkAuth() {
    const isLoggedIn = sessionStorage.getItem('eco_admin_logged_in') === 'true';
    const loginView = document.getElementById('login-view');
    const appContainer = document.querySelector('.app-container');

    if (isLoggedIn) {
      if (loginView) loginView.style.display = 'none';
      if (appContainer) appContainer.style.display = 'flex';
      
      // Load initial dashboard stats
      switchView('dashboard');
    } else {
      if (loginView) loginView.style.display = 'flex';
      if (appContainer) appContainer.style.display = 'none';
    }
  }

  // Bind Login Form Submission
  document.getElementById('form-login').addEventListener('submit', (e) => {
    e.preventDefault();
    const form = e.target;
    
    if (!form.checkValidity()) {
      e.stopPropagation();
      form.classList.add('was-validated');
      return;
    }

    const user = document.getElementById('login-username').value;
    const pass = document.getElementById('login-password').value;

    // Hardcoded credentials for clean DBMS demo
    if (user === 'admin' && pass === 'admin123') {
      sessionStorage.setItem('eco_admin_logged_in', 'true');
      checkAuth();
      showToast('Welcome back, Admin!');
    } else {
      showToast('Invalid Username or Password.', 'danger');
    }
  });

  // Bind Sign Out Button Click
  document.getElementById('btn-logout').addEventListener('click', (e) => {
    e.preventDefault();
    sessionStorage.removeItem('eco_admin_logged_in');
    showToast('Signed out successfully.');
    // Reload page to clear all memory state
    setTimeout(() => {
      window.location.reload();
    }, 1000);
  });

  // Check auth on page load
  checkAuth();
});
