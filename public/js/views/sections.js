import { api, esc, money, initials, statusPill, openModal, toast } from '../api.js';
import { motifSvg } from '../art.js';
import { showFreelancerModal } from './marketplace.js';

// ============================================================================
// PROJECTS & REQUIREMENTS
// ============================================================================
export async function renderProjects(container, state, actions) {
  const q = state.search || '';
  const statusFilter = state.filters.projectStatus || '';
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (statusFilter) params.set('status', statusFilter);

  const [projects, categories, clients, skills] = await Promise.all([
    api(`/projects?${params.toString()}`),
    api('/categories'),
    api('/clients'),
    api('/skills')
  ]);

  container.innerHTML = `
    <div class="section-head">
      <div>
        <span class="eyebrow">AI Project Marketplace</span>
        <h2 class="serif-title" style="font-size:30px;">AI Projects &amp; Requirements</h2>
      </div>
      <div style="display:flex; gap:10px; align-items:center;">
        <select id="proj-status-filter" style="width:auto;">
          <option value="">All Statuses</option>
          ${['Open', 'In Progress', 'Under Review', 'Completed', 'Cancelled'].map((s) =>
            `<option value="${s}" ${statusFilter === s ? 'selected' : ''}>${s}</option>`
          ).join('')}
        </select>
        <button id="btn-new-project" class="btn btn-primary">+ Post AI Project</button>
      </div>
    </div>

    <div style="display:grid; gap:14px;">
      ${projects.map((p, idx) => `
        <div class="card">
          <div style="display:flex; justify-content:space-between; gap:16px; flex-wrap:wrap;">
            <div style="flex:1; min-width:260px;">
              <div style="display:flex; align-items:center; gap:10px; margin-bottom:6px;">
                ${motifSvg(idx)}
                <div>
                  <div style="font-weight:700; font-size:16px;">${esc(p.title)}</div>
                  <div style="font-size:12px; color:var(--ink-muted);">
                    ${esc(p.client_name)} (${esc(p.client_type)}) &middot; ${esc(p.category_name)}
                  </div>
                </div>
              </div>
              <p style="margin:8px 0 10px; color:var(--ink-muted); font-size:13px;">${esc(p.description)}</p>
              <div style="display:flex; flex-wrap:wrap; gap:6px;">
                ${(p.requirements || []).map((r) => `
                  <span class="tag-chip" title="${esc(r.requirement_detail)}">
                    ${esc(r.requirement_title)} ${r.skill_name ? `(${esc(r.skill_name)})` : ''}
                  </span>
                `).join('')}
              </div>
            </div>

            <div style="text-align:right; display:flex; flex-direction:column; justify-content:space-between; align-items:flex-end; gap:8px;">
              <div>
                ${statusPill(p.status)}
                <div style="font-family:var(--font-display); font-size:20px; font-weight:600; margin-top:6px;">
                  ${money(p.budget_min)} – ${money(p.budget_max)}
                </div>
                <div style="font-size:11px; color:var(--ink-muted);">
                  Deadline: ${esc(String(p.deadline_date).slice(0, 10))} &middot; ${p.proposal_count} proposals
                </div>
              </div>

              <div style="display:flex; gap:8px;">
                <button class="btn btn-ghost btn-sm" data-add-req="${p.project_id}">+ Requirement</button>
                ${p.status === 'Open' ? `
                  <button class="btn btn-dark btn-sm" data-submit-bid="${p.project_id}" data-proj-title="${esc(p.title)}">
                    Submit Proposal &rarr;
                  </button>
                ` : ''}
              </div>
            </div>
          </div>
        </div>
      `).join('')}
    </div>
  `;

  container.querySelector('#proj-status-filter').addEventListener('change', (e) => {
    state.filters.projectStatus = e.target.value;
    actions.refresh();
  });

  container.querySelector('#btn-new-project').addEventListener('click', () => {
    openModal('Post New AI Project (sp_create_project)', `
      <form id="form-new-project">
        <div class="grid-2">
          <div class="form-group">
            <label>Client Organization</label>
            <select name="client_id" required>
              ${clients.map((c) => `<option value="${c.client_id}" ${Number(c.client_id) === Number(state.persona.clientId) ? 'selected' : ''}>${esc(c.organization_name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>AI Category</label>
            <select name="category_id" required>
              ${categories.map((c) => `<option value="${c.category_id}">${esc(c.category_name)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-group">
          <label>Project Title</label>
          <input name="title" placeholder="e.g., Enterprise RAG Assistant for Legal Docs" required />
        </div>
        <div class="form-group">
          <label>Description</label>
          <textarea name="description" rows="3" placeholder="Describe goals, expected AI deliverables, and data sources..." required></textarea>
        </div>
        <div class="grid-3">
          <div class="form-group">
            <label>Min Budget ($)</label>
            <input name="budget_min" type="number" min="100" value="2500" required />
          </div>
          <div class="form-group">
            <label>Max Budget ($)</label>
            <input name="budget_max" type="number" min="100" value="4500" required />
          </div>
          <div class="form-group">
            <label>Deadline</label>
            <input name="deadline_date" type="date" value="2027-03-15" required />
          </div>
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label>Primary Required Skill</label>
            <select name="req_skill_id">
              <option value="">None / General</option>
              ${skills.map((s) => `<option value="${s.skill_id}">${esc(s.skill_name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Core Requirement Title</label>
            <input name="req_title" placeholder="e.g., Hybrid Vector Search" required />
          </div>
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%; justify-content:center;">Create AI Project</button>
      </form>
    `, (body, close) => {
      body.querySelector('#form-new-project').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        try {
          await api('/projects', {
            method: 'POST',
            body: JSON.stringify({
              client_id: Number(fd.get('client_id')),
              category_id: Number(fd.get('category_id')),
              title: fd.get('title'),
              description: fd.get('description'),
              budget_min: Number(fd.get('budget_min')),
              budget_max: Number(fd.get('budget_max')),
              deadline_date: fd.get('deadline_date'),
              estimated_weeks: 4,
              requirements: [{
                skill_id: fd.get('req_skill_id') || null,
                requirement_title: fd.get('req_title'),
                requirement_detail: fd.get('req_title'),
                priority: 'Must Have'
              }]
            })
          });
          toast('AI Project created!');
          close();
          actions.refresh();
        } catch (err) {
          toast(err.message, true);
        }
      });
    });
  });

  container.querySelectorAll('[data-add-req]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const pid = btn.dataset.addReq;
      openModal('Add Project Requirement', `
        <form id="form-add-req">
          <div class="form-group">
            <label>Required AI Skill</label>
            <select name="skill_id">
              <option value="">General Requirement</option>
              ${skills.map((s) => `<option value="${s.skill_id}">${esc(s.skill_name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>Requirement Title</label>
            <input name="requirement_title" required placeholder="e.g., Latency under 400ms" />
          </div>
          <div class="form-group">
            <label>Detail</label>
            <textarea name="requirement_detail" rows="2" required></textarea>
          </div>
          <div class="form-group">
            <label>Priority</label>
            <select name="priority"><option>Must Have</option><option>Nice to Have</option></select>
          </div>
          <button class="btn btn-primary" type="submit">Save Requirement</button>
        </form>
      `, (body, close) => {
        body.querySelector('#form-add-req').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          try {
            await api(`/projects/${pid}/requirements`, {
              method: 'POST',
              body: JSON.stringify(Object.fromEntries(fd.entries()))
            });
            toast('Requirement added.');
            close();
            actions.refresh();
          } catch (err) {
            toast(err.message, true);
          }
        });
      });
    });
  });

  container.querySelectorAll('[data-submit-bid]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const freelancers = await api('/freelancers');
      openModal(`Submit Proposal — ${btn.dataset.projTitle}`, `
        <form id="form-new-proposal">
          <div class="form-group">
            <label>Submitting As Freelancer</label>
            <select name="freelancer_id" required>
              ${freelancers.map((f) => `<option value="${f.freelancer_id}" ${Number(f.freelancer_id) === Number(state.persona.freelancerId) ? 'selected' : ''}>${esc(f.full_name)} (${esc(f.headline)})</option>`).join('')}
            </select>
          </div>
          <div class="grid-2">
            <div class="form-group">
              <label>Bid Amount ($)</label>
              <input name="bid_amount" type="number" min="100" value="3200" required />
            </div>
            <div class="form-group">
              <label>Estimated Delivery (days)</label>
              <input name="estimated_days" type="number" min="1" value="21" required />
            </div>
          </div>
          <div class="form-group">
            <label>Cover Letter / Architecture Approach</label>
            <textarea name="cover_letter" rows="3" required placeholder="Outline your technical plan, relevant models, and milestones..."></textarea>
          </div>
          <button class="btn btn-primary" type="submit" style="width:100%; justify-content:center;">Submit Proposal</button>
        </form>
      `, (body, close) => {
        body.querySelector('#form-new-proposal').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          try {
            await api('/proposals', {
              method: 'POST',
              body: JSON.stringify({
                project_id: Number(btn.dataset.submitBid),
                freelancer_id: Number(fd.get('freelancer_id')),
                bid_amount: Number(fd.get('bid_amount')),
                estimated_days: Number(fd.get('estimated_days')),
                cover_letter: fd.get('cover_letter')
              })
            });
            toast('Proposal submitted!');
            close();
            actions.refresh();
          } catch (err) {
            toast(err.message, true);
          }
        });
      });
    });
  });
}

