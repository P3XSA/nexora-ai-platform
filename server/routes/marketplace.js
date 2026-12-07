const express = require('express');
const db = require('../db');

const router = express.Router();

// Health & active database engine status
router.get('/health', async (req, res, next) => {
  try {
    const [counts] = await db.query(`
      SELECT
        (SELECT COUNT(*) FROM freelancers) AS freelancers,
        (SELECT COUNT(*) FROM clients) AS clients,
        (SELECT COUNT(*) FROM projects) AS projects,
        (SELECT COUNT(*) FROM ai_services) AS services,
        (SELECT COUNT(*) FROM proposals) AS proposals,
        (SELECT COUNT(*) FROM project_assignments) AS assignments,
        (SELECT COUNT(*) FROM payments) AS payments,
        (SELECT COUNT(*) FROM reviews) AS reviews,
        (SELECT COUNT(*) FROM disputes) AS disputes
    `);
    res.json({
      status: 'ok',
      engine: db.engine,
      note: db.initNote,
      counts
    });
  } catch (err) {
    next(err);
  }
});

// Reset local SQLite mirror to clean seeded state (for live demos)
router.post('/system/reset-demo', (req, res, next) => {
  try {
    if (db.engine !== 'sqlite') {
      return res.status(400).json({ error: 'Demo reset is only available in local SQLite mode. Use npm run db:init-mysql for MySQL.' });
    }
    db.initSqlite(true);
    res.json({ message: 'Local demo database reset to initial seeded state.' });
  } catch (err) {
    next(err);
  }
});

// Marketplace & Overview aggregate KPIs
router.get('/overview', async (req, res, next) => {
  try {
    const [kpis] = await db.query(`
      SELECT
        (SELECT COUNT(*) FROM freelancers WHERE account_status = 'Active') AS total_freelancers,
        (SELECT COUNT(*) FROM clients WHERE account_status = 'Active') AS total_clients,
        (SELECT COUNT(*) FROM projects) AS total_projects,
        (SELECT COUNT(*) FROM projects WHERE status = 'Open') AS open_projects,
        (SELECT COUNT(*) FROM project_assignments WHERE assignment_status IN ('Active', 'Under Review')) AS active_assignments,
        (SELECT COUNT(*) FROM proposals WHERE status IN ('Pending', 'Shortlisted')) AS active_proposals,
        (SELECT COUNT(*) FROM ai_services WHERE is_active = 1) AS total_services,
        (SELECT ROUND(COALESCE(AVG(rating), 0), 2) FROM reviews WHERE reviewer_role = 'Client') AS avg_client_rating,
        (SELECT COALESCE(SUM(amount), 0) FROM payments WHERE payment_status = 'Paid') AS gross_volume,
        (SELECT COALESCE(SUM(platform_fee), 0) FROM payments WHERE payment_status = 'Paid') AS total_platform_fees,
        (SELECT COUNT(*) FROM disputes WHERE status IN ('Open', 'Investigating')) AS open_disputes
    `);

    const categories = await db.query('SELECT * FROM vw_ai_category_analytics ORDER BY total_projects DESC, category_id ASC');
    const featuredTalent = await db.query(`
      SELECT f.*, v.total_assignments, v.completed_assignments, v.total_net_earnings
      FROM freelancers f
      LEFT JOIN vw_freelancer_project_summary v ON v.freelancer_id = f.freelancer_id
      WHERE f.account_status = 'Active'
      ORDER BY f.verified DESC, f.avg_rating DESC, f.total_reviews DESC, f.freelancer_id ASC
      LIMIT 4
    `);

    const skillRows = await db.query(`
      SELECT fs.freelancer_id, s.skill_id, s.skill_name, fs.proficiency_level, fs.years_experience
      FROM freelancer_skills fs
      JOIN ai_skills s ON s.skill_id = fs.skill_id
    `);
    const skillsByFreelancer = {};
    for (const row of skillRows) {
      if (!skillsByFreelancer[row.freelancer_id]) skillsByFreelancer[row.freelancer_id] = [];
      skillsByFreelancer[row.freelancer_id].push(row);
    }
    for (const f of featuredTalent) {
      f.skills = skillsByFreelancer[f.freelancer_id] || [];
    }

    const recentReviews = await db.query(`
      SELECT r.*, pa.project_id, p.title AS project_title,
             c.organization_name AS client_name, f.full_name AS freelancer_name
      FROM reviews r
      JOIN project_assignments pa ON pa.assignment_id = r.assignment_id
      JOIN projects p ON p.project_id = pa.project_id
      JOIN clients c ON c.client_id = p.client_id
      JOIN freelancers f ON f.freelancer_id = pa.freelancer_id
      ORDER BY r.review_id DESC
      LIMIT 4
    `);

    res.json({ kpis, categories, featuredTalent, recentReviews, engine: db.engine });
  } catch (err) {
    next(err);
  }
});

