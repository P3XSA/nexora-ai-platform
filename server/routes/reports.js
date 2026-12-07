const express = require('express');
const db = require('../db');

const router = express.Router();

const VIEW_MAP = {
  freelancers: 'vw_freelancer_project_summary',
  clients: 'vw_client_project_summary',
  payments: 'vw_project_payment_summary',
  categories: 'vw_ai_category_analytics'
};

// Query any of the 4 coursework SQL Views
router.get('/views/:name', async (req, res, next) => {
  try {
    const viewName = VIEW_MAP[req.params.name];
    if (!viewName) {
      return res.status(404).json({ error: 'Unknown report view.' });
    }
    const rows = await db.query(`SELECT * FROM ${viewName}`);
    res.json({ view: viewName, engine: db.engine, rows });
  } catch (err) {
    next(err);
  }
});

// Manager Monthly Revenue Report (calls sp_generate_revenue_report on MySQL)
router.get('/revenue', async (req, res, next) => {
  try {
    const startDate = req.query.start_date || '2026-01-01';
    const endDate = req.query.end_date || '2027-12-31';
    let rows;

    if (db.engine === 'mysql') {
      const { resultSets } = await db.callProcedure(
        'CALL sp_generate_revenue_report(?, ?)',
        [startDate, endDate]
      );
      rows = Array.isArray(resultSets[0]) ? resultSets[0] : resultSets;
    } else {
      rows = await db.query(
        `SELECT
           strftime('%Y-%m', paid_at) AS revenue_month,
           COUNT(payment_id) AS transactions_count,
           COALESCE(SUM(amount), 0.00) AS gross_volume,
           COALESCE(SUM(platform_fee), 0.00) AS platform_fees_earned,
           COALESCE(SUM(net_amount), 0.00) AS net_freelancer_payouts
         FROM payments
         WHERE payment_status = 'Paid'
           AND paid_at IS NOT NULL
           AND date(paid_at) BETWEEN date(?) AND date(?)
         GROUP BY strftime('%Y-%m', paid_at)
         ORDER BY revenue_month ASC`,
        [startDate, endDate]
      );
    }
    res.json({ procedure: 'sp_generate_revenue_report', engine: db.engine, rows });
  } catch (err) {
    next(err);
  }
});

// Search Freelancers by Skill & Min Rating (calls sp_search_freelancers_by_skill on MySQL)
router.get('/freelancers-by-skill', async (req, res, next) => {
  try {
    const skillKeyword = req.query.skill || '';
    const minRating = Number(req.query.min_rating || 0);
    let rows;

    if (db.engine === 'mysql') {
      const { resultSets } = await db.callProcedure(
        'CALL sp_search_freelancers_by_skill(?, ?)',
        [skillKeyword, minRating]
      );
      rows = Array.isArray(resultSets[0]) ? resultSets[0] : resultSets;
    } else {
      rows = await db.query(
        `SELECT
           f.freelancer_id,
           f.full_name,
           f.headline,
           f.country,
           f.hourly_rate,
           f.availability_status,
           COALESCE((
             SELECT ROUND(AVG(r.rating), 2)
             FROM reviews r
             JOIN project_assignments pa ON pa.assignment_id = r.assignment_id
             WHERE pa.freelancer_id = f.freelancer_id AND r.reviewer_role = 'Client'
           ), 0.00) AS live_rating,
           s.skill_name,
           fs.proficiency_level,
           fs.years_experience
         FROM freelancers f
         JOIN freelancer_skills fs ON fs.freelancer_id = f.freelancer_id
         JOIN ai_skills s ON s.skill_id = fs.skill_id
         WHERE f.account_status = 'Active'
           AND (? = '' OR LOWER(s.skill_name) LIKE ?)
           AND COALESCE((
             SELECT ROUND(AVG(r.rating), 2)
             FROM reviews r
             JOIN project_assignments pa ON pa.assignment_id = r.assignment_id
             WHERE pa.freelancer_id = f.freelancer_id AND r.reviewer_role = 'Client'
           ), 0.00) >= ?
         ORDER BY live_rating DESC, fs.years_experience DESC, f.hourly_rate ASC`,
        [skillKeyword, `%${skillKeyword.toLowerCase()}%`, minRating]
      );
    }

    res.json({ procedure: 'sp_search_freelancers_by_skill', engine: db.engine, rows });
  } catch (err) {
    next(err);
  }
});

// Platform Fee Calculator Preview (calls UDF fn_calculate_platform_fee on MySQL)
router.get('/fee-preview', async (req, res, next) => {
  try {
    const amount = Number(req.query.amount || 0);
    if (amount <= 0) {
      return res.json({ amount: 0, platform_fee: 0, net_amount: 0, rate_label: '0%' });
    }
    let fee;
    if (db.engine === 'mysql') {
      const [row] = await db.query('SELECT fn_calculate_platform_fee(?) AS fee', [amount]);
      fee = Number(row.fee);
    } else {
      fee = Number((amount >= 5000 ? amount * 0.08 : amount * 0.10).toFixed(2));
    }
    res.json({
      amount,
      platform_fee: fee,
      net_amount: Number((amount - fee).toFixed(2)),
      rate_label: amount >= 5000 ? '8% (Enterprise Tier >= $5,000)' : '10% (Standard Tier)',
      udf: 'fn_calculate_platform_fee'
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
