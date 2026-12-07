import { api, esc, toast } from './api.js';
import { nexoraStarSvg } from './art.js';
import { runMotion, runWorkspaceMotion } from './motion.js';
import { renderMarketplace } from './views/marketplace.js';
import { renderDashboard } from './views/dashboard.js';
import {
  renderProjects,
  renderServices,
  renderFreelancers,
  renderProposals,
  renderAssignments,
  renderPayments,
  renderReviews,
  renderDisputes
} from './views/sections.js';
import { renderReports } from './views/reports.js';

const state = {
  mode: 'landing', // 'landing' | 'workspace'
  tab: 'dashboard',
  search: '',
  filters: {
    category_id: '',
    projectStatus: '',
    reportView: 'freelancers'
  },
  persona: {
    role: 'Freelancer',
    freelancerId: 1,
    clientId: 1
  },
  meta: {
    engine: 'sqlite',
    activeProposals: 0,
    openDisputes: 0,
    freelancers: [],
    clients: []
  }
};

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'projects', label: 'Projects' },
  { id: 'services', label: 'AI Services' },
  { id: 'proposals', label: 'Proposals', badgeKey: 'activeProposals' },
  { id: 'assignments', label: 'Assignments' },
  { id: 'payments', label: 'Payments' },
  { id: 'reviews', label: 'Reviews' },
  { id: 'freelancers', label: 'Talent & Clients' },
  { id: 'disputes', label: 'Disputes', badgeKey: 'openDisputes' },
  { id: 'reports', label: 'Reports & SQL' }
];

const actions = {
  navigateWorkspace(tab = 'dashboard') {
    state.mode = 'workspace';
    state.tab = tab;
    window.scrollTo({ top: 0, behavior: 'instant' });
    render();
  },
  navigateLanding() {
    state.mode = 'landing';
    window.scrollTo({ top: 0, behavior: 'instant' });
    render();
  },
  setTab(tab) {
    state.tab = tab;
    render();
  },
  refresh() {
    render();
  },
  getActivePersonaLabel() {
    if (state.persona.role === 'Freelancer') {
      const f = state.meta.freelancers.find((x) => Number(x.freelancer_id) === Number(state.persona.freelancerId));
      return {
        name: f ? f.full_name : 'Elara Voss',
        subtitle: f ? f.headline : 'Generative AI Specialist'
      };
    }
    if (state.persona.role === 'Client') {
      const c = state.meta.clients.find((x) => Number(x.client_id) === Number(state.persona.clientId));
      return {
        name: c ? c.organization_name : 'Lumen Studio',
        subtitle: c ? `${c.contact_name} · ${c.client_type}` : 'Creative Technology'
      };
    }
    if (state.persona.role === 'Admin') {
      return { name: 'Priya Nair', subtitle: 'Admin Staff · Trust & Disputes' };
    }
    return { name: 'Kenji Takahashi', subtitle: 'Manager · Revenue & Platform Analytics' };
  }
};

async function syncMeta() {
  const [overview, freelancers, clients] = await Promise.all([
    api('/overview'),
    api('/freelancers'),
    api('/clients')
  ]);
  state.meta.engine = overview.engine;
  state.meta.activeProposals = overview.kpis.active_proposals;
  state.meta.openDisputes = overview.kpis.open_disputes;
  state.meta.freelancers = freelancers;
  state.meta.clients = clients;
}

