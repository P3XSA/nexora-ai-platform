-- ============================================================================
-- Nexora — AI Projects and Services Freelancing Platform
-- File: 03_programmability.sql
-- Contents: User Defined Functions (3), Views (4), Triggers (5), Stored Procedures (5)
-- Target RDBMS: MySQL 8.0+ / 9.x
-- ============================================================================

USE nexora_ai_platform;

-- Clean existing programmable objects
DROP FUNCTION IF EXISTS fn_calculate_platform_fee;
DROP FUNCTION IF EXISTS fn_get_freelancer_avg_rating;
DROP FUNCTION IF EXISTS fn_get_assignment_outstanding_balance;

DROP VIEW IF EXISTS vw_freelancer_project_summary;
DROP VIEW IF EXISTS vw_client_project_summary;
DROP VIEW IF EXISTS vw_project_payment_summary;
DROP VIEW IF EXISTS vw_ai_category_analytics;

DROP TRIGGER IF EXISTS trg_assignment_after_insert;
DROP TRIGGER IF EXISTS trg_payment_before_insert;
DROP TRIGGER IF EXISTS trg_payment_after_insert;
DROP TRIGGER IF EXISTS trg_payment_after_update;
DROP TRIGGER IF EXISTS trg_review_after_insert;

DROP PROCEDURE IF EXISTS sp_create_project;
DROP PROCEDURE IF EXISTS sp_assign_freelancer;
DROP PROCEDURE IF EXISTS sp_record_payment;
DROP PROCEDURE IF EXISTS sp_search_freelancers_by_skill;
DROP PROCEDURE IF EXISTS sp_generate_revenue_report;

-- ============================================================================
-- SECTION A: USER DEFINED FUNCTIONS (UDFs)
-- ============================================================================
DELIMITER //

-- UDF 1: Calculate Nexora platform fee (10% standard, 8% for high-value >= $5,000)
CREATE FUNCTION fn_calculate_platform_fee(p_amount DECIMAL(10,2))
RETURNS DECIMAL(10,2)
DETERMINISTIC
NO SQL
BEGIN
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RETURN 0.00;
  END IF;
  IF p_amount >= 5000.00 THEN
    RETURN ROUND(p_amount * 0.08, 2);
  END IF;
  RETURN ROUND(p_amount * 0.10, 2);
END //

-- UDF 2: Compute live average client rating for a given freelancer
CREATE FUNCTION fn_get_freelancer_avg_rating(p_freelancer_id INT)
RETURNS DECIMAL(3,2)
DETERMINISTIC
READS SQL DATA
BEGIN
  DECLARE v_avg DECIMAL(3,2);
  SELECT COALESCE(ROUND(AVG(r.rating), 2), 0.00)
    INTO v_avg
    FROM reviews r
    INNER JOIN project_assignments pa ON pa.assignment_id = r.assignment_id
   WHERE pa.freelancer_id = p_freelancer_id
     AND r.reviewer_role = 'Client';
  RETURN COALESCE(v_avg, 0.00);
END //

-- UDF 3: Calculate remaining unpaid balance for a project assignment
CREATE FUNCTION fn_get_assignment_outstanding_balance(p_assignment_id INT)
RETURNS DECIMAL(10,2)
DETERMINISTIC
READS SQL DATA
BEGIN
  DECLARE v_agreed DECIMAL(10,2) DEFAULT 0.00;
  DECLARE v_paid DECIMAL(10,2) DEFAULT 0.00;
  DECLARE v_remaining DECIMAL(10,2) DEFAULT 0.00;

  SELECT COALESCE(agreed_amount, 0.00)
    INTO v_agreed
    FROM project_assignments
   WHERE assignment_id = p_assignment_id;

  SELECT COALESCE(SUM(amount), 0.00)
    INTO v_paid
    FROM payments
   WHERE assignment_id = p_assignment_id
     AND payment_status = 'Paid';

  SET v_remaining = v_agreed - v_paid;
  IF v_remaining < 0 THEN
    RETURN 0.00;
  END IF;
  RETURN ROUND(v_remaining, 2);
END //

DELIMITER ;

