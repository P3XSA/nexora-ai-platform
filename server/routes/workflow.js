const express = require('express');
const db = require('../db');

const router = express.Router();

// ----------------------------------------------------------------------------
// PROJECTS & REQUIREMENTS
// ----------------------------------------------------------------------------
router.get('/projects', async (req, res, next) => {
  try {
    const { status, category_id, client_id, q } = req.query;
    let sql = `
      SELECT p.*, c.organization_name AS client_name, c.client_type,
             cat.category_name,
             (SELECT COUNT(*) FROM proposals pr WHERE pr.project_id = p.project_id) AS proposal_count
      FROM projects p
      JOIN clients c ON c.client_id = p.client_id
      JOIN ai_categories cat ON cat.category_id = p.category_id
      WHERE 1=1
    `;
    const params = [];
    if (status) { sql += ' AND p.status = ?'; params.push(status); }
    if (category_id) { sql += ' AND p.category_id = ?'; params.push(Number(category_id)); }
    if (client_id) { sql += ' AND p.client_id = ?'; params.push(Number(client_id)); }
    if (q) {
      sql += ' AND (LOWER(p.title) LIKE ? OR LOWER(p.description) LIKE ? OR LOWER(c.organization_name) LIKE ?)';
      const term = `%${q.toLowerCase()}%`;
      params.push(term, term, term);
    }
    sql += ' ORDER BY p.project_id DESC';

    const projects = await db.query(sql, params);
    const reqs = await db.query(`
      SELECT pr.*, s.skill_name
      FROM project_requirements pr
      LEFT JOIN ai_skills s ON s.skill_id = pr.skill_id
      ORDER BY pr.requirement_id ASC
    `);

    const reqMap = {};
    for (const r of reqs) {
      if (!reqMap[r.project_id]) reqMap[r.project_id] = [];
      reqMap[r.project_id].push(r);
    }
    for (const p of projects) {
      p.requirements = reqMap[p.project_id] || [];
    }
    res.json(projects);
  } catch (err) {
    next(err);
  }
});

