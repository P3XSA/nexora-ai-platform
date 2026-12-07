-- ============================================================================
-- Nexora — AI Projects and Services Freelancing Platform
-- File: 01_schema.sql
-- Target RDBMS: MySQL 8.0+ / 9.x
-- Normalization: Third Normal Form (3NF)
-- ============================================================================

CREATE DATABASE IF NOT EXISTS nexora_ai_platform
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE nexora_ai_platform;

-- Drop existing objects in reverse dependency order for clean re-runs
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS disputes;
DROP TABLE IF EXISTS reviews;
DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS project_assignments;
DROP TABLE IF EXISTS proposals;
DROP TABLE IF EXISTS project_requirements;
DROP TABLE IF EXISTS projects;
DROP TABLE IF EXISTS ai_services;
DROP TABLE IF EXISTS freelancer_skills;
DROP TABLE IF EXISTS ai_skills;
DROP TABLE IF EXISTS ai_categories;
DROP TABLE IF EXISTS clients;
DROP TABLE IF EXISTS freelancers;
DROP TABLE IF EXISTS staff_users;
SET FOREIGN_KEY_CHECKS = 1;

-- ----------------------------------------------------------------------------
-- 1. STAFF USERS (Administrative Staff & Managers / Decision Makers)
-- ----------------------------------------------------------------------------
CREATE TABLE staff_users (
  staff_id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  staff_role ENUM('Admin', 'Manager') NOT NULL,
  department VARCHAR(100) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 2. AI CATEGORIES (Top-level AI domain taxonomy)
-- ----------------------------------------------------------------------------
CREATE TABLE ai_categories (
  category_id INT AUTO_INCREMENT PRIMARY KEY,
  category_name VARCHAR(100) NOT NULL UNIQUE,
  slug VARCHAR(100) NOT NULL UNIQUE,
  description VARCHAR(255) NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 3. AI SKILLS (Atomic skills linked to an AI category)
-- ----------------------------------------------------------------------------
CREATE TABLE ai_skills (
  skill_id INT AUTO_INCREMENT PRIMARY KEY,
  category_id INT NOT NULL,
  skill_name VARCHAR(100) NOT NULL UNIQUE,
  description VARCHAR(255) NOT NULL,
  CONSTRAINT fk_skill_category
    FOREIGN KEY (category_id) REFERENCES ai_categories(category_id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 4. FREELANCERS
-- ----------------------------------------------------------------------------
CREATE TABLE freelancers (
  freelancer_id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  headline VARCHAR(150) NOT NULL,
  bio TEXT NOT NULL,
  country VARCHAR(80) NOT NULL,
  hourly_rate DECIMAL(8,2) NOT NULL,
  availability_status ENUM('Available', 'Busy', 'Unavailable') NOT NULL DEFAULT 'Available',
  avg_rating DECIMAL(3,2) NOT NULL DEFAULT 0.00,
  total_reviews INT NOT NULL DEFAULT 0,
  verified TINYINT(1) NOT NULL DEFAULT 1,
  account_status ENUM('Active', 'Suspended', 'Pending') NOT NULL DEFAULT 'Active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_freelancer_rate CHECK (hourly_rate > 0),
  CONSTRAINT chk_freelancer_rating CHECK (avg_rating BETWEEN 0.00 AND 5.00),
  CONSTRAINT chk_freelancer_reviews CHECK (total_reviews >= 0)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 5. FREELANCER_SKILLS (M:N Junction resolving multi-valued freelancer skills)
-- ----------------------------------------------------------------------------
CREATE TABLE freelancer_skills (
  freelancer_id INT NOT NULL,
  skill_id INT NOT NULL,
  proficiency_level ENUM('Intermediate', 'Advanced', 'Expert') NOT NULL DEFAULT 'Advanced',
  years_experience TINYINT UNSIGNED NOT NULL DEFAULT 1,
  PRIMARY KEY (freelancer_id, skill_id),
  CONSTRAINT fk_fs_freelancer
    FOREIGN KEY (freelancer_id) REFERENCES freelancers(freelancer_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_fs_skill
    FOREIGN KEY (skill_id) REFERENCES ai_skills(skill_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_fs_years CHECK (years_experience <= 40)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 6. AI SERVICES (Packaged services offered by freelancers)
-- ----------------------------------------------------------------------------
CREATE TABLE ai_services (
  service_id INT AUTO_INCREMENT PRIMARY KEY,
  freelancer_id INT NOT NULL,
  category_id INT NOT NULL,
  service_title VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  base_price DECIMAL(10,2) NOT NULL,
  delivery_days INT NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_service_freelancer
    FOREIGN KEY (freelancer_id) REFERENCES freelancers(freelancer_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_service_category
    FOREIGN KEY (category_id) REFERENCES ai_categories(category_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_service_price CHECK (base_price > 0),
  CONSTRAINT chk_service_days CHECK (delivery_days > 0)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 7. CLIENTS / ORGANIZATIONS
-- ----------------------------------------------------------------------------
CREATE TABLE clients (
  client_id INT AUTO_INCREMENT PRIMARY KEY,
  organization_name VARCHAR(150) NOT NULL,
  contact_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  industry VARCHAR(100) NOT NULL,
  country VARCHAR(80) NOT NULL,
  client_type ENUM('Startup', 'Enterprise', 'Research Lab', 'Agency', 'SMB') NOT NULL DEFAULT 'Startup',
  account_status ENUM('Active', 'Suspended', 'Pending') NOT NULL DEFAULT 'Active',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 8. PROJECTS (AI project requirements posted by clients)
-- ----------------------------------------------------------------------------
CREATE TABLE projects (
  project_id INT AUTO_INCREMENT PRIMARY KEY,
  client_id INT NOT NULL,
  category_id INT NOT NULL,
  title VARCHAR(180) NOT NULL,
  description TEXT NOT NULL,
  budget_min DECIMAL(10,2) NOT NULL,
  budget_max DECIMAL(10,2) NOT NULL,
  deadline_date DATE NOT NULL,
  estimated_weeks TINYINT UNSIGNED NOT NULL DEFAULT 4,
  status ENUM('Open', 'In Progress', 'Under Review', 'Completed', 'Cancelled') NOT NULL DEFAULT 'Open',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_project_client
    FOREIGN KEY (client_id) REFERENCES clients(client_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_project_category
    FOREIGN KEY (category_id) REFERENCES ai_categories(category_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_project_budget_min CHECK (budget_min > 0),
  CONSTRAINT chk_project_budget_range CHECK (budget_max >= budget_min),
  CONSTRAINT chk_project_weeks CHECK (estimated_weeks >= 1)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 9. PROJECT REQUIREMENTS (Normalized deliverables & required skills per project)
-- ----------------------------------------------------------------------------
CREATE TABLE project_requirements (
  requirement_id INT AUTO_INCREMENT PRIMARY KEY,
  project_id INT NOT NULL,
  skill_id INT NULL,
  requirement_title VARCHAR(160) NOT NULL,
  requirement_detail VARCHAR(350) NOT NULL,
  priority ENUM('Must Have', 'Nice to Have') NOT NULL DEFAULT 'Must Have',
  CONSTRAINT fk_req_project
    FOREIGN KEY (project_id) REFERENCES projects(project_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_req_skill
    FOREIGN KEY (skill_id) REFERENCES ai_skills(skill_id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 10. PROPOSALS (Freelancer bids submitted for open projects)
-- ----------------------------------------------------------------------------
CREATE TABLE proposals (
  proposal_id INT AUTO_INCREMENT PRIMARY KEY,
  project_id INT NOT NULL,
  freelancer_id INT NOT NULL,
  bid_amount DECIMAL(10,2) NOT NULL,
  estimated_days INT NOT NULL,
  cover_letter TEXT NOT NULL,
  status ENUM('Pending', 'Shortlisted', 'Accepted', 'Rejected', 'Withdrawn') NOT NULL DEFAULT 'Pending',
  submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_proposal_project_freelancer (project_id, freelancer_id),
  CONSTRAINT fk_proposal_project
    FOREIGN KEY (project_id) REFERENCES projects(project_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_proposal_freelancer
    FOREIGN KEY (freelancer_id) REFERENCES freelancers(freelancer_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT chk_proposal_bid CHECK (bid_amount > 0),
  CONSTRAINT chk_proposal_days CHECK (estimated_days > 0)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 11. PROJECT ASSIGNMENTS (Accepted contracts linking proposal -> project execution)
-- ----------------------------------------------------------------------------
CREATE TABLE project_assignments (
  assignment_id INT AUTO_INCREMENT PRIMARY KEY,
  project_id INT NOT NULL UNIQUE,
  freelancer_id INT NOT NULL,
  proposal_id INT NULL UNIQUE,
  agreed_amount DECIMAL(10,2) NOT NULL,
  progress_percent TINYINT UNSIGNED NOT NULL DEFAULT 0,
  assignment_status ENUM('Active', 'Under Review', 'Completed', 'Disputed', 'Cancelled') NOT NULL DEFAULT 'Active',
  start_date DATE NOT NULL,
  due_date DATE NOT NULL,
  completed_at DATETIME NULL,
  CONSTRAINT fk_assign_project
    FOREIGN KEY (project_id) REFERENCES projects(project_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_assign_freelancer
    FOREIGN KEY (freelancer_id) REFERENCES freelancers(freelancer_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_assign_proposal
    FOREIGN KEY (proposal_id) REFERENCES proposals(proposal_id)
    ON UPDATE CASCADE ON DELETE SET NULL,
  CONSTRAINT chk_assign_amount CHECK (agreed_amount > 0),
  CONSTRAINT chk_assign_progress CHECK (progress_percent <= 100),
  CONSTRAINT chk_assign_dates CHECK (due_date >= start_date)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 12. PAYMENTS (Milestone & final payments with platform fee tracking)
-- ----------------------------------------------------------------------------
CREATE TABLE payments (
  payment_id INT AUTO_INCREMENT PRIMARY KEY,
  assignment_id INT NOT NULL,
  milestone_label VARCHAR(120) NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  platform_fee DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  net_amount DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  payment_method ENUM('Card', 'Bank Transfer', 'Escrow', 'Wire') NOT NULL DEFAULT 'Escrow',
  payment_status ENUM('Pending', 'Paid', 'Partial', 'Refunded', 'Failed') NOT NULL DEFAULT 'Pending',
  transaction_ref VARCHAR(64) NOT NULL UNIQUE,
  paid_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_payment_assignment
    FOREIGN KEY (assignment_id) REFERENCES project_assignments(assignment_id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT chk_payment_amount CHECK (amount > 0),
  CONSTRAINT chk_payment_fee CHECK (platform_fee >= 0),
  CONSTRAINT chk_payment_net CHECK (net_amount >= 0)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 13. REVIEWS (Bidirectional ratings & feedback between clients and freelancers)
-- ----------------------------------------------------------------------------
CREATE TABLE reviews (
  review_id INT AUTO_INCREMENT PRIMARY KEY,
  assignment_id INT NOT NULL,
  reviewer_role ENUM('Client', 'Freelancer') NOT NULL,
  rating TINYINT UNSIGNED NOT NULL,
  comment TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_review_per_role (assignment_id, reviewer_role),
  CONSTRAINT fk_review_assignment
    FOREIGN KEY (assignment_id) REFERENCES project_assignments(assignment_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT chk_review_rating CHECK (rating BETWEEN 1 AND 5)
) ENGINE=InnoDB;

-- ----------------------------------------------------------------------------
-- 14. DISPUTES (Platform complaints & dispute resolution managed by Admins)
-- ----------------------------------------------------------------------------
CREATE TABLE disputes (
  dispute_id INT AUTO_INCREMENT PRIMARY KEY,
  assignment_id INT NOT NULL,
  raised_by_role ENUM('Client', 'Freelancer') NOT NULL,
  assigned_staff_id INT NULL,
  subject VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  status ENUM('Open', 'Investigating', 'Resolved', 'Dismissed') NOT NULL DEFAULT 'Open',
  resolution_notes TEXT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  resolved_at DATETIME NULL,
  CONSTRAINT fk_dispute_assignment
    FOREIGN KEY (assignment_id) REFERENCES project_assignments(assignment_id)
    ON UPDATE CASCADE ON DELETE CASCADE,
  CONSTRAINT fk_dispute_staff
    FOREIGN KEY (assigned_staff_id) REFERENCES staff_users(staff_id)
    ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

-- Helpful secondary indexes for common analytical and marketplace queries
CREATE INDEX idx_projects_status_category ON projects(status, category_id);
CREATE INDEX idx_proposals_freelancer_status ON proposals(freelancer_id, status);
CREATE INDEX idx_payments_status_paid_at ON payments(payment_status, paid_at);
CREATE INDEX idx_assignments_freelancer_status ON project_assignments(freelancer_id, assignment_status);