-- ============================================================================
-- SECTION B: VIEWS
-- ============================================================================

-- View 1: Freelancer Project & Earnings Summary
CREATE VIEW vw_freelancer_project_summary AS
SELECT
  f.freelancer_id,
  f.full_name,
  f.headline,
  f.country,
  f.hourly_rate,
  f.availability_status,
  f.verified,
  fn_get_freelancer_avg_rating(f.freelancer_id) AS live_avg_rating,
  COUNT(DISTINCT s.service_id) AS active_services_count,
  COUNT(DISTINCT pa.assignment_id) AS total_assignments,
  SUM(CASE WHEN pa.assignment_status = 'Active' THEN 1 ELSE 0 END) AS active_assignments,
  SUM(CASE WHEN pa.assignment_status = 'Completed' THEN 1 ELSE 0 END) AS completed_assignments,
  COALESCE(SUM(CASE WHEN pay.payment_status = 'Paid' THEN pay.net_amount ELSE 0 END), 0.00) AS total_net_earnings
FROM freelancers f
LEFT JOIN ai_services s
  ON s.freelancer_id = f.freelancer_id AND s.is_active = 1
LEFT JOIN project_assignments pa
  ON pa.freelancer_id = f.freelancer_id
LEFT JOIN payments pay
  ON pay.assignment_id = pa.assignment_id
GROUP BY
  f.freelancer_id, f.full_name, f.headline, f.country,
  f.hourly_rate, f.availability_status, f.verified;

-- View 2: Client Organization Project & Spend Summary
CREATE VIEW vw_client_project_summary AS
SELECT
  c.client_id,
  c.organization_name,
  c.contact_name,
  c.industry,
  c.client_type,
  c.country,
  COUNT(DISTINCT p.project_id) AS total_projects_posted,
  SUM(CASE WHEN p.status = 'Open' THEN 1 ELSE 0 END) AS open_projects,
  SUM(CASE WHEN p.status IN ('In Progress', 'Under Review') THEN 1 ELSE 0 END) AS active_projects,
  SUM(CASE WHEN p.status = 'Completed' THEN 1 ELSE 0 END) AS completed_projects,
  COALESCE(SUM(CASE WHEN pay.payment_status = 'Paid' THEN pay.amount ELSE 0 END), 0.00) AS total_paid_spend
FROM clients c
LEFT JOIN projects p
  ON p.client_id = c.client_id
LEFT JOIN project_assignments pa
  ON pa.project_id = p.project_id
LEFT JOIN payments pay
  ON pay.assignment_id = pa.assignment_id
GROUP BY
  c.client_id, c.organization_name, c.contact_name,
  c.industry, c.client_type, c.country;

-- View 3: Project Payment & Outstanding Balance Summary
CREATE VIEW vw_project_payment_summary AS
SELECT
  p.project_id,
  p.title AS project_title,
  p.status AS project_status,
  c.organization_name AS client_name,
  pa.assignment_id,
  f.full_name AS freelancer_name,
  pa.agreed_amount,
  COALESCE(SUM(CASE WHEN pay.payment_status = 'Paid' THEN pay.amount ELSE 0 END), 0.00) AS total_paid,
  COALESCE(SUM(CASE WHEN pay.payment_status = 'Paid' THEN pay.platform_fee ELSE 0 END), 0.00) AS total_platform_fees,
  fn_get_assignment_outstanding_balance(pa.assignment_id) AS outstanding_balance,
  CASE
    WHEN fn_get_assignment_outstanding_balance(pa.assignment_id) = 0 THEN 'Settled'
    WHEN COALESCE(SUM(CASE WHEN pay.payment_status = 'Paid' THEN pay.amount ELSE 0 END), 0.00) > 0 THEN 'Partially Paid'
    ELSE 'Unpaid'
  END AS settlement_status
FROM project_assignments pa
INNER JOIN projects p ON p.project_id = pa.project_id
INNER JOIN clients c ON c.client_id = p.client_id
INNER JOIN freelancers f ON f.freelancer_id = pa.freelancer_id
LEFT JOIN payments pay ON pay.assignment_id = pa.assignment_id
GROUP BY
  p.project_id, p.title, p.status, c.organization_name,
  pa.assignment_id, f.full_name, pa.agreed_amount;