router.post('/projects', async (req, res, next) => {
  try {
    const {
      client_id, category_id, title, description,
      budget_min, budget_max, deadline_date, estimated_weeks = 4,
      requirements = []
    } = req.body;

    if (!client_id || !category_id || !title || !description || !budget_min || !budget_max || !deadline_date) {
      return res.status(400).json({ error: 'All project fields are required.' });
    }
    if (Number(budget_max) < Number(budget_min)) {
      return res.status(400).json({ error: 'budget_max must be >= budget_min.' });
    }

    let projectId;
    if (db.engine === 'mysql') {
      const { outRow } = await db.callProcedure(
        'CALL sp_create_project(?, ?, ?, ?, ?, ?, ?, ?, @new_project_id)',
        [
          Number(client_id), Number(category_id), title.trim(), description.trim(),
          Number(budget_min), Number(budget_max), deadline_date, Number(estimated_weeks)
        ],
        'SELECT @new_project_id AS project_id'
      );
      projectId = outRow.project_id;
    } else {
      const result = await db.execute(
        `INSERT INTO projects (client_id, category_id, title, description, budget_min, budget_max, deadline_date, estimated_weeks, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Open')`,
        [
          Number(client_id), Number(category_id), title.trim(), description.trim(),
          Number(budget_min), Number(budget_max), deadline_date, Number(estimated_weeks)
        ]
      );
      projectId = result.insertId;
    }

    if (Array.isArray(requirements)) {
      for (const r of requirements) {
        if (!r.requirement_title) continue;
        await db.execute(
          `INSERT INTO project_requirements (project_id, skill_id, requirement_title, requirement_detail, priority)
           VALUES (?, ?, ?, ?, ?)`,
          [
            projectId,
            r.skill_id ? Number(r.skill_id) : null,
            r.requirement_title.trim(),
            (r.requirement_detail || r.requirement_title).trim(),
            r.priority === 'Nice to Have' ? 'Nice to Have' : 'Must Have'
          ]
        );
      }
    }

    const [created] = await db.query(
      `SELECT p.*, c.organization_name AS client_name, cat.category_name
       FROM projects p
       JOIN clients c ON c.client_id = p.client_id
       JOIN ai_categories cat ON cat.category_id = p.category_id
       WHERE p.project_id = ?`,
      [projectId]
    );
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.patch('/projects/:id/status', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { status } = req.body;
    const allowed = ['Open', 'In Progress', 'Under Review', 'Completed', 'Cancelled'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: 'Invalid project status.' });
    }
    await db.execute('UPDATE projects SET status = ? WHERE project_id = ?', [status, id]);
    const [updated] = await db.query('SELECT * FROM projects WHERE project_id = ?', [id]);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.post('/projects/:id/requirements', async (req, res, next) => {
  try {
    const projectId = Number(req.params.id);
    const { skill_id = null, requirement_title, requirement_detail, priority = 'Must Have' } = req.body;
    if (!requirement_title || !requirement_detail) {
      return res.status(400).json({ error: 'requirement_title and requirement_detail are required.' });
    }
    const result = await db.execute(
      `INSERT INTO project_requirements (project_id, skill_id, requirement_title, requirement_detail, priority)
       VALUES (?, ?, ?, ?, ?)`,
      [projectId, skill_id ? Number(skill_id) : null, requirement_title.trim(), requirement_detail.trim(), priority]
    );
    const [created] = await db.query('SELECT * FROM project_requirements WHERE requirement_id = ?', [result.insertId]);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

// ----------------------------------------------------------------------------
// PROPOSALS & ASSIGNMENT (Triggers & Stored Procedure sp_assign_freelancer)
// ----------------------------------------------------------------------------
router.get('/proposals', async (req, res, next) => {
  try {
    const { project_id, freelancer_id, client_id, status } = req.query;
    let sql = `
      SELECT pr.*, p.title AS project_title, p.status AS project_status, p.budget_min, p.budget_max,
             c.client_id, c.organization_name AS client_name,
             f.full_name AS freelancer_name, f.headline AS freelancer_headline, f.avg_rating AS freelancer_rating
      FROM proposals pr
      JOIN projects p ON p.project_id = pr.project_id
      JOIN clients c ON c.client_id = p.client_id
      JOIN freelancers f ON f.freelancer_id = pr.freelancer_id
      WHERE 1=1
    `;
    const params = [];
    if (project_id) { sql += ' AND pr.project_id = ?'; params.push(Number(project_id)); }
    if (freelancer_id) { sql += ' AND pr.freelancer_id = ?'; params.push(Number(freelancer_id)); }
    if (client_id) { sql += ' AND p.client_id = ?'; params.push(Number(client_id)); }
    if (status) { sql += ' AND pr.status = ?'; params.push(status); }
    sql += ' ORDER BY pr.proposal_id DESC';

    const rows = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/proposals', async (req, res, next) => {
  try {
    const { project_id, freelancer_id, bid_amount, estimated_days, cover_letter } = req.body;
    if (!project_id || !freelancer_id || !bid_amount || !estimated_days || !cover_letter) {
      return res.status(400).json({ error: 'All proposal fields are required.' });
    }
    const [project] = await db.query('SELECT status FROM projects WHERE project_id = ?', [Number(project_id)]);
    if (!project) return res.status(404).json({ error: 'Project not found.' });
    if (project.status !== 'Open') {
      return res.status(400).json({ error: 'Proposals can only be submitted to Open projects.' });
    }

    const result = await db.execute(
      `INSERT INTO proposals (project_id, freelancer_id, bid_amount, estimated_days, cover_letter, status)
       VALUES (?, ?, ?, ?, ?, 'Pending')`,
      [Number(project_id), Number(freelancer_id), Number(bid_amount), Number(estimated_days), cover_letter.trim()]
    );
    const [created] = await db.query('SELECT * FROM proposals WHERE proposal_id = ?', [result.insertId]);
    res.status(201).json(created);
  } catch (err) {
    if (String(err.message).includes('UNIQUE') || err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'You have already submitted a proposal for this project.' });
    }
    next(err);
  }
});

router.patch('/proposals/:id/status', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { status } = req.body;
    const allowed = ['Pending', 'Shortlisted', 'Rejected', 'Withdrawn'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ error: 'Use /accept to accept a proposal, or provide Shortlisted/Rejected/Withdrawn.' });
    }
    await db.execute('UPDATE proposals SET status = ? WHERE proposal_id = ?', [status, id]);
    const [updated] = await db.query('SELECT * FROM proposals WHERE proposal_id = ?', [id]);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

router.post('/proposals/:id/accept', async (req, res, next) => {
  try {
    const proposalId = Number(req.params.id);
    const [prop] = await db.query(
      `SELECT pr.*, p.deadline_date, p.status AS project_status
       FROM proposals pr
       JOIN projects p ON p.project_id = pr.project_id
       WHERE pr.proposal_id = ?`,
      [proposalId]
    );
    if (!prop) return res.status(404).json({ error: 'Proposal not found.' });

    const dueDate = req.body.due_date || prop.deadline_date;
    let assignmentId;

    if (db.engine === 'mysql') {
      const { outRow } = await db.callProcedure(
        'CALL sp_assign_freelancer(?, ?, @new_assignment_id)',
        [proposalId, dueDate],
        'SELECT @new_assignment_id AS assignment_id'
      );
      assignmentId = outRow.assignment_id;
    } else {
      assignmentId = db.runSqliteTransaction((sqlite) => {
        if (prop.project_status !== 'Open') {
          throw new Error('Project is no longer open for assignment.');
        }
        if (!['Pending', 'Shortlisted'].includes(prop.status)) {
          throw new Error('Only Pending or Shortlisted proposals can be accepted.');
        }
        sqlite.prepare("UPDATE proposals SET status = 'Accepted' WHERE proposal_id = ?").run(proposalId);
        sqlite.prepare(
          "UPDATE proposals SET status = 'Rejected' WHERE project_id = ? AND proposal_id <> ? AND status IN ('Pending', 'Shortlisted')"
        ).run(prop.project_id, proposalId);
        const info = sqlite.prepare(
          `INSERT INTO project_assignments (project_id, freelancer_id, proposal_id, agreed_amount, progress_percent, assignment_status, start_date, due_date)
           VALUES (?, ?, ?, ?, 0, 'Active', date('now'), ?)`
        ).run(prop.project_id, prop.freelancer_id, proposalId, prop.bid_amount, dueDate);
        return Number(info.lastInsertRowid);
      });
    }

    const [assignment] = await db.query(
      `SELECT pa.*, p.title AS project_title, p.status AS project_status, f.full_name AS freelancer_name
       FROM project_assignments pa
       JOIN projects p ON p.project_id = pa.project_id
       JOIN freelancers f ON f.freelancer_id = pa.freelancer_id
       WHERE pa.assignment_id = ?`,
      [assignmentId]
    );
    res.status(201).json({
      message: 'Proposal accepted, assignment created, and project transitioned to In Progress via database trigger.',
      assignment
    });
  } catch (err) {
    next(err);
  }
});

// ----------------------------------------------------------------------------
// PROJECT ASSIGNMENTS
// ----------------------------------------------------------------------------
router.get('/assignments', async (req, res, next) => {
  try {
    const { freelancer_id, client_id, status } = req.query;
    let sql = `
      SELECT pa.*, p.title AS project_title, p.status AS project_status,
             c.client_id, c.organization_name AS client_name,
             f.full_name AS freelancer_name, f.headline AS freelancer_headline,
             v.total_paid, v.outstanding_balance, v.settlement_status
      FROM project_assignments pa
      JOIN projects p ON p.project_id = pa.project_id
      JOIN clients c ON c.client_id = p.client_id
      JOIN freelancers f ON f.freelancer_id = pa.freelancer_id
      LEFT JOIN vw_project_payment_summary v ON v.assignment_id = pa.assignment_id
      WHERE 1=1
    `;
    const params = [];
    if (freelancer_id) { sql += ' AND pa.freelancer_id = ?'; params.push(Number(freelancer_id)); }
    if (client_id) { sql += ' AND p.client_id = ?'; params.push(Number(client_id)); }
    if (status) { sql += ' AND pa.assignment_status = ?'; params.push(status); }
    sql += ' ORDER BY pa.assignment_id DESC';
    const rows = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.patch('/assignments/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { progress_percent, assignment_status } = req.body;
    const fields = [];
    const params = [];

    if (progress_percent !== undefined) {
      const pct = Math.max(0, Math.min(100, Number(progress_percent)));
      fields.push('progress_percent = ?');
      params.push(pct);
    }
    if (assignment_status !== undefined) {
      fields.push('assignment_status = ?');
      params.push(assignment_status);
      if (assignment_status === 'Completed') {
        fields.push(db.engine === 'mysql' ? 'completed_at = COALESCE(completed_at, NOW())' : "completed_at = COALESCE(completed_at, datetime('now'))");
      }
    }
    if (!fields.length) return res.status(400).json({ error: 'No updatable fields provided.' });
    params.push(id);
    await db.execute(`UPDATE project_assignments SET ${fields.join(', ')} WHERE assignment_id = ?`, params);

    const [updated] = await db.query('SELECT * FROM project_assignments WHERE assignment_id = ?', [id]);
    if (updated && assignment_status === 'Under Review') {
      await db.execute("UPDATE projects SET status = 'Under Review' WHERE project_id = ?", [updated.project_id]);
    } else if (updated && assignment_status === 'Completed') {
      await db.execute("UPDATE projects SET status = 'Completed' WHERE project_id = ?", [updated.project_id]);
    }
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// ----------------------------------------------------------------------------
// PAYMENTS (Uses sp_record_payment + fee/completion triggers)
// ----------------------------------------------------------------------------
router.get('/payments', async (req, res, next) => {
  try {
    const { freelancer_id, client_id, status } = req.query;
    let sql = `
      SELECT pay.*, pa.project_id, pa.freelancer_id, pa.agreed_amount,
             p.title AS project_title, c.organization_name AS client_name, f.full_name AS freelancer_name
      FROM payments pay
      JOIN project_assignments pa ON pa.assignment_id = pay.assignment_id
      JOIN projects p ON p.project_id = pa.project_id
      JOIN clients c ON c.client_id = p.client_id
      JOIN freelancers f ON f.freelancer_id = pa.freelancer_id
      WHERE 1=1
    `;
    const params = [];
    if (freelancer_id) { sql += ' AND pa.freelancer_id = ?'; params.push(Number(freelancer_id)); }
    if (client_id) { sql += ' AND p.client_id = ?'; params.push(Number(client_id)); }
    if (status) { sql += ' AND pay.payment_status = ?'; params.push(status); }
    sql += ' ORDER BY pay.payment_id DESC';
    const rows = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/payments', async (req, res, next) => {
  try {
    const { assignment_id, milestone_label, amount, payment_method = 'Escrow' } = req.body;
    if (!assignment_id || !milestone_label || !amount || Number(amount) <= 0) {
      return res.status(400).json({ error: 'assignment_id, milestone_label, and positive amount are required.' });
    }
    const txRef = `TXN-NX-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`;
    let paymentId;

    if (db.engine === 'mysql') {
      const { outRow } = await db.callProcedure(
        'CALL sp_record_payment(?, ?, ?, ?, ?, @new_payment_id)',
        [Number(assignment_id), milestone_label.trim(), Number(amount), payment_method, txRef],
        'SELECT @new_payment_id AS payment_id'
      );
      paymentId = outRow.payment_id;
    } else {
      const result = await db.execute(
        `INSERT INTO payments (assignment_id, milestone_label, amount, platform_fee, net_amount, payment_method, payment_status, transaction_ref, paid_at)
         VALUES (?, ?, ?, 0.00, 0.00, ?, 'Paid', ?, datetime('now'))`,
        [Number(assignment_id), milestone_label.trim(), Number(amount), payment_method, txRef]
      );
      paymentId = result.insertId;
    }

    const [created] = await db.query('SELECT * FROM payments WHERE payment_id = ?', [paymentId]);
    res.status(201).json({
      message: 'Payment recorded; platform fee and net payout computed automatically by trigger.',
      payment: created
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/payments/:id/status', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { payment_status } = req.body;
    const allowed = ['Pending', 'Paid', 'Partial', 'Refunded', 'Failed'];
    if (!allowed.includes(payment_status)) {
      return res.status(400).json({ error: 'Invalid payment_status.' });
    }
    const paidAtExpr = payment_status === 'Paid'
      ? (db.engine === 'mysql' ? ', paid_at = COALESCE(paid_at, NOW())' : ", paid_at = COALESCE(paid_at, datetime('now'))")
      : '';
    await db.execute(`UPDATE payments SET payment_status = ? ${paidAtExpr} WHERE payment_id = ?`, [payment_status, id]);
    const [updated] = await db.query('SELECT * FROM payments WHERE payment_id = ?', [id]);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

// ----------------------------------------------------------------------------
// REVIEWS (Triggers trg_review_after_insert to sync freelancer avg_rating)
// ----------------------------------------------------------------------------
router.get('/reviews', async (req, res, next) => {
  try {
    const { freelancer_id, client_id } = req.query;
    let sql = `
      SELECT r.*, pa.project_id, pa.freelancer_id, p.client_id,
             p.title AS project_title, c.organization_name AS client_name, f.full_name AS freelancer_name
      FROM reviews r
      JOIN project_assignments pa ON pa.assignment_id = r.assignment_id
      JOIN projects p ON p.project_id = pa.project_id
      JOIN clients c ON c.client_id = p.client_id
      JOIN freelancers f ON f.freelancer_id = pa.freelancer_id
      WHERE 1=1
    `;
    const params = [];
    if (freelancer_id) { sql += ' AND pa.freelancer_id = ?'; params.push(Number(freelancer_id)); }
    if (client_id) { sql += ' AND p.client_id = ?'; params.push(Number(client_id)); }
    sql += ' ORDER BY r.review_id DESC';
    const rows = await db.query(sql, params);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/reviews', async (req, res, next) => {
  try {
    const { assignment_id, reviewer_role, rating, comment } = req.body;
    if (!assignment_id || !['Client', 'Freelancer'].includes(reviewer_role) || !rating || !comment) {
      return res.status(400).json({ error: 'assignment_id, reviewer_role (Client|Freelancer), rating (1-5), and comment are required.' });
    }
    const result = await db.execute(
      'INSERT INTO reviews (assignment_id, reviewer_role, rating, comment) VALUES (?, ?, ?, ?)',
      [Number(assignment_id), reviewer_role, Number(rating), comment.trim()]
    );
    const [created] = await db.query('SELECT * FROM reviews WHERE review_id = ?', [result.insertId]);
    res.status(201).json(created);
  } catch (err) {
    if (String(err.message).includes('UNIQUE') || err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'A review for this role on this assignment already exists.' });
    }
    next(err);
  }
});

// ----------------------------------------------------------------------------
// DISPUTES (Admin Staff complaint & dispute resolution)
// ----------------------------------------------------------------------------
router.get('/disputes', async (req, res, next) => {
  try {
    const rows = await db.query(`
      SELECT d.*, pa.project_id, p.title AS project_title,
             c.organization_name AS client_name, f.full_name AS freelancer_name,
             s.full_name AS assigned_staff_name
      FROM disputes d
      JOIN project_assignments pa ON pa.assignment_id = d.assignment_id
      JOIN projects p ON p.project_id = pa.project_id
      JOIN clients c ON c.client_id = p.client_id
      JOIN freelancers f ON f.freelancer_id = pa.freelancer_id
      LEFT JOIN staff_users s ON s.staff_id = d.assigned_staff_id
      ORDER BY d.dispute_id DESC
    `);
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.post('/disputes', async (req, res, next) => {
  try {
    const { assignment_id, raised_by_role, subject, description } = req.body;
    if (!assignment_id || !['Client', 'Freelancer'].includes(raised_by_role) || !subject || !description) {
      return res.status(400).json({ error: 'assignment_id, raised_by_role, subject, and description are required.' });
    }
    const result = await db.execute(
      `INSERT INTO disputes (assignment_id, raised_by_role, assigned_staff_id, subject, description, status)
       VALUES (?, ?, 3, ?, ?, 'Open')`,
      [Number(assignment_id), raised_by_role, subject.trim(), description.trim()]
    );
    const [created] = await db.query('SELECT * FROM disputes WHERE dispute_id = ?', [result.insertId]);
    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

router.patch('/disputes/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { status, resolution_notes, assigned_staff_id } = req.body;
    const fields = [];
    const params = [];
    if (status !== undefined) {
      fields.push('status = ?');
      params.push(status);
      if (status === 'Resolved' || status === 'Dismissed') {
        fields.push(db.engine === 'mysql' ? 'resolved_at = COALESCE(resolved_at, NOW())' : "resolved_at = COALESCE(resolved_at, datetime('now'))");
      }
    }
    if (resolution_notes !== undefined) { fields.push('resolution_notes = ?'); params.push(resolution_notes); }
    if (assigned_staff_id !== undefined) { fields.push('assigned_staff_id = ?'); params.push(Number(assigned_staff_id)); }
    if (!fields.length) return res.status(400).json({ error: 'No updatable fields provided.' });
    params.push(id);
    await db.execute(`UPDATE disputes SET ${fields.join(', ')} WHERE dispute_id = ?`, params);
    const [updated] = await db.query('SELECT * FROM disputes WHERE dispute_id = ?', [id]);
    res.json(updated);
  } catch (err) {
    next(err);
  }
});

module.exports = router;
