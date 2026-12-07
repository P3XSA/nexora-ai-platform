import { api, esc, money, initials, statusPill, openModal, toast } from '../api.js';
import {
  nexoraStarSvg,
  heroSparksSvg,
  heroCardLeftSvg,
  heroCardCenterSvg,
  heroCardRightSvg,
  projectThumbSvg,
  serviceIconSvg
} from '../art.js';

export async function renderMarketplace(container, state, actions) {
  const [overview, allProjects, clients, categories, skills] = await Promise.all([
    api('/overview'),
    api('/projects'),
    api('/clients'),
    api('/categories'),
    api('/skills')
  ]);

  const { kpis, featuredTalent } = overview;

  // Pick 3 featured projects showing Open + In Progress mix like the reference layout
  const openList = allProjects.filter((p) => p.status === 'Open');
  const activeList = allProjects.filter((p) => p.status === 'In Progress');
  const featuredProjects = [
    openList[0] || allProjects[0],
    activeList[0] || allProjects[1],
    openList[1] || allProjects[2]
  ].filter(Boolean);

  // Map 4 quick strip categories cleanly to live DB categories
  const stripCategories = [
    { label: 'Machine Learning', catId: categories.find((c) => c.slug === 'custom-ai-models')?.category_id || 2 },
    { label: 'Generative AI', catId: categories.find((c) => c.slug === 'generative-ai')?.category_id || 3 },
    { label: 'Computer Vision', catId: categories.find((c) => c.slug === 'computer-vision')?.category_id || 7 },
    { label: 'Data Analytics', catId: categories.find((c) => c.slug === 'data-ai-solutions')?.category_id || 4 }
  ];

  container.innerHTML = `
    <header class="mkt-header">
      <div class="brand-mark" data-action="go-landing">
        <span class="brand-word-wrap">
          <span class="brand-word">Nexora</span>
          <span class="brand-star">${nexoraStarSvg(15)}</span>
        </span>
        <span class="brand-divider"></span>
        <span class="brand-tagline">AI Projects &amp; Services<br>Freelancing Platform</span>
      </div>

      <nav class="mkt-nav" id="mkt-nav">
        <a class="active" data-action="go-ws" data-tab="projects">Projects</a>
        <a data-action="go-ws" data-tab="services">Services</a>
        <a data-action="go-ws" data-tab="freelancers">Talent</a>
        <a data-action="go-ws" data-tab="dashboard">Workspace</a>
      </nav>

      <button id="btn-mkt-menu" class="mkt-menu-btn" aria-label="Open menu" aria-expanded="false" aria-controls="mkt-nav">&#9776;</button>

      <div class="persona-bar">
        <button id="btn-mkt-login" class="btn btn-outline btn-sm">Log in</button>
        <button id="btn-mkt-post" class="btn btn-primary btn-sm">Post a project &rarr;</button>
      </div>
    </header>

    <main class="mkt-container">
      <!-- Hero Section -->
      <section class="mkt-hero">
        <div>
          <h1>
            <span class="hero-line" data-intro="mask">Good ideas.</span>
            <span class="hero-line" data-intro="mask">Great AI</span>
            <span class="hero-line" data-intro="mask">
              talent.<span class="hero-star-inline">${nexoraStarSvg(42)}</span>
            </span>
          </h1>
          <p data-intro="rise">
            Turn your AI projects into reality with skilled freelancers and specialized services.
          </p>
          <div style="display:flex; gap:12px; flex-wrap:wrap;" data-intro="rise">
            <button class="btn btn-primary" data-action="go-ws" data-tab="projects">Find a Project &rarr;</button>
            <button class="btn btn-outline" data-action="go-ws" data-tab="services">Explore Services</button>
          </div>
        </div>

        <!-- 3 Tilted Sculptural Cards Collage -->
        <div class="hero-collage">
          <div class="hero-sparks" data-intro="fade" data-float>
            ${heroSparksSvg()}
          </div>
          <div class="collage-card collage-left" data-intro="media">${heroCardLeftSvg()}</div>
          <div class="collage-card collage-center" data-intro="media">${heroCardCenterSvg()}</div>
          <div class="collage-card collage-right" data-intro="media">${heroCardRightSvg()}</div>
        </div>
      </section>

      <!-- Horizontal Explore AI Services Pill Bar -->
      <section class="services-strip" data-intro="media">
        <div class="services-strip-title">Explore<br>AI Services</div>
        <div class="strip-items">
          ${stripCategories.map((item, idx) => `
            <div class="strip-item" data-strip-cat="${item.catId}">
              <span class="strip-icon">${serviceIconSvg(idx)}</span>
              <span>${esc(item.label)}</span>
            </div>
          `).join('')}
        </div>
        <button class="circle-arrow circle-arrow-dark" data-action="go-ws" data-tab="services" aria-label="View all services">&rarr;</button>
      </section>

      <!-- Featured Projects -->
      <section data-reveal>
        <div class="section-head">
          <h2 class="display-title" style="font-size:28px;">Featured Projects</h2>
          <a data-action="go-ws" data-tab="projects" style="color:var(--orange); font-weight:700; font-size:14px; cursor:pointer; text-decoration:none;">
            View All Projects &rarr;
          </a>
        </div>

        <div class="featured-projects-grid" data-reveal-group>
          ${featuredProjects.map((p, idx) => `
            <div class="proj-showcase-card" data-open-proj="${p.project_id}">
              <div class="proj-thumb">${projectThumbSvg(idx)}</div>
              <div class="proj-card-body">
                <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                  <div>
                    <div style="font-weight:700; font-size:15px; line-height:1.25;">${esc(p.title)}</div>
                    <div style="font-size:12px; color:var(--ink-muted); margin-top:4px; display:flex; align-items:center; gap:5px;">
                      <span>&#128193;</span> ${esc(p.category_name)}
                    </div>
                  </div>
                  <span class="circle-arrow">&rarr;</span>
                </div>

                <div style="display:flex; justify-content:space-between; align-items:center; margin-top:14px;">
                  <strong style="font-size:17px; letter-spacing:-0.02em;">${money(p.budget_min)}</strong>
                  ${statusPill(p.status)}
                </div>
              </div>
            </div>
          `).join('')}
        </div>
      </section>

      <!-- Featured AI Talent (Scroll Reveal) -->
      <section style="margin-top:20px;" data-reveal>
        <div class="section-head">
          <div>
            <span class="eyebrow">Verified Specialists</span>
            <h2 class="display-title" style="font-size:28px; margin-top:3px;">Top AI Freelancers</h2>
          </div>
          <button class="btn btn-outline btn-sm" data-action="go-ws" data-tab="freelancers">Browse All Talent &rarr;</button>
        </div>

        <div class="talent-grid" data-reveal-group>
          ${featuredTalent.map((f) => `
            <div class="talent-card" data-freelancer-id="${f.freelancer_id}">
              <div style="display:flex; align-items:center; gap:12px;">
                <div class="avatar-badge">${esc(initials(f.full_name))}</div>
                <div>
                  <div style="font-weight:700; font-size:14px;">
                    ${esc(f.full_name)} ${f.verified ? '<span style="color:var(--orange);">&#10003;</span>' : ''}
                  </div>
                  <div style="font-size:12px; color:var(--ink-muted);">${esc(f.headline)}</div>
                </div>
              </div>
              <div style="display:flex; flex-wrap:wrap; gap:6px;">
                ${(f.skills || []).slice(0, 2).map((s) => `<span class="tag-chip">${esc(s.skill_name)}</span>`).join('')}
              </div>
              <div style="display:flex; justify-content:space-between; align-items:center; margin-top:auto; padding-top:8px; border-top:1px solid var(--border-hairline);">
                <span style="font-size:12px; font-weight:700;">
                  <span style="color:var(--orange);">&#9733;</span> ${Number(f.avg_rating || 0).toFixed(1)} (${f.total_reviews || 0})
                </span>
                <span style="font-size:12px; color:var(--ink-muted); font-weight:600;">${money(f.hourly_rate)}/hr</span>
              </div>
            </div>
          `).join('')}
        </div>
      </section>

      <!-- Animated Metrics Banner (Ollyo data-count blur-to-sharp counters) -->
      <section class="metrics-banner" data-reveal>
        <div>
          <span class="eyebrow" style="color:rgba(255,255,255,0.65);">Live Platform Pulse</span>
          <h2 class="display-title" style="font-size:30px; color:#fff; margin:6px 0 10px;">
            Built for real AI delivery &amp; escrow trust.
          </h2>
          <p style="font-size:13px; color:rgba(255,255,255,0.72); margin:0 0 16px;">
            Powered by normalized 3NF relational tracking, automated fee triggers, and role-based workspaces for Clients, Freelancers, Admins, and Managers.
          </p>
          <button class="btn btn-primary btn-sm" data-action="go-ws" data-tab="reports">Inspect SQL &amp; Reports &rarr;</button>
        </div>

        <div class="metrics-4">
          <div class="metric-box">
            <span class="metric-num" data-count="${kpis.total_freelancers}" data-decimals="0">${kpis.total_freelancers}</span>
            <span style="font-size:11px; color:rgba(255,255,255,0.7);">AI Freelancers</span>
          </div>
          <div class="metric-box">
            <span class="metric-num" data-count="${kpis.total_projects}" data-decimals="0">${kpis.total_projects}</span>
            <span style="font-size:11px; color:rgba(255,255,255,0.7);">AI Projects</span>
          </div>
          <div class="metric-box">
            <span class="metric-num" data-count="${Number(kpis.avg_client_rating || 4.8).toFixed(1)}" data-decimals="1" data-suffix="/5">${Number(kpis.avg_client_rating || 4.8).toFixed(1)}/5</span>
            <span style="font-size:11px; color:rgba(255,255,255,0.7);">Avg. Rating</span>
          </div>
          <div class="metric-box">
            <span class="metric-num" data-count="${Math.round(Number(kpis.gross_volume || 0))}" data-decimals="0" data-prefix="$">${money(kpis.gross_volume)}</span>
            <span style="font-size:11px; color:rgba(255,255,255,0.7);">Paid Volume</span>
          </div>
        </div>
      </section>
    </main>
  `;

  container.querySelectorAll('[data-action="go-ws"]').forEach((el) => {
    el.addEventListener('click', () => {
      container.querySelector('#mkt-nav')?.classList.remove('open');
      actions.navigateWorkspace(el.dataset.tab || 'dashboard');
    });
  });

  // Mobile hamburger menu
  const menuBtn = container.querySelector('#btn-mkt-menu');
  const mktNav = container.querySelector('#mkt-nav');
  menuBtn?.addEventListener('click', () => {
    const isOpen = mktNav.classList.toggle('open');
    menuBtn.setAttribute('aria-expanded', String(isOpen));
    menuBtn.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');
    menuBtn.innerHTML = isOpen ? '&times;' : '&#9776;';
  });

  container.querySelectorAll('[data-strip-cat]').forEach((el) => {
    el.addEventListener('click', () => {
      state.filters.category_id = el.dataset.stripCat;
      actions.navigateWorkspace('services');
    });
  });

  container.querySelectorAll('[data-open-proj]').forEach((el) => {
    el.addEventListener('click', () => actions.navigateWorkspace('projects'));
  });

  container.querySelectorAll('.talent-card').forEach((el) => {
    el.addEventListener('click', () => showFreelancerModal(el.dataset.freelancerId));
  });

  // Quick Role / Login selector modal
  container.querySelector('#btn-mkt-login').addEventListener('click', () => {
    openModal('Choose Workspace Role', `
      <p style="color:var(--ink-muted); margin-top:0;">Select a Nexora user role to enter the interactive workspace immediately:</p>
      <div style="display:grid; gap:10px;">
        <button class="btn btn-outline" data-pick-role="Freelancer:1" style="justify-content:space-between;">
          <span><strong>Freelancer</strong> — Elara Voss (Generative AI Specialist)</span><span>&rarr;</span>
        </button>
        <button class="btn btn-outline" data-pick-role="Client:1" style="justify-content:space-between;">
          <span><strong>Client / Organization</strong> — Lumen Studio</span><span>&rarr;</span>
        </button>
        <button class="btn btn-outline" data-pick-role="Admin:3" style="justify-content:space-between;">
          <span><strong>Administrative Staff</strong> — Priya Nair (Trust &amp; Disputes)</span><span>&rarr;</span>
        </button>
        <button class="btn btn-outline" data-pick-role="Manager:8" style="justify-content:space-between;">
          <span><strong>Manager / Decision Maker</strong> — Kenji Takahashi (Analytics)</span><span>&rarr;</span>
        </button>
      </div>
    `, (body, close) => {
      body.querySelectorAll('[data-pick-role]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const [role, id] = btn.dataset.pickRole.split(':');
          state.persona.role = role;
          if (role === 'Freelancer') state.persona.freelancerId = Number(id);
          if (role === 'Client') state.persona.clientId = Number(id);
          close();
          actions.navigateWorkspace('dashboard');
        });
      });
    });
  });

  // Post a Project modal directly from Landing Header
  container.querySelector('#btn-mkt-post').addEventListener('click', () => {
    openModal('Post New AI Project', `
      <form id="form-landing-project">
        <div class="grid-2">
          <div class="form-group">
            <label>Client Organization</label>
            <select name="client_id" required>
              ${clients.map((c) => `<option value="${c.client_id}">${esc(c.organization_name)}</option>`).join('')}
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
          <input name="title" placeholder="e.g., Autonomous RAG Knowledge Assistant" required />
        </div>
        <div class="form-group">
          <label>Description</label>
          <textarea name="description" rows="3" required placeholder="Describe goals, datasets, and target deliverables..."></textarea>
        </div>
        <div class="grid-3">
          <div class="form-group"><label>Min Budget ($)</label><input name="budget_min" type="number" min="100" value="2200" required /></div>
          <div class="form-group"><label>Max Budget ($)</label><input name="budget_max" type="number" min="100" value="4000" required /></div>
          <div class="form-group"><label>Deadline</label><input name="deadline_date" type="date" value="2027-03-20" required /></div>
        </div>
        <div class="form-group">
          <label>Primary Required Skill</label>
          <select name="req_skill_id">
            ${skills.map((s) => `<option value="${s.skill_id}">${esc(s.skill_name)}</option>`).join('')}
          </select>
        </div>
        <button type="submit" class="btn btn-primary" style="width:100%; justify-content:center;">Publish AI Project &rarr;</button>
      </form>
    `, (body, close) => {
      body.querySelector('#form-landing-project').addEventListener('submit', async (e) => {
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
                skill_id: Number(fd.get('req_skill_id')),
                requirement_title: 'Core AI Deliverable',
                requirement_detail: fd.get('description'),
                priority: 'Must Have'
              }]
            })
          });
          toast('AI Project posted!');
          close();
          actions.navigateWorkspace('projects');
        } catch (err) {
          toast(err.message, true);
        }
      });
    });
  });
}