-- View 4: AI Category Supply, Demand & Revenue Report
CREATE VIEW vw_ai_category_analytics AS
SELECT
  cat.category_id,
  cat.category_name,
  cat.slug,
  COUNT(DISTINCT p.project_id) AS total_projects,
  COUNT(DISTINCT s.service_id) AS total_services,
  COALESCE(ROUND(AVG((p.budget_min + p.budget_max) / 2), 2), 0.00) AS avg_project_budget,
  COALESCE(SUM(CASE WHEN pay.payment_status = 'Paid' THEN pay.amount ELSE 0 END), 0.00) AS gross_revenue,
  COALESCE(SUM(CASE WHEN pay.payment_status = 'Paid' THEN pay.platform_fee ELSE 0 END), 0.00) AS platform_fee_revenue
FROM ai_categories cat
LEFT JOIN projects p ON p.category_id = cat.category_id
LEFT JOIN ai_services s ON s.category_id = cat.category_id AND s.is_active = 1
LEFT JOIN project_assignments pa ON pa.project_id = p.project_id
LEFT JOIN payments pay ON pay.assignment_id = pa.assignment_id
GROUP BY cat.category_id, cat.category_name, cat.slug;

-- ============================================================================
-- SECTION C: TRIGGERS
-- ============================================================================
DELIMITER //

-- Trigger 1: Automatically transition Open project to 'In Progress' when assigned
CREATE TRIGGER trg_assignment_after_insert
AFTER INSERT ON project_assignments
FOR EACH ROW
BEGIN
  UPDATE projects
     SET status = 'In Progress'
   WHERE project_id = NEW.project_id
     AND status = 'Open';
END //

-- Trigger 2: Automatically compute platform_fee and net_amount before inserting payment
CREATE TRIGGER trg_payment_before_insert
BEFORE INSERT ON payments
FOR EACH ROW
BEGIN
  IF NEW.platform_fee IS NULL OR NEW.platform_fee = 0.00 THEN
    SET NEW.platform_fee = fn_calculate_platform_fee(NEW.amount);
  END IF;
  SET NEW.net_amount = ROUND(NEW.amount - NEW.platform_fee, 2);
  IF NEW.payment_status = 'Paid' AND NEW.paid_at IS NULL THEN
    SET NEW.paid_at = NOW();
  END IF;
END //

-- Trigger 3: After a Paid payment is inserted, auto-complete assignment & project if fully settled and 100% progress
CREATE TRIGGER trg_payment_after_insert
AFTER INSERT ON payments
FOR EACH ROW
BEGIN
  DECLARE v_remaining DECIMAL(10,2);
  DECLARE v_progress INT DEFAULT 0;
  DECLARE v_project_id INT;

  IF NEW.payment_status = 'Paid' THEN
    SET v_remaining = fn_get_assignment_outstanding_balance(NEW.assignment_id);
    SELECT progress_percent, project_id
      INTO v_progress, v_project_id
      FROM project_assignments
     WHERE assignment_id = NEW.assignment_id;

    IF v_remaining = 0.00 AND v_progress = 100 THEN
      UPDATE project_assignments
         SET assignment_status = 'Completed',
             completed_at = COALESCE(completed_at, NOW())
       WHERE assignment_id = NEW.assignment_id
         AND assignment_status <> 'Completed';

      UPDATE projects
         SET status = 'Completed'
       WHERE project_id = v_project_id
         AND status <> 'Completed';
    END IF;
  END IF;
END //

-- Trigger 4: After a payment status is updated to Paid, check completion status
CREATE TRIGGER trg_payment_after_update
AFTER UPDATE ON payments
FOR EACH ROW
BEGIN
  DECLARE v_remaining DECIMAL(10,2);
  DECLARE v_progress INT DEFAULT 0;
  DECLARE v_project_id INT;

  IF NEW.payment_status = 'Paid' AND OLD.payment_status <> 'Paid' THEN
    SET v_remaining = fn_get_assignment_outstanding_balance(NEW.assignment_id);
    SELECT progress_percent, project_id
      INTO v_progress, v_project_id
      FROM project_assignments
     WHERE assignment_id = NEW.assignment_id;

    IF v_remaining = 0.00 AND v_progress = 100 THEN
      UPDATE project_assignments
         SET assignment_status = 'Completed',
             completed_at = COALESCE(completed_at, NOW())
       WHERE assignment_id = NEW.assignment_id
         AND assignment_status <> 'Completed';

      UPDATE projects
         SET status = 'Completed'
       WHERE project_id = v_project_id
         AND status <> 'Completed';
    END IF;
  END IF;
