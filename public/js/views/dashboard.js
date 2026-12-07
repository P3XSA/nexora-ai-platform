import { api, esc, money, statusPill } from '../api.js';
import { motifSvg } from '../art.js';

export async function renderDashboard(container, state, actions) {
  const { role, freelancerId, clientId } = state.persona;

  const [overview, openProjects, allProposals, allAssignments, revenueReport] = await Promise.all([
    api('/overview'),
    api('/projects?status=Open'),
    api('/proposals' + (role === 'Freelancer' ? `?freelancer_id=${freelancerId}` : role === 'Client' ? `?client_id=${clientId}` : '')),
    api('/assignments' + (role === 'Freelancer' ? `?freelancer_id=${freelancerId}` : role === 'Client' ? `?client_id=${clientId}` : '')),
    api('/reports/revenue')
  ]);

  const activePersona = actions.getActivePersonaLabel();
  const activeAssignments = allAssignments.filter((a) => ['Active', 'Under Review'].includes(a.assignment_status));
  const activeProposals = allProposals.filter((p) => ['Pending', 'Shortlisted'].includes(p.status));

  let headline = 'Welcome back.';
  let eyebrow = `${role.toUpperCase()} WORKSPACE`;
  let primaryBtn = { label: 'Find Projects →', tab: 'projects' };
  let secondaryBtn = { label: 'Create a Service →', tab: 'services' };

  if (role === 'Freelancer') {
    const firstName = activePersona.name.split(' ')[0];
    headline = `Welcome back, <span class="accent-orange">${esc(firstName)}.</span>`;
  } else if (role === 'Client') {
    headline = `Welcome back, <span class="accent-orange">${esc(activePersona.name)}.</span>`;
    primaryBtn = { label: 'Post AI Project →', tab: 'projects' };
    secondaryBtn = { label: 'Review Proposals →', tab: 'proposals' };
  } else if (role === 'Admin') {
    headline = `Platform <span class="accent-orange">Governance.</span>`;
    primaryBtn = { label: 'Handle Disputes →', tab: 'disputes' };
    secondaryBtn = { label: 'Skills & Categories →', tab: 'reports' };
  } else {
    headline = `Executive <span class="accent-orange">Analytics.</span>`;
    primaryBtn = { label: 'SQL Views & Reports →', tab: 'reports' };
    secondaryBtn = { label: 'Payment Ledger →', tab: 'payments' };
  }

  // Compute role-specific KPI cards
  let kpi1 = { val: money(overview.kpis.gross_volume), lbl: 'Platform Volume' };
  let kpi5 = { val: `${Number(overview.kpis.avg_client_rating || 0).toFixed(1)}/5`, lbl: 'Client Rating' };

  if (role === 'Freelancer') {
    const fRows = await api('/reports/views/freelancers');
    const me = fRows.rows.find((r) => Number(r.freelancer_id) === Number(freelancerId));
    kpi1 = { val: money(me ? me.total_net_earnings : 0), lbl: 'Total Net Earnings' };
    kpi5 = { val: `${Number(me?.live_avg_rating || 0).toFixed(1)}/5`, lbl: 'Your Client Rating' };
  } else if (role === 'Client') {
    const cRows = await api('/reports/views/clients');
    const me = cRows.rows.find((r) => Number(r.client_id) === Number(clientId));
    kpi1 = { val: money(me ? me.total_paid_spend : 0), lbl: 'Total Paid Spend' };
    kpi5 = { val: `${me ? me.completed_projects : 0}`, lbl: 'Completed Projects' };
  } else if (role === 'Admin') {
    kpi1 = { val: `${overview.kpis.open_disputes}`, lbl: 'Open Disputes' };
    kpi5 = { val: `${overview.kpis.total_freelancers + overview.kpis.total_clients}`, lbl: 'Verified Accounts' };
  } else {
    kpi1 = { val: money(overview.kpis.total_platform_fees), lbl: 'Platform Fee Revenue' };
  }

  const revRows = revenueReport.rows || [];
  const maxRev = Math.max(...revRows.map((r) => Number(r.gross_volume || 0)), 1);

  container.innerHTML = `
    <!-- Workspace Hero -->
    <section class="ws-hero">
      <div>
        <span class="eyebrow">${esc(eyebrow)}</span>
        <h1>${headline}</h1>
        <p style="color:var(--ink-muted); max-width:520px; margin:0 0 16px;">
          Manage AI projects, proposals, milestone payments, and live database activity across Nexora.
        </p>
        <div style="display:flex; gap:10px; flex-wrap:wrap;">
          <button class="btn btn-primary" data-goto="${primaryBtn.tab}">${primaryBtn.label}</button>
          <button class="btn btn-outline" data-goto="${secondaryBtn.tab}">${secondaryBtn.label}</button>
        </div>
      </div>
      <div class="card" style="display:flex; align-items:center; justify-content:space-between; gap:14px;">
        <div>
          <span class="eyebrow">Active Role</span>
          <div style="font-family:var(--font-display); font-size:20px; font-weight:600; margin-top:4px;">${esc(activePersona.name)}</div>
          <div style="font-size:12px; color:var(--ink-muted);">${esc(activePersona.subtitle)}</div>
        </div>
        ${motifSvg(role === 'Freelancer' ? 0 : role === 'Client' ? 2 : 4)}
      </div>
    </section>

    <!-- 5 KPI Cards -->
    <section class="kpi-row">
      <div class="kpi-card">
        ${motifSvg(0)}
        <div>
          <div class="kpi-val">${kpi1.val}</div>
          <div class="kpi-lbl">${kpi1.lbl}</div>
        </div>
      </div>
      <div class="kpi-card">
        ${motifSvg(1)}
        <div>
          <div class="kpi-val">${activeAssignments.length}</div>
          <div class="kpi-lbl">Active Assignments</div>
        </div>
      </div>
      <div class="kpi-card">
        ${motifSvg(2)}
        <div>
          <div class="kpi-val">${activeProposals.length}</div>
          <div class="kpi-lbl">Active Proposals</div>
        </div>
      </div>
      <div class="kpi-card">
        ${motifSvg(3)}
        <div>
          <div class="kpi-val">${openProjects.length}</div>
          <div class="kpi-lbl">Open AI Projects</div>
        </div>
      </div>
      <div class="kpi-card">
        ${motifSvg(4)}
        <div>
          <div class="kpi-val">${kpi5.val}</div>
          <div class="kpi-lbl">${kpi5.lbl}</div>
        </div>
      </div>
    </section>

    <!-- Top Bento Row -->
    <section class="bento-top">
      <!-- Recommended / Open Projects -->
      <div class="card">
        <div class="section-head">
          <div>
            <span class="eyebrow">Recommended For You</span>
            <h3 class="serif-title" style="font-size:22px;">Projects You'll Love</h3>
          </div>
          <button class="btn btn-ghost btn-sm" data-goto="projects">View All &rarr;</button>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
          ${openProjects.slice(0, 2).map((p, idx) => `
            <div style="border:1px solid var(--border-hairline); border-radius:10px; padding:12px; background:var(--bg-canvas);">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
                ${motifSvg(idx)}
                ${statusPill(p.status)}
              </div>
              <div style="font-weight:700; font-size:13px; margin-bottom:6px;">${esc(p.title)}</div>
              <div style="display:flex; flex-wrap:wrap; gap:4px; margin-bottom:8px;">
                ${(p.requirements || []).slice(0, 2).map((r) => `<span class="tag-chip">${esc(r.skill_name || 'AI')}</span>`).join('')}
              </div>
              <div style="font-size:12px; font-weight:600;">${money(p.budget_min)} – ${money(p.budget_max)}</div>
            </div>
          `).join('')}
        </div>
      </div>

      <!-- Active Proposals -->
      <div class="card">
        <div class="section-head">
          <div>
            <span class="eyebrow">Pipeline</span>
            <h3 class="serif-title" style="font-size:20px;">Active Proposals (${activeProposals.length})</h3>
          </div>
          <button class="btn btn-ghost btn-sm" data-goto="proposals">View All &rarr;</button>
        </div>
        ${activeProposals.length ? activeProposals.slice(0, 3).map((pr, idx) => `
          <div class="mini-list-item">
            <div style="display:flex; align-items:center; gap:10px;">
              ${motifSvg(idx + 2)}
              <div>
                <div style="font-weight:600; font-size:13px;">${esc(pr.project_title)}</div>
                <div style="font-size:11px; color:var(--ink-muted);">
                  ${esc(role === 'Freelancer' ? pr.client_name : pr.freelancer_name)} &middot; ${money(pr.bid_amount)}
                </div>
              </div>
            </div>
            ${statusPill(pr.status)}
          </div>
        `).join('') : '<div style="color:var(--ink-muted); font-size:13px;">No pending proposals for this view.</div>'}
      </div>

      <!-- Dark Navy Revenue / Earnings Snapshot -->
      <div class="card-navy" style="display:flex; flex-direction:column; justify-content:space-between;">
        <div>
          <span class="eyebrow">Revenue Snapshot</span>
          <div style="font-family:var(--font-display); font-size:32px; font-weight:600; margin-top:6px;">
            ${money(overview.kpis.gross_volume)}
          </div>
          <div style="font-size:12px; color:rgba(246,239,228,0.75);">
            Platform fees earned: ${money(overview.kpis.total_platform_fees)}
          </div>
        </div>

        <div class="bar-chart">
          ${revRows.map((r, i) => {
            const pct = Math.max(15, Math.round((Number(r.gross_volume) / maxRev) * 100));
            return `
              <div class="bar-col" title="${esc(r.revenue_month)}: ${money(r.gross_volume)}">
                <div class="bar-rect ${i === revRows.length - 1 ? 'highlight' : ''}" style="height:${pct}%;"></div>
                <span class="bar-label">${esc(String(r.revenue_month).slice(5))}</span>
              </div>
            `;
          }).join('')}
        </div>

        <div style="display:flex; justify-content:space-between; font-size:12px; border-top:1px solid rgba(255,255,255,0.12); padding-top:10px;">
          <span style="color:rgba(246,239,228,0.72);">Transactions</span>
          <strong>${revRows.reduce((s, r) => s + Number(r.transactions_count || 0), 0)} Paid</strong>
        </div>
      </div>
    </section>

    <!-- Bottom Bento Row -->
    <section class="bento-bottom">
      <!-- Current Assignments -->
      <div class="card">
        <div class="section-head">
          <div>
            <span class="eyebrow">Execution</span>
            <h3 class="serif-title" style="font-size:20px;">Current Assignments (${activeAssignments.length})</h3>
          </div>
          <button class="btn btn-ghost btn-sm" data-goto="assignments">View All &rarr;</button>
        </div>

        ${activeAssignments.length ? activeAssignments.slice(0, 4).map((a) => `
          <div class="mini-list-item">
            <div style="flex:1; min-width:0;">
              <div style="font-weight:600; font-size:13px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                ${esc(a.project_title)}
              </div>
              <div style="font-size:11px; color:var(--ink-muted);">
                ${esc(a.client_name)} &middot; ${esc(a.freelancer_name)}
              </div>
            </div>
            <div style="width:120px;">
              <div class="progress-track">
                <div class="progress-fill" style="width:${Number(a.progress_percent)}%;"></div>
              </div>
            </div>
            <span style="font-size:12px; font-weight:600; width:36px; text-align:right;">${a.progress_percent}%</span>
            <span style="font-size:11px; color:var(--ink-muted); width:72px; text-align:right;">Due ${esc(String(a.due_date).slice(0, 10))}</span>
          </div>
        `).join('') : '<div style="color:var(--ink-muted); font-size:13px;">No active assignments in this scope.</div>'}
      </div>

      <!-- Recent Reviews -->
      <div class="card">
        <div class="section-head">
          <div>
            <span class="eyebrow">Feedback</span>
            <h3 class="serif-title" style="font-size:20px;">Recent Reviews</h3>
          </div>
          <button class="btn btn-ghost btn-sm" data-goto="reviews">View All &rarr;</button>
        </div>

        ${overview.recentReviews.slice(0, 2).map((r) => `
          <div style="padding:12px; background:var(--bg-canvas); border:1px solid var(--border-hairline); border-radius:10px; margin-bottom:10px;">
            <div style="font-family:var(--font-display); font-style:italic; font-size:14px; line-height:1.45;">
              "${esc(r.comment)}"
            </div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-top:8px; font-size:12px;">
              <span style="color:var(--ink-muted);">${esc(r.reviewer_role)}: <strong>${esc(r.reviewer_role === 'Client' ? r.client_name : r.freelancer_name)}</strong></span>
              <span style="color:var(--orange); font-weight:700;">&#9733; ${r.rating}.0</span>
            </div>
          </div>
        `).join('')}
      </div>

      <!-- Insight Card -->
      <div class="card" style="display:flex; flex-direction:column; justify-content:space-between;">
        <div>
          <div class="section-head" style="margin-bottom:6px;">
            <span class="eyebrow">Insight</span>
            <span class="pill pill-orange">Live DB</span>
          </div>
          <h3 class="serif-title" style="font-size:24px; line-height:1.15;">
            Great Momentum.<br><span class="accent-orange">Keep Going.</span>
          </h3>
          <p style="font-size:13px; color:var(--ink-muted); margin-top:10px;">
            ${overview.kpis.open_projects} open AI projects are actively accepting proposals, and ${overview.kpis.open_disputes} disputes currently require staff review.
          </p>
        </div>
        <button class="btn btn-dark btn-sm" data-goto="reports" style="align-self:flex-start;">
          Inspect SQL Views &rarr;
        </button>
      </div>
    </section>
  `;

  container.querySelectorAll('[data-goto]').forEach((el) => {
    el.addEventListener('click', () => actions.setTab(el.dataset.goto));
  });
}