async function render() {
  const app = document.getElementById('app');
  try {
    await syncMeta();

    if (state.mode === 'landing') {
      await renderMarketplace(app, state, actions);
      runMotion(app);
      return;
    }

    const activePersona = actions.getActivePersonaLabel();

    app.innerHTML = `
      <div class="ws-shell">
        <aside class="ws-sidebar">
          <div>
            <div class="brand-mark" id="btn-to-landing" style="flex-direction:column; align-items:flex-start; gap:4px;">
              <span class="brand-word-wrap">
                <span class="brand-word">Nexora</span>
                <span class="brand-star">${nexoraStarSvg(14)}</span>
              </span>
              <span class="brand-tagline">AI Projects &amp; Services</span>
            </div>

            <nav class="ws-nav">
              ${NAV_ITEMS.map((item) => {
                const badgeVal = item.badgeKey ? state.meta[item.badgeKey] : 0;
                return `
                  <button class="ws-nav-item ${state.tab === item.id ? 'active' : ''}" data-nav="${item.id}">
                    <span>${esc(item.label)}</span>
                    ${badgeVal > 0 ? `<span class="ws-nav-badge">${badgeVal}</span>` : ''}
                  </button>
                `;
              }).join('')}
            </nav>
          </div>

          <div style="border-top:1px solid var(--border-hairline); padding-top:12px; display:flex; flex-direction:column; gap:8px;">
            <div style="font-size:11px; color:var(--ink-muted);">
              DB Engine: <strong>${esc(state.meta.engine.toUpperCase())}</strong>
            </div>
            <button id="btn-sidebar-landing" class="btn btn-outline btn-sm" style="justify-content:center;">
              &larr; Marketplace Home
            </button>
          </div>
        </aside>

        <main class="ws-main">
          <header class="ws-topbar">
            <div class="search-box">
              <span class="search-icon">&#128269;</span>
              <input id="ws-search" type="search" placeholder="Search projects, services, or freelancers..." value="${esc(state.search)}" />
            </div>

            <div class="persona-bar">
              <select id="persona-switcher" class="persona-select" aria-label="Switch user role">
                <option value="Freelancer:1" ${state.persona.role === 'Freelancer' && state.persona.freelancerId === 1 ? 'selected' : ''}>Freelancer · Elara Voss</option>
                <option value="Freelancer:2" ${state.persona.role === 'Freelancer' && state.persona.freelancerId === 2 ? 'selected' : ''}>Freelancer · Mateo Riyaz</option>
                <option value="Freelancer:3" ${state.persona.role === 'Freelancer' && state.persona.freelancerId === 3 ? 'selected' : ''}>Freelancer · Jin Park</option>
                <option value="Client:1" ${state.persona.role === 'Client' && state.persona.clientId === 1 ? 'selected' : ''}>Client · Lumen Studio</option>
                <option value="Client:2" ${state.persona.role === 'Client' && state.persona.clientId === 2 ? 'selected' : ''}>Client · Arcfield</option>
                <option value="Admin:3" ${state.persona.role === 'Admin' ? 'selected' : ''}>Admin Staff · Priya Nair</option>
                <option value="Manager:8" ${state.persona.role === 'Manager' ? 'selected' : ''}>Manager · Kenji Takahashi</option>
              </select>
              <span class="pill pill-emerald">${esc(activePersona.name)}</span>
            </div>
          </header>

          <div id="ws-content"></div>
        </main>
      </div>
    `;

    app.querySelector('#btn-to-landing').addEventListener('click', actions.navigateLanding);
    app.querySelector('#btn-sidebar-landing').addEventListener('click', actions.navigateLanding);

    app.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.addEventListener('click', () => actions.setTab(btn.dataset.nav));
    });

    const searchInput = app.querySelector('#ws-search');
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        state.search = searchInput.value.trim();
        if (state.tab === 'dashboard') state.tab = 'projects';
        render();
      }
    });

    app.querySelector('#persona-switcher').addEventListener('change', (e) => {
      const [role, id] = e.target.value.split(':');
      state.persona.role = role;
      if (role === 'Freelancer') state.persona.freelancerId = Number(id);
      if (role === 'Client') state.persona.clientId = Number(id);
      toast(`Switched workspace persona to ${role}.`);
      render();
    });

    const contentEl = app.querySelector('#ws-content');
    switch (state.tab) {
      case 'dashboard': await renderDashboard(contentEl, state, actions); break;
      case 'projects': await renderProjects(contentEl, state, actions); break;
      case 'services': await renderServices(contentEl, state, actions); break;
      case 'freelancers': await renderFreelancers(contentEl, state, actions); break;
      case 'proposals': await renderProposals(contentEl, state, actions); break;
      case 'assignments': await renderAssignments(contentEl, state, actions); break;
      case 'payments': await renderPayments(contentEl, state, actions); break;
      case 'reviews': await renderReviews(contentEl, state, actions); break;
      case 'disputes': await renderDisputes(contentEl, state, actions); break;
      case 'reports': await renderReports(contentEl, state, actions); break;
      default: await renderDashboard(contentEl, state, actions);
    }
    runWorkspaceMotion(contentEl);
  } catch (err) {
    console.error(err);
    app.innerHTML = `<div class="loading-shell" style="color:var(--danger-ink);">Error loading Nexora: ${esc(err.message)}</div>`;
  }
}

render();