// Categories & Skills (Admin + Discovery)
router.get('/categories', async (req, res, next) => {
  try {
    const rows = await db.query('SELECT * FROM vw_ai_category_analytics ORDER BY category_id ASC');
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/categories', async (req, res, next) => {
  try {
    const { category_name, description } = req.body;
    if (!category_name || !description) {
      return res.status(400).json({ error: 'category_name and description are required.' });
    }
    const slug = category_name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    const result = await db.execute(
      'INSERT INTO ai_categories (category_name, slug, description, is_active) VALUES (?, ?, ?, 1)',
      [category_name.trim(), slug, description.trim()]
    );
    const [created] = await db.query('SELECT * FROM ai_categories WHERE category_id = ?', [result.insertId]);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.get('/skills', async (req, res, next) => {
  try {
    const rows = await db.query(`
      SELECT s.*, c.category_name
      FROM ai_skills s
      JOIN ai_categories c ON c.category_id = s.category_id
      ORDER BY c.category_name ASC, s.skill_name ASC
    `);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/skills', async (req, res, next) => {
  try {
    const { category_id, skill_name, description } = req.body;
    if (!category_id || !skill_name || !description) {
      return res.status(400).json({ error: 'category_id, skill_name, and description are required.' });
    }
    const result = await db.execute(
      'INSERT INTO ai_skills (category_id, skill_name, description) VALUES (?, ?, ?)',
      [Number(category_id), skill_name.trim(), description.trim()]
    );
    const [created] = await db.query(
      'SELECT s.*, c.category_name FROM ai_skills s JOIN ai_categories c ON c.category_id = s.category_id WHERE s.skill_id = ?',
      [result.insertId]
    );
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

// Freelancers CRUD & Skills management
router.get('/freelancers', async (req, res, next) => {
  try {
    const { q, skill_id, availability } = req.query;
    let sql = `
      SELECT f.*, v.active_services_count, v.total_assignments, v.active_assignments,
             v.completed_assignments, v.total_net_earnings
      FROM freelancers f
      LEFT JOIN vw_freelancer_project_summary v ON v.freelancer_id = f.freelancer_id
      WHERE 1=1
    `;
    const params = [];
    if (q) {
      sql += ' AND (LOWER(f.full_name) LIKE ? OR LOWER(f.headline) LIKE ? OR LOWER(f.bio) LIKE ?)';
      const term = `%${q.toLowerCase()}%`;
      params.push(term, term, term);
    }
    if (availability) {
      sql += ' AND f.availability_status = ?';
      params.push(availability);
    }
    if (skill_id) {
      sql += ' AND EXISTS (SELECT 1 FROM freelancer_skills fs WHERE fs.freelancer_id = f.freelancer_id AND fs.skill_id = ?)';
      params.push(Number(skill_id));
    }
    sql += ' ORDER BY f.avg_rating DESC, f.total_reviews DESC, f.freelancer_id ASC';

    const freelancers = await db.query(sql, params);
    const allSkills = await db.query(`
      SELECT fs.freelancer_id, s.skill_id, s.skill_name, fs.proficiency_level, fs.years_experience
      FROM freelancer_skills fs
      JOIN ai_skills s ON s.skill_id = fs.skill_id
      ORDER BY fs.years_experience DESC
    `);

    const map = {};
    for (const s of allSkills) {
      if (!map[s.freelancer_id]) map[s.freelancer_id] = [];
      map[s.freelancer_id].push(s);
    }
    for (const f of freelancers) {
      f.skills = map[f.freelancer_id] || [];
    }
    res.json(freelancers);
  } catch (err) {
    next(err);
  }
});

router.get('/freelancers/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const [freelancer] = await db.query(`
      SELECT f.*, v.active_services_count, v.total_assignments, v.active_assignments,
             v.completed_assignments, v.total_net_earnings
      FROM freelancers f
      LEFT JOIN vw_freelancer_project_summary v ON v.freelancer_id = f.freelancer_id
      WHERE f.freelancer_id = ?
    `, [id]);

    if (!freelancer) return res.status(404).json({ error: 'Freelancer not found.' });

    const skills = await db.query(`
      SELECT s.skill_id, s.skill_name, c.category_name, fs.proficiency_level, fs.years_experience
      FROM freelancer_skills fs
      JOIN ai_skills s ON s.skill_id = fs.skill_id
      JOIN ai_categories c ON c.category_id = s.category_id
      WHERE fs.freelancer_id = ?
    `, [id]);

    const services = await db.query(`
      SELECT sv.*, c.category_name
      FROM ai_services sv
      JOIN ai_categories c ON c.category_id = sv.category_id
      WHERE sv.freelancer_id = ?
    `, [id]);

    const reviews = await db.query(`
      SELECT r.*, p.title AS project_title, c.organization_name AS client_name
      FROM reviews r
      JOIN project_assignments pa ON pa.assignment_id = r.assignment_id
      JOIN projects p ON p.project_id = pa.project_id
      JOIN clients c ON c.client_id = p.client_id
      WHERE pa.freelancer_id = ? AND r.reviewer_role = 'Client'
      ORDER BY r.review_id DESC
    `, [id]);

    res.json({ ...freelancer, skills, services, reviews });
  } catch (err) {
    next(err);
  }
});

router.post('/freelancers', async (req, res, next) => {
  try {
    const { full_name, email, headline, bio, country, hourly_rate, skill_ids } = req.body;
    if (!full_name || !email || !headline || !bio || !country || !hourly_rate) {
      return res.status(400).json({ error: 'All freelancer profile fields are required.' });
    }
    const result = await db.execute(
      `INSERT INTO freelancers (full_name, email, headline, bio, country, hourly_rate, availability_status, verified, account_status)
       VALUES (?, ?, ?, ?, ?, ?, 'Available', 1, 'Active')`,
      [full_name.trim(), email.trim(), headline.trim(), bio.trim(), country.trim(), Number(hourly_rate)]
    );
    const freelancerId = result.insertId;
    if (Array.isArray(skill_ids)) {
      for (const item of skill_ids) {
        const sid = typeof item === 'object' ? item.skill_id : item;
        const prof = (typeof item === 'object' && item.proficiency_level) || 'Advanced';
        const yrs = (typeof item === 'object' && item.years_experience) || 2;
        await db.execute(
          'INSERT INTO freelancer_skills (freelancer_id, skill_id, proficiency_level, years_experience) VALUES (?, ?, ?, ?)',
          [freelancerId, Number(sid), prof, Number(yrs)]
        );
      }
    }
    const [created] = await db.query('SELECT * FROM freelancers WHERE freelancer_id = ?', [freelancerId]);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.patch('/freelancers/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { headline, bio, hourly_rate, availability_status, account_status, verified } = req.body;
    const fields = [];
    const params = [];
    if (headline !== undefined) { fields.push('headline = ?'); params.push(headline); }
    if (bio !== undefined) { fields.push('bio = ?'); params.push(bio); }
    if (hourly_rate !== undefined) { fields.push('hourly_rate = ?'); params.push(Number(hourly_rate)); }
    if (availability_status !== undefined) { fields.push('availability_status = ?'); params.push(availability_status); }
    if (account_status !== undefined) { fields.push('account_status = ?'); params.push(account_status); }
    if (verified !== undefined) { fields.push('verified = ?'); params.push(verified ? 1 : 0); }

    if (!fields.length) return res.status(400).json({ error: 'No updatable fields provided.' });
    params.push(id);
    await db.execute(`UPDATE freelancers SET ${fields.join(', ')} WHERE freelancer_id = ?`, params);
    const [updated] = await db.query('SELECT * FROM freelancers WHERE freelancer_id = ?', [id]);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.post('/freelancers/:id/skills', async (req, res, next) => {
  try {
    const freelancerId = Number(req.params.id);
    const { skill_id, proficiency_level = 'Advanced', years_experience = 2 } = req.body;
    if (!skill_id) return res.status(400).json({ error: 'skill_id is required.' });
    await db.execute(
      `INSERT INTO freelancer_skills (freelancer_id, skill_id, proficiency_level, years_experience)
       VALUES (?, ?, ?, ?)`,
      [freelancerId, Number(skill_id), proficiency_level, Number(years_experience)]
    );
    res.status(201).json({ message: 'Skill added to freelancer profile.' });
  } catch (err) {
    next(err);
  }
});

router.delete('/freelancers/:id/skills/:skillId', async (req, res, next) => {
  try {
    await db.execute(
      'DELETE FROM freelancer_skills WHERE freelancer_id = ? AND skill_id = ?',
      [Number(req.params.id), Number(req.params.skillId)]
    );
    res.json({ message: 'Skill removed.' });
  } catch (err) {
    next(err);
  }
});

// Clients CRUD
router.get('/clients', async (req, res, next) => {
  try {
    const rows = await db.query(`
      SELECT c.*, v.total_projects_posted, v.open_projects, v.active_projects,
             v.completed_projects, v.total_paid_spend
      FROM clients c
      LEFT JOIN vw_client_project_summary v ON v.client_id = c.client_id
      ORDER BY c.client_id ASC
    `);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/clients', async (req, res, next) => {
  try {
    const { organization_name, contact_name, email, industry, country, client_type = 'Startup' } = req.body;
    if (!organization_name || !contact_name || !email || !industry || !country) {
      return res.status(400).json({ error: 'All client organization fields are required.' });
    }
    const result = await db.execute(
      `INSERT INTO clients (organization_name, contact_name, email, industry, country, client_type, account_status)
       VALUES (?, ?, ?, ?, ?, ?, 'Active')`,
      [organization_name.trim(), contact_name.trim(), email.trim(), industry.trim(), country.trim(), client_type]
    );
    const [created] = await db.query('SELECT * FROM clients WHERE client_id = ?', [result.insertId]);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.patch('/clients/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { organization_name, contact_name, industry, client_type, account_status } = req.body;
    const fields = [];
    const params = [];
    if (organization_name !== undefined) { fields.push('organization_name = ?'); params.push(organization_name); }
    if (contact_name !== undefined) { fields.push('contact_name = ?'); params.push(contact_name); }
    if (industry !== undefined) { fields.push('industry = ?'); params.push(industry); }
    if (client_type !== undefined) { fields.push('client_type = ?'); params.push(client_type); }
    if (account_status !== undefined) { fields.push('account_status = ?'); params.push(account_status); }
    if (!fields.length) return res.status(400).json({ error: 'No updatable fields provided.' });
    params.push(id);
    await db.execute(`UPDATE clients SET ${fields.join(', ')} WHERE client_id = ?`, params);
    const [updated] = await db.query('SELECT * FROM clients WHERE client_id = ?', [id]);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// AI Services CRUD
router.get('/services', async (req, res, next) => {
  try {
    const { category_id, freelancer_id, q } = req.query;
    let sql = `
      SELECT s.*, c.category_name, f.full_name AS freelancer_name,
             f.headline AS freelancer_headline, f.avg_rating AS freelancer_rating, f.verified
      FROM ai_services s
      JOIN ai_categories c ON c.category_id = s.category_id
      JOIN freelancers f ON f.freelancer_id = s.freelancer_id
      WHERE 1=1
    `;
    const params = [];
    if (category_id) { sql += ' AND s.category_id = ?'; params.push(Number(category_id)); }
    if (freelancer_id) { sql += ' AND s.freelancer_id = ?'; params.push(Number(freelancer_id)); }
    if (q) {
      sql += ' AND (LOWER(s.service_title) LIKE ? OR LOWER(s.description) LIKE ?)';
      const term = `%${q.toLowerCase()}%`;
      params.push(term, term);
    }
    sql += ' ORDER BY s.service_id DESC';
    const rows = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/services', async (req, res, next) => {
  try {
    const { freelancer_id, category_id, service_title, description, base_price, delivery_days } = req.body;
    if (!freelancer_id || !category_id || !service_title || !description || !base_price || !delivery_days) {
      return res.status(400).json({ error: 'All service fields are required.' });
    }
    const result = await db.execute(
      `INSERT INTO ai_services (freelancer_id, category_id, service_title, description, base_price, delivery_days, is_active)
       VALUES (?, ?, ?, ?, ?, ?, 1)`,
      [Number(freelancer_id), Number(category_id), service_title.trim(), description.trim(), Number(base_price), Number(delivery_days)]
    );
    const [created] = await db.query(
      `SELECT s.*, c.category_name, f.full_name AS freelancer_name
       FROM ai_services s
       JOIN ai_categories c ON c.category_id = s.category_id
       JOIN freelancers f ON f.freelancer_id = s.freelancer_id
       WHERE s.service_id = ?`,
      [result.insertId]
    );
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.patch('/services/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { is_active, base_price, delivery_days } = req.body;
    const fields = [];
    const params = [];
    if (is_active !== undefined) { fields.push('is_active = ?'); params.push(is_active ? 1 : 0); }
    if (base_price !== undefined) { fields.push('base_price = ?'); params.push(Number(base_price)); }
    if (delivery_days !== undefined) { fields.push('delivery_days = ?'); params.push(Number(delivery_days)); }
    if (!fields.length) return res.status(400).json({ error: 'No updatable fields provided.' });
    params.push(id);
    await db.execute(`UPDATE ai_services SET ${fields.join(', ')} WHERE service_id = ?`, params);
    const [updated] = await db.query('SELECT * FROM ai_services WHERE service_id = ?', [id]);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// Staff users list (Admin & Manager personas)
router.get('/staff', async (req, res, next) => {
  try {
    const rows = await db.query('SELECT * FROM staff_users ORDER BY staff_id ASC');
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