export async function showFreelancerModal(freelancerId) {
  try {
    const f = await api(`/freelancers/${freelancerId}`);
    openModal(`${f.full_name} — ${f.headline}`, `
      <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; flex-wrap:wrap; gap:8px;">
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          ${statusPill(f.availability_status)}
          <span class="pill">${esc(f.country)}</span>
          <span class="pill pill-orange">&#9733; ${Number(f.avg_rating).toFixed(2)} (${f.total_reviews} reviews)</span>
        </div>
        <strong style="font-size:16px;">${money(f.hourly_rate)}/hr</strong>
      </div>
      <p style="color:var(--ink-muted); margin-top:0;">${esc(f.bio)}</p>

      <h4 style="margin:14px 0 8px;">Verified AI Skills</h4>
      <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:14px;">
        ${f.skills.map((s) => `<span class="tag-chip">${esc(s.skill_name)} &middot; ${esc(s.proficiency_level)} (${s.years_experience}y)</span>`).join('')}
      </div>

      <h4 style="margin:14px 0 8px;">AI Services (${f.services.length})</h4>
      ${f.services.length ? f.services.map((sv) => `
        <div class="mini-list-item">
          <div>
            <strong>${esc(sv.service_title)}</strong>
            <div style="font-size:12px; color:var(--ink-muted);">${esc(sv.category_name)} &middot; ${sv.delivery_days} days</div>
          </div>
          <strong>${money(sv.base_price)}</strong>
        </div>
      `).join('') : '<div style="color:var(--ink-muted); font-size:12px;">No active packaged services.</div>'}

      <h4 style="margin:14px 0 8px;">Recent Client Reviews</h4>
      ${f.reviews.length ? f.reviews.map((r) => `
        <div class="mini-list-item" style="display:block;">
          <div style="display:flex; justify-content:space-between;">
            <strong>${esc(r.client_name)}</strong>
            <span style="color:var(--orange); font-weight:700;">&#9733; ${r.rating}.0</span>
          </div>
          <div style="font-size:12px; color:var(--ink-muted); margin-top:3px;">"${esc(r.comment)}"</div>
        </div>
      `).join('') : '<div style="color:var(--ink-muted); font-size:12px;">No client reviews recorded yet.</div>'}
    `);
  } catch (err) {
    toast(err.message, true);
  }
}
