import { api, esc, money, toast } from '../api.js';

export async function renderReports(container, state, actions) {
  const activeViewKey = state.filters.reportView || 'freelancers';
  const [viewRes, revRes, categories, skills, health] = await Promise.all([
    api(`/reports/views/${activeViewKey}`),
    api('/reports/revenue'),
    api('/categories'),
    api('/skills'),
    api('/health')
  ]);

  const rows = viewRes.rows || [];
  const cols = rows.length ? Object.keys(rows[0]) : [];

  container.innerHTML = `
    <div class="section-head">
      <div>
        <span class="eyebrow">Managers &amp; Decision Makers &middot; Admin Taxonomy</span>
        <h2 class="serif-title" style="font-size:30px;">Analytics, SQL Views &amp; Stored Procedures</h2>
      </div>
      <div style="display:flex; gap:8px; align-items:center;">
        <span class="pill pill-navy">Engine: ${esc(health.engine.toUpperCase())}</span>
        ${health.engine === 'sqlite' ? `<button id="btn-reset-demo" class="btn btn-ghost btn-sm">Reset Local Demo DB</button>` : ''}
      </div>
    </div>

    <!-- 1. Interactive SQL Views Inspector -->
    <div class="card" style="margin-bottom:18px;">
      <div class="section-head">
        <div>
          <span class="eyebrow">Live Database Views</span>
          <h3 class="serif-title" style="font-size:22px;"><code>${esc(viewRes.view)}</code></h3>
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          ${[
            ['freelancers', 'vw_freelancer_project_summary'],
            ['clients', 'vw_client_project_summary'],
            ['payments', 'vw_project_payment_summary'],
            ['categories', 'vw_ai_category_analytics']
          ].map(([key, label]) => `
            <button class="btn btn-sm ${activeViewKey === key ? 'btn-dark' : 'btn-ghost'}" data-view-key="${key}">
              ${esc(label)}
            </button>
          `).join('')}
        </div>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>${cols.map((c) => `<th>${esc(c)}</th>`).join('')}</tr>
          </thead>
          <tbody>
            ${rows.map((r) => `
              <tr>
                ${cols.map((c) => `<td>${esc(r[c])}</td>`).join('')}
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>

    <!-- 2. Stored Procedures Console -->
    <div class="grid-2" style="margin-bottom:18px;">
      <!-- sp_generate_revenue_report -->
      <div class="card">
        <span class="eyebrow">Stored Procedure</span>
        <h3 class="serif-title" style="font-size:20px; margin:4px 0 12px;"><code>sp_generate_revenue_report</code></h3>
        <div class="table-wrap">
          <table>
            <thead>
              <tr><th>Month</th><th>Txns</th><th>Gross Volume</th><th>Platform Fees</th><th>Net Payouts</th></tr>
            </thead>
            <tbody>
              ${revRes.rows.map((r) => `
                <tr>
                  <td class="mono">${esc(r.revenue_month)}</td>
                  <td>${r.transactions_count}</td>
                  <td><strong>${money(r.gross_volume)}</strong></td>
                  <td style="color:var(--orange);">${money(r.platform_fees_earned)}</td>
                  <td style="color:var(--emerald-ink);">${money(r.net_freelancer_payouts)}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- sp_search_freelancers_by_skill -->
      <div class="card">
        <span class="eyebrow">Stored Procedure</span>
        <h3 class="serif-title" style="font-size:20px; margin:4px 0 12px;"><code>sp_search_freelancers_by_skill</code></h3>
        <form id="form-sp-skill" style="display:flex; gap:8px; margin-bottom:12px;">
          <input name="skill" placeholder="Skill keyword (e.g., RAG, PyTorch, OCR)" value="RAG" />
          <input name="min_rating" type="number" step="0.5" min="0" max="5" value="0" style="width:90px;" />
          <button class="btn btn-primary btn-sm" type="submit">Run SP</button>
        </form>
        <div id="sp-skill-results" style="max-height:220px; overflow-y:auto;"></div>
      </div>
    </div>

    <!-- 3. Admin AI Skill & Category Management -->
    <div class="grid-2">
      <div class="card">
        <span class="eyebrow">Admin Staff Catalog</span>
        <h3 class="serif-title" style="font-size:20px; margin:4px 0 10px;">Add AI Skill (${skills.length} total)</h3>
        <form id="form-admin-skill">
          <div class="grid-2">
            <div class="form-group">
              <label>AI Category</label>
              <select name="category_id">
                ${categories.map((c) => `<option value="${c.category_id}">${esc(c.category_name)}</option>`).join('')}
              </select>
            </div>
            <div class="form-group">
              <label>Skill Name</label>
              <input name="skill_name" required placeholder="e.g., Multimodal Agents" />
            </div>
          </div>
          <div class="form-group">
            <label>Description</label>
            <input name="description" required placeholder="Short capability description..." />
          </div>
          <button class="btn btn-dark btn-sm" type="submit">+ Add AI Skill</button>
        </form>
      </div>

      <div class="card">
        <span class="eyebrow">Admin Staff Catalog</span>
        <h3 class="serif-title" style="font-size:20px; margin:4px 0 10px;">Add AI Category (${categories.length} total)</h3>
        <form id="form-admin-cat">
          <div class="form-group">
            <label>Category Name</label>
            <input name="category_name" required placeholder="e.g., Robotics & Embodied AI" />
          </div>
          <div class="form-group">
            <label>Description</label>
            <input name="description" required placeholder="Scope of AI projects in this category..." />
          </div>
          <button class="btn btn-dark btn-sm" type="submit">+ Add AI Category</button>
        </form>
      </div>
    </div>
  `;

  container.querySelectorAll('[data-view-key]').forEach((b) => {
    b.addEventListener('click', () => {
      state.filters.reportView = b.dataset.viewKey;
      actions.refresh();
    });
  });

  const runSkillSearch = async (skill, minRating) => {
    const res = await api(`/reports/freelancers-by-skill?skill=${encodeURIComponent(skill)}&min_rating=${minRating}`);
    const out = container.querySelector('#sp-skill-results');
    if (!res.rows.length) {
      out.innerHTML = '<div style="color:var(--ink-muted); font-size:12px;">No matching freelancers found.</div>';
      return;
    }
    out.innerHTML = res.rows.map((r) => `
      <div class="mini-list-item">
        <div>
          <strong>${esc(r.full_name)}</strong> <span class="tag-chip">${esc(r.skill_name)}</span>
          <div style="font-size:11px; color:var(--ink-muted);">${esc(r.proficiency_level)} (${r.years_experience}y) &middot; ${money(r.hourly_rate)}/hr</div>
        </div>
        <span style="color:var(--orange); font-weight:700;">&#9733; ${Number(r.live_rating).toFixed(1)}</span>
      </div>
    `).join('');
  };

  container.querySelector('#form-sp-skill').addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    runSkillSearch(fd.get('skill'), fd.get('min_rating'));
  });
  runSkillSearch('RAG', 0);

  container.querySelector('#form-admin-skill').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api('/skills', { method: 'POST', body: JSON.stringify(Object.fromEntries(fd.entries())) });
      toast('AI skill added to catalog.');
      actions.refresh();
    } catch (err) {
      toast(err.message, true);
    }
  });

  container.querySelector('#form-admin-cat').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      await api('/categories', { method: 'POST', body: JSON.stringify(Object.fromEntries(fd.entries())) });
      toast('AI category added to catalog.');
      actions.refresh();
    } catch (err) {
      toast(err.message, true);
    }
  });

  container.querySelector('#btn-reset-demo')?.addEventListener('click', async () => {
    await api('/system/reset-demo', { method: 'POST' });
    toast('Local SQLite demo database restored to initial seeded state.');
    actions.refresh();
  });
}