END //

-- Trigger 5: Automatically synchronize freelancer rating cache when a Client submits a review
CREATE TRIGGER trg_review_after_insert
AFTER INSERT ON reviews
FOR EACH ROW
BEGIN
  DECLARE v_freelancer_id INT;
  DECLARE v_count INT DEFAULT 0;

  IF NEW.reviewer_role = 'Client' THEN
    SELECT freelancer_id INTO v_freelancer_id
      FROM project_assignments
     WHERE assignment_id = NEW.assignment_id;

    SELECT COUNT(*) INTO v_count
      FROM reviews r
      INNER JOIN project_assignments pa ON pa.assignment_id = r.assignment_id
     WHERE pa.freelancer_id = v_freelancer_id
       AND r.reviewer_role = 'Client';

    UPDATE freelancers
       SET avg_rating = fn_get_freelancer_avg_rating(v_freelancer_id),
           total_reviews = v_count
     WHERE freelancer_id = v_freelancer_id;
  END IF;
END //

DELIMITER ;

-- ============================================================================
-- SECTION D: STORED PROCEDURES
-- ============================================================================
DELIMITER //

-- Stored Procedure 1: Register / Create a new AI Project with validation
CREATE PROCEDURE sp_create_project(
  IN p_client_id INT,
  IN p_category_id INT,
  IN p_title VARCHAR(180),
  IN p_description TEXT,
  IN p_budget_min DECIMAL(10,2),
  IN p_budget_max DECIMAL(10,2),
  IN p_deadline_date DATE,
  IN p_estimated_weeks INT,
  OUT p_new_project_id INT
)
BEGIN
  IF p_budget_min <= 0 OR p_budget_max < p_budget_min THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Invalid budget range: budget_max must be >= budget_min > 0.';
  END IF;

  INSERT INTO projects (
    client_id, category_id, title, description,
    budget_min, budget_max, deadline_date, estimated_weeks, status
  ) VALUES (
    p_client_id, p_category_id, p_title, p_description,
    p_budget_min, p_budget_max, p_deadline_date, p_estimated_weeks, 'Open'
  );

  SET p_new_project_id = LAST_INSERT_ID();
END //

-- Stored Procedure 2: Accept a proposal, reject competing bids, and create an assignment atomically
CREATE PROCEDURE sp_assign_freelancer(
  IN p_proposal_id INT,
  IN p_due_date DATE,
  OUT p_assignment_id INT
)
BEGIN
  DECLARE v_project_id INT;
  DECLARE v_freelancer_id INT;
  DECLARE v_bid_amount DECIMAL(10,2);
  DECLARE v_prop_status VARCHAR(20);
  DECLARE v_proj_status VARCHAR(20);

  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

  SELECT pr.project_id, pr.freelancer_id, pr.bid_amount, pr.status, p.status
    INTO v_project_id, v_freelancer_id, v_bid_amount, v_prop_status, v_proj_status
    FROM proposals pr
    INNER JOIN projects p ON p.project_id = pr.project_id
   WHERE pr.proposal_id = p_proposal_id
   FOR UPDATE;

  IF v_project_id IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Proposal not found.';
  END IF;

  IF v_proj_status <> 'Open' THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Project is no longer open for assignment.';
  END IF;

  IF v_prop_status NOT IN ('Pending', 'Shortlisted') THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Only Pending or Shortlisted proposals can be accepted.';
  END IF;

  UPDATE proposals
     SET status = 'Accepted'
   WHERE proposal_id = p_proposal_id;

  UPDATE proposals
     SET status = 'Rejected'
   WHERE project_id = v_project_id
     AND proposal_id <> p_proposal_id
     AND status IN ('Pending', 'Shortlisted');

  INSERT INTO project_assignments (
    project_id, freelancer_id, proposal_id, agreed_amount,
    progress_percent, assignment_status, start_date, due_date
  ) VALUES (
    v_project_id, v_freelancer_id, p_proposal_id, v_bid_amount,
    0, 'Active', CURDATE(), p_due_date
  );

  SET p_assignment_id = LAST_INSERT_ID();
  COMMIT;