// ============================================================================
// AI SERVICES
// ============================================================================
export async function renderServices(container, state, actions) {
  const params = new URLSearchParams();
  if (state.search) params.set('q', state.search);
  if (state.filters.category_id) params.set('category_id', state.filters.category_id);

  const [services, categories, freelancers] = await Promise.all([
    api(`/services?${params.toString()}`),
    api('/categories'),
    api('/freelancers')
  ]);

  container.innerHTML = `
    <div class="section-head">
      <div>
        <span class="eyebrow">Packaged Offerings</span>
        <h2 class="serif-title" style="font-size:30px;">AI Services Directory</h2>
      </div>
      <div style="display:flex; gap:10px;">
        <select id="svc-cat-filter" style="width:auto;">
          <option value="">All Categories</option>
          ${categories.map((c) => `<option value="${c.category_id}" ${String(state.filters.category_id) === String(c.category_id) ? 'selected' : ''}>${esc(c.category_name)}</option>`).join('')}
        </select>
        <button id="btn-new-service" class="btn btn-primary">+ Create AI Service</button>
      </div>
    </div>

    <div class="grid-3">
      ${services.map((s, idx) => `
        <div class="card" style="display:flex; flex-direction:column; justify-content:space-between; gap:12px;">
          <div>
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px;">
              ${motifSvg(idx)}
              ${statusPill(s.is_active ? 'Active' : 'Suspended')}
            </div>
            <span class="eyebrow">${esc(s.category_name)}</span>
            <h3 class="serif-title" style="font-size:19px; margin:4px 0 8px;">${esc(s.service_title)}</h3>
            <p style="font-size:12px; color:var(--ink-muted); margin:0;">${esc(s.description)}</p>
          </div>

          <div style="padding-top:10px; border-top:1px solid var(--border-hairline); display:flex; justify-content:space-between; align-items:center;">
            <div>
              <div style="font-weight:600; font-size:12px;">${esc(s.freelancer_name)}</div>
              <div style="font-size:11px; color:var(--ink-muted);">${s.delivery_days} days delivery</div>
            </div>
            <div style="text-align:right;">
              <strong style="font-family:var(--font-display); font-size:20px;">${money(s.base_price)}</strong>
            </div>
          </div>
        </div>
      `).join('')}
    </div>
  `;

  container.querySelector('#svc-cat-filter').addEventListener('change', (e) => {
    state.filters.category_id = e.target.value;
    actions.refresh();
  });

  container.querySelector('#btn-new-service').addEventListener('click', () => {
    openModal('Publish New AI Service', `
      <form id="form-new-service">
        <div class="grid-2">
          <div class="form-group">
            <label>Freelancer</label>
            <select name="freelancer_id" required>
              ${freelancers.map((f) => `<option value="${f.freelancer_id}" ${Number(f.freelancer_id) === Number(state.persona.freelancerId) ? 'selected' : ''}>${esc(f.full_name)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>AI Category</label>
            <select name="category_id" required>
              ${categories.map((c) => `<option value="${c.category_id}">${esc(c.category_name)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-group">
          <label>Service Title</label>
          <input name="service_title" required placeholder="e.g., Custom Fine-Tuned Vision Pipeline" />
        </div>
        <div class="form-group">
          <label>Description</label>
          <textarea name="description" rows="3" required></textarea>
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label>Base Price ($)</label>
            <input name="base_price" type="number" min="100" value="2800" required />
          </div>
          <div class="form-group">
            <label>Delivery Days</label>
            <input name="delivery_days" type="number" min="1" value="14" required />
          </div>
        </div>
        <button class="btn btn-primary" type="submit" style="width:100%; justify-content:center;">Publish Service</button>
      </form>
    `, (body, close) => {
      body.querySelector('#form-new-service').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        try {
          await api('/services', {
            method: 'POST',
            body: JSON.stringify(Object.fromEntries(fd.entries()))
          });
          toast('AI Service published!');
          close();
          actions.refresh();
        } catch (err) {
          toast(err.message, true);
        }
      });
    });
  });
}

// ============================================================================
// FREELANCERS & CLIENTS DIRECTORY
// ============================================================================
export async function renderFreelancers(container, state, actions) {
  const [freelancers, clients, skills] = await Promise.all([
    api('/freelancers' + (state.search ? `?q=${encodeURIComponent(state.search)}` : '')),
    api('/clients'),
    api('/skills')
  ]);

  container.innerHTML = `
    <div class="section-head">
      <div>
        <span class="eyebrow">Talent &amp; Organizations</span>
        <h2 class="serif-title" style="font-size:30px;">Freelancer &amp; Client Profiles</h2>
      </div>
      <div style="display:flex; gap:10px;">
        <button id="btn-new-freelancer" class="btn btn-primary">+ Register Freelancer</button>
        <button id="btn-new-client" class="btn btn-outline">+ Register Client</button>
      </div>
    </div>

    <div class="grid-3" style="margin-bottom:26px;">
      ${freelancers.map((f) => `
        <div class="card" style="display:flex; flex-direction:column; gap:10px;">
          <div style="display:flex; justify-content:space-between; align-items:flex-start;">
            <div style="display:flex; gap:10px; align-items:center;">
              <div class="avatar-badge">${esc(initials(f.full_name))}</div>
              <div>
                <div style="font-weight:700;">${esc(f.full_name)} ${f.verified ? '&#10003;' : ''}</div>
                <div style="font-size:12px; color:var(--ink-muted);">${esc(f.headline)}</div>
              </div>
            </div>
            ${statusPill(f.account_status === 'Active' ? f.availability_status : f.account_status)}
          </div>
          <div style="display:flex; flex-wrap:wrap; gap:5px;">
            ${(f.skills || []).map((s) => `<span class="tag-chip">${esc(s.skill_name)}</span>`).join('')}
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; margin-top:auto; padding-top:8px; border-top:1px solid var(--border-hairline);">
            <span style="font-size:12px; font-weight:600;"><span style="color:var(--orange);">&#9733;</span> ${Number(f.avg_rating || 0).toFixed(2)} (${f.total_reviews}) &middot; ${money(f.hourly_rate)}/hr</span>
            <div style="display:flex; gap:6px;">
              <button class="btn btn-ghost btn-sm" data-view-f="${f.freelancer_id}">Inspect</button>
              ${state.persona.role === 'Admin' ? `
                <button class="btn btn-ghost btn-sm" data-toggle-f="${f.freelancer_id}" data-cur="${f.account_status}">
                  ${f.account_status === 'Active' ? 'Suspend' : 'Activate'}
                </button>
              ` : ''}
            </div>
          </div>
        </div>
      `).join('')}
    </div>

    <div class="section-head">
      <h3 class="serif-title" style="font-size:24px;">Registered Client Organizations (${clients.length})</h3>
    </div>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Organization</th>
            <th>Contact</th>
            <th>Industry &amp; Type</th>
            <th>Country</th>
            <th>Projects</th>
            <th>Paid Spend</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          ${clients.map((c) => `
            <tr>
              <td><strong>${esc(c.organization_name)}</strong></td>
              <td>${esc(c.contact_name)}<div style="font-size:11px; color:var(--ink-muted);">${esc(c.email)}</div></td>
              <td>${esc(c.industry)} <span class="tag-chip">${esc(c.client_type)}</span></td>
              <td>${esc(c.country)}</td>
              <td>${c.total_projects_posted || 0}</td>
              <td><strong>${money(c.total_paid_spend)}</strong></td>
              <td>${statusPill(c.account_status)}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;

  container.querySelectorAll('[data-view-f]').forEach((b) => {
    b.addEventListener('click', () => showFreelancerModal(b.dataset.viewF));
  });

  container.querySelectorAll('[data-toggle-f]').forEach((b) => {
    b.addEventListener('click', async () => {
      const nextStatus = b.dataset.cur === 'Active' ? 'Suspended' : 'Active';
      await api(`/freelancers/${b.dataset.toggleF}`, {
        method: 'PATCH',
        body: JSON.stringify({ account_status: nextStatus })
      });
      toast(`Freelancer account updated to ${nextStatus}.`);
      actions.refresh();
    });
  });

  container.querySelector('#btn-new-freelancer').addEventListener('click', () => {
    openModal('Register AI Freelancer', `
      <form id="form-new-freelancer">
        <div class="grid-2">
          <div class="form-group"><label>Full Name</label><input name="full_name" required /></div>
          <div class="form-group"><label>Email</label><input name="email" type="email" required /></div>
        </div>
        <div class="grid-2">
          <div class="form-group"><label>Headline</label><input name="headline" required placeholder="e.g., Applied LLM Engineer" /></div>
          <div class="form-group"><label>Country</label><input name="country" required value="United Kingdom" /></div>
        </div>
        <div class="grid-2">
          <div class="form-group"><label>Hourly Rate ($)</label><input name="hourly_rate" type="number" min="20" value="110" required /></div>
          <div class="form-group">
            <label>Primary Skill</label>
            <select name="skill_id">
              ${skills.map((s) => `<option value="${s.skill_id}">${esc(s.skill_name)}</option>`).join('')}
            </select>
          </div>
        </div>
        <div class="form-group"><label>Bio</label><textarea name="bio" rows="2" required></textarea></div>
        <button class="btn btn-primary" type="submit" style="width:100%; justify-content:center;">Register Freelancer</button>
      </form>
    `, (body, close) => {
      body.querySelector('#form-new-freelancer').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        try {
          await api('/freelancers', {
            method: 'POST',
            body: JSON.stringify({
              full_name: fd.get('full_name'),
              email: fd.get('email'),
              headline: fd.get('headline'),
              country: fd.get('country'),
              hourly_rate: Number(fd.get('hourly_rate')),
              bio: fd.get('bio'),
              skill_ids: [{ skill_id: Number(fd.get('skill_id')), proficiency_level: 'Expert', years_experience: 4 }]
            })
          });
          toast('Freelancer profile created!');
          close();
          actions.refresh();
        } catch (err) {
          toast(err.message, true);
        }
      });
    });
  });

  container.querySelector('#btn-new-client').addEventListener('click', () => {
    openModal('Register Client Organization', `
      <form id="form-new-client">
        <div class="grid-2">
          <div class="form-group"><label>Organization Name</label><input name="organization_name" required /></div>
          <div class="form-group"><label>Contact Name</label><input name="contact_name" required /></div>
        </div>
        <div class="grid-2">
          <div class="form-group"><label>Email</label><input name="email" type="email" required /></div>
          <div class="form-group"><label>Industry</label><input name="industry" required /></div>
        </div>
        <div class="grid-2">
          <div class="form-group"><label>Country</label><input name="country" required value="United States" /></div>
          <div class="form-group">
            <label>Client Type</label>
            <select name="client_type"><option>Startup</option><option>Enterprise</option><option>Research Lab</option><option>Agency</option><option>SMB</option></select>
          </div>
        </div>
        <button class="btn btn-primary" type="submit" style="width:100%; justify-content:center;">Register Organization</button>
      </form>
    `, (body, close) => {
      body.querySelector('#form-new-client').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        try {
          await api('/clients', { method: 'POST', body: JSON.stringify(Object.fromEntries(fd.entries())) });
          toast('Client organization registered!');
          close();
          actions.refresh();
        } catch (err) {
          toast(err.message, true);
        }
      });
    });
  });
}

// ============================================================================
// PROPOSALS
// ============================================================================
export async function renderProposals(container, state, actions) {
  const proposals = await api('/proposals');

  container.innerHTML = `
    <div class="section-head">
      <div>
        <span class="eyebrow">Bidding &amp; Selection</span>
        <h2 class="serif-title" style="font-size:30px;">Freelancer Proposals</h2>
      </div>
      <span class="pill pill-orange">Accepting a proposal calls sp_assign_freelancer + fires trg_assignment_after_insert</span>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Project</th>
            <th>Freelancer</th>
            <th>Bid &amp; Timeline</th>
            <th>Cover Letter</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${proposals.map((pr) => `
            <tr>
              <td>
                <strong>${esc(pr.project_title)}</strong>
                <div style="font-size:11px; color:var(--ink-muted);">${esc(pr.client_name)} &middot; ${statusPill(pr.project_status)}</div>
              </td>
              <td>
                <strong>${esc(pr.freelancer_name)}</strong>
                <div style="font-size:11px; color:var(--ink-muted);">${esc(pr.freelancer_headline)} (&starf; ${Number(pr.freelancer_rating).toFixed(1)})</div>
              </td>
              <td>
                <strong>${money(pr.bid_amount)}</strong>
                <div style="font-size:11px; color:var(--ink-muted);">${pr.estimated_days} days</div>
              </td>
              <td style="max-width:260px; font-size:12px; color:var(--ink-muted);">${esc(pr.cover_letter)}</td>
              <td>${statusPill(pr.status)}</td>
              <td>
                ${['Pending', 'Shortlisted'].includes(pr.status) && pr.project_status === 'Open' ? `
                  <div style="display:flex; gap:6px; flex-wrap:wrap;">
                    ${pr.status === 'Pending' ? `<button class="btn btn-ghost btn-sm" data-shortlist="${pr.proposal_id}">Shortlist</button>` : ''}
                    <button class="btn btn-primary btn-sm" data-accept="${pr.proposal_id}">Accept &amp; Assign</button>
                    <button class="btn btn-ghost btn-sm" data-reject="${pr.proposal_id}">Reject</button>
                  </div>
                ` : '<span style="font-size:11px; color:var(--ink-muted);">Closed</span>'}
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;

  container.querySelectorAll('[data-shortlist]').forEach((b) => {
    b.addEventListener('click', async () => {
      await api(`/proposals/${b.dataset.shortlist}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'Shortlisted' }) });
      toast('Proposal shortlisted.');
      actions.refresh();
    });
  });

  container.querySelectorAll('[data-reject]').forEach((b) => {
    b.addEventListener('click', async () => {
      await api(`/proposals/${b.dataset.reject}/status`, { method: 'PATCH', body: JSON.stringify({ status: 'Rejected' }) });
      toast('Proposal rejected.');
      actions.refresh();
    });
  });

  container.querySelectorAll('[data-accept]').forEach((b) => {
    b.addEventListener('click', async () => {
      try {
        const res = await api(`/proposals/${b.dataset.accept}/accept`, { method: 'POST', body: JSON.stringify({}) });
        toast(res.message);
        actions.refresh();
      } catch (err) {
        toast(err.message, true);
      }
    });
  });
}

// ============================================================================
// ASSIGNMENTS
// ============================================================================
export async function renderAssignments(container, state, actions) {
  const assignments = await api('/assignments');

  container.innerHTML = `
    <div class="section-head">
      <div>
        <span class="eyebrow">Contract Execution</span>
        <h2 class="serif-title" style="font-size:30px;">Project Assignments &amp; Tracking</h2>
      </div>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Project &amp; Parties</th>
            <th>Agreed</th>
            <th>Paid / Balance</th>
            <th>Progress</th>
            <th>Status</th>
            <th>Due Date</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          ${assignments.map((a) => `
            <tr>
              <td>
                <strong>${esc(a.project_title)}</strong>
                <div style="font-size:11px; color:var(--ink-muted);">${esc(a.client_name)} &harr; ${esc(a.freelancer_name)}</div>
              </td>
              <td><strong>${money(a.agreed_amount)}</strong></td>
              <td>
                <div>${money(a.total_paid)} paid</div>
                <div style="font-size:11px; color:var(--ink-muted);">${money(a.outstanding_balance)} due (${esc(a.settlement_status || 'Unpaid')})</div>
              </td>
              <td style="min-width:140px;">
                <div style="display:flex; align-items:center; gap:8px;">
                  <div class="progress-track"><div class="progress-fill" style="width:${a.progress_percent}%;"></div></div>
                  <span style="font-size:12px; font-weight:600;">${a.progress_percent}%</span>
                </div>
              </td>
              <td>${statusPill(a.assignment_status)}</td>
              <td style="font-size:12px;">${esc(String(a.due_date).slice(0, 10))}</td>
              <td>
                ${['Active', 'Under Review'].includes(a.assignment_status) ? `
                  <button class="btn btn-ghost btn-sm" data-edit-assign="${a.assignment_id}" data-pct="${a.progress_percent}" data-st="${a.assignment_status}">
                    Update Progress
                  </button>
                ` : '<span style="font-size:11px; color:var(--ink-muted);">Finalized</span>'}
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;

  container.querySelectorAll('[data-edit-assign]').forEach((b) => {
    b.addEventListener('click', () => {
      openModal('Update Assignment Progress', `
        <form id="form-upd-assign">
          <div class="form-group">
            <label>Progress (%)</label>
            <input name="progress_percent" type="number" min="0" max="100" value="${b.dataset.pct}" required />
          </div>
          <div class="form-group">
            <label>Assignment Status</label>
            <select name="assignment_status">
              ${['Active', 'Under Review', 'Completed', 'Disputed', 'Cancelled'].map((s) =>
                `<option ${b.dataset.st === s ? 'selected' : ''}>${s}</option>`
              ).join('')}
            </select>
          </div>
          <button class="btn btn-primary" type="submit" style="width:100%; justify-content:center;">Save Update</button>
        </form>
      `, (body, close) => {
        body.querySelector('#form-upd-assign').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          try {
            await api(`/assignments/${b.dataset.editAssign}`, {
              method: 'PATCH',
              body: JSON.stringify({
                progress_percent: Number(fd.get('progress_percent')),
                assignment_status: fd.get('assignment_status')
              })
            });
            toast('Assignment progress updated.');
            close();
            actions.refresh();
          } catch (err) {
            toast(err.message, true);
          }
        });
      });
    });
  });
}

// ============================================================================
// PAYMENTS
// ============================================================================
export async function renderPayments(container, state, actions) {
  const [payments, assignments] = await Promise.all([
    api('/payments'),
    api('/assignments')
  ]);

  const activeAssigns = assignments.filter((a) => a.assignment_status !== 'Cancelled');

  container.innerHTML = `
    <div class="section-head">
      <div>
        <span class="eyebrow">Escrow &amp; Ledger</span>
        <h2 class="serif-title" style="font-size:30px;">Payments &amp; Platform Fees</h2>
      </div>
      <button id="btn-record-pay" class="btn btn-primary">+ Record Milestone Payment</button>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Transaction Ref</th>
            <th>Project &amp; Milestone</th>
            <th>Parties</th>
            <th>Gross</th>
            <th>Fee (UDF)</th>
            <th>Net Payout</th>
            <th>Method</th>
            <th>Status</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          ${payments.map((pay) => `
            <tr>
              <td class="mono">${esc(pay.transaction_ref)}</td>
              <td>
                <strong>${esc(pay.milestone_label)}</strong>
                <div style="font-size:11px; color:var(--ink-muted);">${esc(pay.project_title)}</div>
              </td>
              <td style="font-size:12px;">${esc(pay.client_name)} &rarr; ${esc(pay.freelancer_name)}</td>
              <td><strong>${money(pay.amount)}</strong></td>
              <td style="color:var(--orange);">${money(pay.platform_fee)}</td>
              <td style="color:var(--emerald-ink); font-weight:600;">${money(pay.net_amount)}</td>
              <td>${esc(pay.payment_method)}</td>
              <td>${statusPill(pay.payment_status)}</td>
              <td>
                ${pay.payment_status === 'Pending' || pay.payment_status === 'Partial' ? `
                  <button class="btn btn-dark btn-sm" data-mark-paid="${pay.payment_id}">Mark Paid</button>
                ` : '<span style="font-size:11px; color:var(--ink-muted);">&mdash;</span>'}
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;

  container.querySelectorAll('[data-mark-paid]').forEach((b) => {
    b.addEventListener('click', async () => {
      await api(`/payments/${b.dataset.markPaid}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ payment_status: 'Paid' })
      });
      toast('Payment marked as Paid!');
      actions.refresh();
    });
  });

  container.querySelector('#btn-record-pay').addEventListener('click', () => {
    openModal('Record Verified Payment (sp_record_payment)', `
      <form id="form-new-payment">
        <div class="form-group">
          <label>Project Assignment</label>
          <select name="assignment_id" required>
            ${activeAssigns.map((a) => `<option value="${a.assignment_id}">#${a.assignment_id} — ${esc(a.project_title)} (Bal: ${money(a.outstanding_balance)})</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label>Milestone Label</label>
          <input name="milestone_label" required placeholder="e.g., Milestone 2 — Final Deployment" />
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label>Gross Amount ($)</label>
            <input id="pay-amount-input" name="amount" type="number" min="50" step="0.01" value="1500" required />
          </div>
          <div class="form-group">
            <label>Payment Method</label>
            <select name="payment_method"><option>Escrow</option><option>Card</option><option>Bank Transfer</option><option>Wire</option></select>
          </div>
        </div>
        <div id="fee-preview-box" style="padding:10px 12px; background:var(--bg-canvas); border:1px solid var(--border-hairline); border-radius:8px; margin-bottom:14px; font-size:12px;">
          Calculating platform fee via <code>fn_calculate_platform_fee()</code>...
        </div>
        <button class="btn btn-primary" type="submit" style="width:100%; justify-content:center;">Record Paid Milestone</button>
      </form>
    `, (body, close) => {
      const amtInput = body.querySelector('#pay-amount-input');
      const box = body.querySelector('#fee-preview-box');
      const updatePreview = async () => {
        const res = await api(`/reports/fee-preview?amount=${Number(amtInput.value || 0)}`);
        box.innerHTML = `<strong>${esc(res.rate_label)}</strong>: Platform Fee <strong>${money(res.platform_fee)}</strong> &middot; Freelancer Net Payout <strong>${money(res.net_amount)}</strong>`;
      };
      amtInput.addEventListener('input', updatePreview);
      updatePreview();

      body.querySelector('#form-new-payment').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        try {
          const res = await api('/payments', {
            method: 'POST',
            body: JSON.stringify({
              assignment_id: Number(fd.get('assignment_id')),
              milestone_label: fd.get('milestone_label'),
              amount: Number(fd.get('amount')),
              payment_method: fd.get('payment_method')
            })
          });
          toast(res.message);
          close();
          actions.refresh();
        } catch (err) {
          toast(err.message, true);
        }
      });
    });
  });
}

// ============================================================================
// REVIEWS
// ============================================================================
export async function renderReviews(container, state, actions) {
  const [reviews, assignments] = await Promise.all([
    api('/reviews'),
    api('/assignments')
  ]);

  container.innerHTML = `
    <div class="section-head">
      <div>
        <span class="eyebrow">Trust &amp; Reputation</span>
        <h2 class="serif-title" style="font-size:30px;">Client &amp; Freelancer Reviews</h2>
      </div>
      <button id="btn-new-review" class="btn btn-primary">+ Submit Review</button>
    </div>

    <div class="grid-2">
      ${reviews.map((r) => `
        <div class="card">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px;">
            <span class="pill ${r.reviewer_role === 'Client' ? 'pill-navy' : 'pill-orange'}">${esc(r.reviewer_role)} Review</span>
            <span style="color:var(--orange); font-weight:700; font-size:15px;">&#9733; ${r.rating}.0 / 5</span>
          </div>
          <p style="font-family:var(--font-display); font-style:italic; font-size:16px; margin:8px 0 12px;">"${esc(r.comment)}"</p>
          <div style="font-size:12px; color:var(--ink-muted); border-top:1px solid var(--border-hairline); padding-top:8px;">
            <strong>${esc(r.project_title)}</strong> &middot; ${esc(r.client_name)} &harr; ${esc(r.freelancer_name)}
          </div>
        </div>
      `).join('')}
    </div>
  `;

  container.querySelector('#btn-new-review').addEventListener('click', () => {
    openModal('Submit Assignment Review (Triggers trg_review_after_insert)', `
      <form id="form-new-review">
        <div class="form-group">
          <label>Assignment</label>
          <select name="assignment_id" required>
            ${assignments.map((a) => `<option value="${a.assignment_id}">#${a.assignment_id} — ${esc(a.project_title)} (${esc(a.freelancer_name)})</option>`).join('')}
          </select>
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label>Reviewer Role</label>
            <select name="reviewer_role"><option>Client</option><option>Freelancer</option></select>
          </div>
          <div class="form-group">
            <label>Rating (1–5)</label>
            <select name="rating"><option value="5">5 — Exceptional</option><option value="4">4 — Strong</option><option value="3">3 — Satisfactory</option><option value="2">2 — Needs Work</option><option value="1">1 — Poor</option></select>
          </div>
        </div>
        <div class="form-group">
          <label>Review Comment</label>
          <textarea name="comment" rows="3" required placeholder="Share collaboration and delivery feedback..."></textarea>
        </div>
        <button class="btn btn-primary" type="submit" style="width:100%; justify-content:center;">Publish Review</button>
      </form>
    `, (body, close) => {
      body.querySelector('#form-new-review').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        try {
          await api('/reviews', {
            method: 'POST',
            body: JSON.stringify({
              assignment_id: Number(fd.get('assignment_id')),
              reviewer_role: fd.get('reviewer_role'),
              rating: Number(fd.get('rating')),
              comment: fd.get('comment')
            })
          });
          toast('Review saved and freelancer rating synchronized!');
          close();
          actions.refresh();
        } catch (err) {
          toast(err.message, true);
        }
      });
    });
  });
}

// ============================================================================
// DISPUTES (Administrative Staff Resolution)
// ============================================================================
export async function renderDisputes(container, state, actions) {
  const [disputes, assignments] = await Promise.all([
    api('/disputes'),
    api('/assignments')
  ]);

  container.innerHTML = `
    <div class="section-head">
      <div>
        <span class="eyebrow">Administrative Staff</span>
        <h2 class="serif-title" style="font-size:30px;">Complaints &amp; Dispute Resolution</h2>
      </div>
      <button id="btn-new-dispute" class="btn btn-primary">+ File Dispute</button>
    </div>

    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Subject &amp; Project</th>
            <th>Raised By</th>
            <th>Assigned Admin</th>
            <th>Status</th>
            <th>Resolution Notes</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          ${disputes.map((d) => `
            <tr>
              <td>
                <strong>${esc(d.subject)}</strong>
                <div style="font-size:11px; color:var(--ink-muted);">${esc(d.project_title)} &middot; ${esc(d.description)}</div>
              </td>
              <td>${esc(d.raised_by_role)}</td>
              <td>${esc(d.assigned_staff_name || 'Unassigned')}</td>
              <td>${statusPill(d.status)}</td>
              <td style="font-size:12px; color:var(--ink-muted); max-width:240px;">${esc(d.resolution_notes || 'Pending investigation')}</td>
              <td>
                ${['Open', 'Investigating'].includes(d.status) ? `
                  <button class="btn btn-dark btn-sm" data-resolve-dispute="${d.dispute_id}">Resolve</button>
                ` : '<span style="font-size:11px; color:var(--ink-muted);">Closed</span>'}
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    </div>
  `;

  container.querySelectorAll('[data-resolve-dispute]').forEach((b) => {
    b.addEventListener('click', () => {
      openModal('Resolve Dispute (Admin Action)', `
        <form id="form-res-dispute">
          <div class="form-group">
            <label>New Status</label>
            <select name="status"><option>Resolved</option><option>Investigating</option><option>Dismissed</option></select>
          </div>
          <div class="form-group">
            <label>Resolution Notes</label>
            <textarea name="resolution_notes" rows="3" required placeholder="Document resolution outcome..."></textarea>
          </div>
          <button class="btn btn-primary" type="submit" style="width:100%; justify-content:center;">Update Dispute</button>
        </form>
      `, (body, close) => {
        body.querySelector('#form-res-dispute').addEventListener('submit', async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          await api(`/disputes/${b.dataset.resolveDispute}`, {
            method: 'PATCH',
            body: JSON.stringify(Object.fromEntries(fd.entries()))
          });
          toast('Dispute updated.');
          close();
          actions.refresh();
        });
      });
    });
  });

  container.querySelector('#btn-new-dispute').addEventListener('click', () => {
    openModal('File Platform Complaint / Dispute', `
      <form id="form-new-dispute">
        <div class="form-group">
          <label>Assignment</label>
          <select name="assignment_id" required>
            ${assignments.map((a) => `<option value="${a.assignment_id}">#${a.assignment_id} — ${esc(a.project_title)}</option>`).join('')}
          </select>
        </div>
        <div class="form-group">
          <label>Raised By</label>
          <select name="raised_by_role"><option>Client</option><option>Freelancer</option></select>
        </div>
        <div class="form-group">
          <label>Subject</label>
          <input name="subject" required placeholder="Brief summary of issue" />
        </div>
        <div class="form-group">
          <label>Description</label>
          <textarea name="description" rows="3" required></textarea>
        </div>
        <button class="btn btn-primary" type="submit" style="width:100%; justify-content:center;">Submit Dispute</button>
      </form>
    `, (body, close) => {
      body.querySelector('#form-new-dispute').addEventListener('submit', async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        await api('/disputes', { method: 'POST', body: JSON.stringify(Object.fromEntries(fd.entries())) });
        toast('Dispute filed for Admin review.');
        close();
        actions.refresh();
      });
    });
  });
}