END //

-- Stored Procedure 3: Record a verified payment against an assignment
CREATE PROCEDURE sp_record_payment(
  IN p_assignment_id INT,
  IN p_milestone_label VARCHAR(120),
  IN p_amount DECIMAL(10,2),
  IN p_payment_method VARCHAR(30),
  IN p_transaction_ref VARCHAR(64),
  OUT p_payment_id INT
)
BEGIN
  IF p_amount IS NULL OR p_amount <= 0 THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Payment amount must be greater than zero.';
  END IF;

  INSERT INTO payments (
    assignment_id, milestone_label, amount,
    payment_method, payment_status, transaction_ref, paid_at
  ) VALUES (
    p_assignment_id, p_milestone_label, p_amount,
    p_payment_method, 'Paid', p_transaction_ref, NOW()
  );

  SET p_payment_id = LAST_INSERT_ID();
END //

-- Stored Procedure 4: Search freelancers by AI skill keyword & minimum rating
CREATE PROCEDURE sp_search_freelancers_by_skill(
  IN p_skill_keyword VARCHAR(100),
  IN p_min_rating DECIMAL(3,2)
)
BEGIN
  SELECT
    f.freelancer_id,
    f.full_name,
    f.headline,
    f.country,
    f.hourly_rate,
    f.availability_status,
    fn_get_freelancer_avg_rating(f.freelancer_id) AS live_rating,
    s.skill_name,
    fs.proficiency_level,
    fs.years_experience
  FROM freelancers f
  INNER JOIN freelancer_skills fs ON fs.freelancer_id = f.freelancer_id
  INNER JOIN ai_skills s ON s.skill_id = fs.skill_id
  WHERE f.account_status = 'Active'
    AND (p_skill_keyword IS NULL OR p_skill_keyword = '' OR s.skill_name LIKE CONCAT('%', p_skill_keyword, '%'))
    AND fn_get_freelancer_avg_rating(f.freelancer_id) >= COALESCE(p_min_rating, 0.00)
  ORDER BY live_rating DESC, fs.years_experience DESC, f.hourly_rate ASC;
END //

-- Stored Procedure 5: Manager Monthly Revenue & Fee Report
CREATE PROCEDURE sp_generate_revenue_report(
  IN p_start_date DATE,
  IN p_end_date DATE
)
BEGIN
  SELECT
    DATE_FORMAT(pay.paid_at, '%Y-%m') AS revenue_month,
    COUNT(pay.payment_id) AS transactions_count,
    COALESCE(SUM(pay.amount), 0.00) AS gross_volume,
    COALESCE(SUM(pay.platform_fee), 0.00) AS platform_fees_earned,
    COALESCE(SUM(pay.net_amount), 0.00) AS net_freelancer_payouts
  FROM payments pay
  WHERE pay.payment_status = 'Paid'
    AND pay.paid_at IS NOT NULL
    AND DATE(pay.paid_at) BETWEEN COALESCE(p_start_date, '2020-01-01') AND COALESCE(p_end_date, '2099-12-31')
  GROUP BY DATE_FORMAT(pay.paid_at, '%Y-%m')
  ORDER BY revenue_month ASC;
END //

DELIMITER ;

-- Synchronize cached freelancer ratings & review counts with seeded Client reviews
UPDATE freelancers f
   SET avg_rating = fn_get_freelancer_avg_rating(f.freelancer_id),
       total_reviews = (
         SELECT COUNT(*)
           FROM reviews r
           INNER JOIN project_assignments pa ON pa.assignment_id = r.assignment_id
          WHERE pa.freelancer_id = f.freelancer_id
            AND r.reviewer_role = 'Client'
       );
