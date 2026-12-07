-- ============================================================================
-- Nexora — SQLite Runtime Mirror (Zero-Config Fallback for Local Execution)
-- Mirrors the exact 3NF schema, constraints, views, triggers, and >=10-row seed
-- from the primary MySQL implementation.
-- ============================================================================

PRAGMA foreign_keys = ON;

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

CREATE TABLE staff_users (
  staff_id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  staff_role TEXT NOT NULL CHECK (staff_role IN ('Admin', 'Manager')),
  department TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE ai_categories (
  category_id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE ai_skills (
  skill_id INTEGER PRIMARY KEY AUTOINCREMENT,
  category_id INTEGER NOT NULL REFERENCES ai_categories(category_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  skill_name TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL
);

CREATE TABLE freelancers (
  freelancer_id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  headline TEXT NOT NULL,
  bio TEXT NOT NULL,
  country TEXT NOT NULL,
  hourly_rate REAL NOT NULL CHECK (hourly_rate > 0),
  availability_status TEXT NOT NULL DEFAULT 'Available' CHECK (availability_status IN ('Available', 'Busy', 'Unavailable')),
  avg_rating REAL NOT NULL DEFAULT 0.00 CHECK (avg_rating >= 0.00 AND avg_rating <= 5.00),
  total_reviews INTEGER NOT NULL DEFAULT 0 CHECK (total_reviews >= 0),
  verified INTEGER NOT NULL DEFAULT 1,
  account_status TEXT NOT NULL DEFAULT 'Active' CHECK (account_status IN ('Active', 'Suspended', 'Pending')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE freelancer_skills (
  freelancer_id INTEGER NOT NULL REFERENCES freelancers(freelancer_id) ON UPDATE CASCADE ON DELETE CASCADE,
  skill_id INTEGER NOT NULL REFERENCES ai_skills(skill_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  proficiency_level TEXT NOT NULL DEFAULT 'Advanced' CHECK (proficiency_level IN ('Intermediate', 'Advanced', 'Expert')),
  years_experience INTEGER NOT NULL DEFAULT 1 CHECK (years_experience >= 0 AND years_experience <= 40),
  PRIMARY KEY (freelancer_id, skill_id)
);

CREATE TABLE ai_services (
  service_id INTEGER PRIMARY KEY AUTOINCREMENT,
  freelancer_id INTEGER NOT NULL REFERENCES freelancers(freelancer_id) ON UPDATE CASCADE ON DELETE CASCADE,
  category_id INTEGER NOT NULL REFERENCES ai_categories(category_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  service_title TEXT NOT NULL,
  description TEXT NOT NULL,
  base_price REAL NOT NULL CHECK (base_price > 0),
  delivery_days INTEGER NOT NULL CHECK (delivery_days > 0),
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE clients (
  client_id INTEGER PRIMARY KEY AUTOINCREMENT,
  organization_name TEXT NOT NULL,
  contact_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  industry TEXT NOT NULL,
  country TEXT NOT NULL,
  client_type TEXT NOT NULL DEFAULT 'Startup' CHECK (client_type IN ('Startup', 'Enterprise', 'Research Lab', 'Agency', 'SMB')),
  account_status TEXT NOT NULL DEFAULT 'Active' CHECK (account_status IN ('Active', 'Suspended', 'Pending')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE projects (
  project_id INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id INTEGER NOT NULL REFERENCES clients(client_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  category_id INTEGER NOT NULL REFERENCES ai_categories(category_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  budget_min REAL NOT NULL CHECK (budget_min > 0),
  budget_max REAL NOT NULL,
  deadline_date TEXT NOT NULL,
  estimated_weeks INTEGER NOT NULL DEFAULT 4 CHECK (estimated_weeks >= 1),
  status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'In Progress', 'Under Review', 'Completed', 'Cancelled')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  CHECK (budget_max >= budget_min)
);

CREATE TABLE project_requirements (
  requirement_id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL REFERENCES projects(project_id) ON UPDATE CASCADE ON DELETE CASCADE,
  skill_id INTEGER NULL REFERENCES ai_skills(skill_id) ON UPDATE CASCADE ON DELETE SET NULL,
  requirement_title TEXT NOT NULL,
  requirement_detail TEXT NOT NULL,
  priority TEXT NOT NULL DEFAULT 'Must Have' CHECK (priority IN ('Must Have', 'Nice to Have'))
);

CREATE TABLE proposals (
  proposal_id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL REFERENCES projects(project_id) ON UPDATE CASCADE ON DELETE CASCADE,
  freelancer_id INTEGER NOT NULL REFERENCES freelancers(freelancer_id) ON UPDATE CASCADE ON DELETE CASCADE,
  bid_amount REAL NOT NULL CHECK (bid_amount > 0),
  estimated_days INTEGER NOT NULL CHECK (estimated_days > 0),
  cover_letter TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'Shortlisted', 'Accepted', 'Rejected', 'Withdrawn')),
  submitted_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (project_id, freelancer_id)
);

CREATE TABLE project_assignments (
  assignment_id INTEGER PRIMARY KEY AUTOINCREMENT,
  project_id INTEGER NOT NULL UNIQUE REFERENCES projects(project_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  freelancer_id INTEGER NOT NULL REFERENCES freelancers(freelancer_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  proposal_id INTEGER NULL UNIQUE REFERENCES proposals(proposal_id) ON UPDATE CASCADE ON DELETE SET NULL,
  agreed_amount REAL NOT NULL CHECK (agreed_amount > 0),
  progress_percent INTEGER NOT NULL DEFAULT 0 CHECK (progress_percent >= 0 AND progress_percent <= 100),
  assignment_status TEXT NOT NULL DEFAULT 'Active' CHECK (assignment_status IN ('Active', 'Under Review', 'Completed', 'Disputed', 'Cancelled')),
  start_date TEXT NOT NULL,
  due_date TEXT NOT NULL,
  completed_at TEXT NULL,
  CHECK (due_date >= start_date)
);

CREATE TABLE payments (
  payment_id INTEGER PRIMARY KEY AUTOINCREMENT,
  assignment_id INTEGER NOT NULL REFERENCES project_assignments(assignment_id) ON UPDATE CASCADE ON DELETE RESTRICT,
  milestone_label TEXT NOT NULL,
  amount REAL NOT NULL CHECK (amount > 0),
  platform_fee REAL NOT NULL DEFAULT 0.00 CHECK (platform_fee >= 0),
  net_amount REAL NOT NULL DEFAULT 0.00 CHECK (net_amount >= 0),
  payment_method TEXT NOT NULL DEFAULT 'Escrow' CHECK (payment_method IN ('Card', 'Bank Transfer', 'Escrow', 'Wire')),
  payment_status TEXT NOT NULL DEFAULT 'Pending' CHECK (payment_status IN ('Pending', 'Paid', 'Partial', 'Refunded', 'Failed')),
  transaction_ref TEXT NOT NULL UNIQUE,
  paid_at TEXT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE reviews (
  review_id INTEGER PRIMARY KEY AUTOINCREMENT,
  assignment_id INTEGER NOT NULL REFERENCES project_assignments(assignment_id) ON UPDATE CASCADE ON DELETE CASCADE,
  reviewer_role TEXT NOT NULL CHECK (reviewer_role IN ('Client', 'Freelancer')),
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (assignment_id, reviewer_role)
);

CREATE TABLE disputes (
  dispute_id INTEGER PRIMARY KEY AUTOINCREMENT,
  assignment_id INTEGER NOT NULL REFERENCES project_assignments(assignment_id) ON UPDATE CASCADE ON DELETE CASCADE,
  raised_by_role TEXT NOT NULL CHECK (raised_by_role IN ('Client', 'Freelancer')),
  assigned_staff_id INTEGER NULL REFERENCES staff_users(staff_id) ON UPDATE CASCADE ON DELETE SET NULL,
  subject TEXT NOT NULL,
  description TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'Investigating', 'Resolved', 'Dismissed')),
  resolution_notes TEXT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  resolved_at TEXT NULL
);

-- ============================================================================
-- VIEWS (Mirroring MySQL Views)
-- ============================================================================
CREATE VIEW vw_freelancer_project_summary AS
SELECT
  f.freelancer_id,
  f.full_name,
  f.headline,
  f.country,
  f.hourly_rate,
  f.availability_status,
  f.verified,
  COALESCE((
    SELECT ROUND(AVG(r.rating), 2)
    FROM reviews r
    JOIN project_assignments pa2 ON pa2.assignment_id = r.assignment_id
    WHERE pa2.freelancer_id = f.freelancer_id AND r.reviewer_role = 'Client'
  ), 0.00) AS live_avg_rating,
  (SELECT COUNT(*) FROM ai_services s WHERE s.freelancer_id = f.freelancer_id AND s.is_active = 1) AS active_services_count,
  (SELECT COUNT(*) FROM project_assignments pa3 WHERE pa3.freelancer_id = f.freelancer_id) AS total_assignments,
  (SELECT COUNT(*) FROM project_assignments pa4 WHERE pa4.freelancer_id = f.freelancer_id AND pa4.assignment_status = 'Active') AS active_assignments,
  (SELECT COUNT(*) FROM project_assignments pa5 WHERE pa5.freelancer_id = f.freelancer_id AND pa5.assignment_status = 'Completed') AS completed_assignments,
  COALESCE((
    SELECT SUM(pay.net_amount)
    FROM payments pay
    JOIN project_assignments pa6 ON pa6.assignment_id = pay.assignment_id
    WHERE pa6.freelancer_id = f.freelancer_id AND pay.payment_status = 'Paid'
  ), 0.00) AS total_net_earnings
FROM freelancers f;

CREATE VIEW vw_client_project_summary AS
SELECT
  c.client_id,
  c.organization_name,
  c.contact_name,
  c.industry,
  c.client_type,
  c.country,
  (SELECT COUNT(*) FROM projects p1 WHERE p1.client_id = c.client_id) AS total_projects_posted,
  (SELECT COUNT(*) FROM projects p2 WHERE p2.client_id = c.client_id AND p2.status = 'Open') AS open_projects,
  (SELECT COUNT(*) FROM projects p3 WHERE p3.client_id = c.client_id AND p3.status IN ('In Progress', 'Under Review')) AS active_projects,
  (SELECT COUNT(*) FROM projects p4 WHERE p4.client_id = c.client_id AND p4.status = 'Completed') AS completed_projects,
  COALESCE((
    SELECT SUM(pay.amount)
    FROM payments pay
    JOIN project_assignments pa ON pa.assignment_id = pay.assignment_id
    JOIN projects p5 ON p5.project_id = pa.project_id
    WHERE p5.client_id = c.client_id AND pay.payment_status = 'Paid'
  ), 0.00) AS total_paid_spend
FROM clients c;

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
  MAX(0.00, ROUND(pa.agreed_amount - COALESCE(SUM(CASE WHEN pay.payment_status = 'Paid' THEN pay.amount ELSE 0 END), 0.00), 2)) AS outstanding_balance,
  CASE
    WHEN (pa.agreed_amount - COALESCE(SUM(CASE WHEN pay.payment_status = 'Paid' THEN pay.amount ELSE 0 END), 0.00)) <= 0 THEN 'Settled'
    WHEN COALESCE(SUM(CASE WHEN pay.payment_status = 'Paid' THEN pay.amount ELSE 0 END), 0.00) > 0 THEN 'Partially Paid'
    ELSE 'Unpaid'
  END AS settlement_status
FROM project_assignments pa
JOIN projects p ON p.project_id = pa.project_id
JOIN clients c ON c.client_id = p.client_id
JOIN freelancers f ON f.freelancer_id = pa.freelancer_id
LEFT JOIN payments pay ON pay.assignment_id = pa.assignment_id
GROUP BY p.project_id, p.title, p.status, c.organization_name, pa.assignment_id, f.full_name, pa.agreed_amount;

CREATE VIEW vw_ai_category_analytics AS
SELECT
  cat.category_id,
  cat.category_name,
  cat.slug,
  (SELECT COUNT(*) FROM projects p WHERE p.category_id = cat.category_id) AS total_projects,
  (SELECT COUNT(*) FROM ai_services s WHERE s.category_id = cat.category_id AND s.is_active = 1) AS total_services,
  COALESCE((SELECT ROUND(AVG((p2.budget_min + p2.budget_max) / 2.0), 2) FROM projects p2 WHERE p2.category_id = cat.category_id), 0.00) AS avg_project_budget,
  COALESCE((
    SELECT SUM(pay.amount)
    FROM payments pay
    JOIN project_assignments pa ON pa.assignment_id = pay.assignment_id
    JOIN projects p3 ON p3.project_id = pa.project_id
    WHERE p3.category_id = cat.category_id AND pay.payment_status = 'Paid'
  ), 0.00) AS gross_revenue,
  COALESCE((
    SELECT SUM(pay.platform_fee)
    FROM payments pay
    JOIN project_assignments pa ON pa.assignment_id = pay.assignment_id
    JOIN projects p4 ON p4.project_id = pa.project_id
    WHERE p4.category_id = cat.category_id AND pay.payment_status = 'Paid'
  ), 0.00) AS platform_fee_revenue
FROM ai_categories cat;

-- ============================================================================
-- TRIGGERS (Mirroring MySQL Triggers)
-- ============================================================================
CREATE TRIGGER trg_assignment_after_insert
AFTER INSERT ON project_assignments
FOR EACH ROW
BEGIN
  UPDATE projects
     SET status = 'In Progress'
   WHERE project_id = NEW.project_id
     AND status = 'Open';
END;

CREATE TRIGGER trg_payment_after_insert_calc
AFTER INSERT ON payments
FOR EACH ROW
WHEN NEW.platform_fee = 0.00
BEGIN
  UPDATE payments
     SET platform_fee = ROUND(NEW.amount * (CASE WHEN NEW.amount >= 5000 THEN 0.08 ELSE 0.10 END), 2),
         net_amount = ROUND(NEW.amount - ROUND(NEW.amount * (CASE WHEN NEW.amount >= 5000 THEN 0.08 ELSE 0.10 END), 2), 2),
         paid_at = CASE WHEN NEW.payment_status = 'Paid' AND NEW.paid_at IS NULL THEN datetime('now') ELSE NEW.paid_at END
   WHERE payment_id = NEW.payment_id;
END;

CREATE TRIGGER trg_payment_after_insert_complete
AFTER INSERT ON payments
FOR EACH ROW
WHEN NEW.payment_status = 'Paid'
BEGIN
  UPDATE project_assignments
     SET assignment_status = 'Completed',
         completed_at = COALESCE(completed_at, datetime('now'))
   WHERE assignment_id = NEW.assignment_id
     AND progress_percent = 100
     AND assignment_status <> 'Completed'
     AND (agreed_amount - COALESCE((SELECT SUM(amount) FROM payments WHERE assignment_id = NEW.assignment_id AND payment_status = 'Paid'), 0)) <= 0;

  UPDATE projects
     SET status = 'Completed'
   WHERE project_id = (SELECT project_id FROM project_assignments WHERE assignment_id = NEW.assignment_id)
     AND EXISTS (SELECT 1 FROM project_assignments WHERE assignment_id = NEW.assignment_id AND assignment_status = 'Completed');
END;

CREATE TRIGGER trg_review_after_insert
AFTER INSERT ON reviews
FOR EACH ROW
WHEN NEW.reviewer_role = 'Client'
BEGIN
  UPDATE freelancers
     SET avg_rating = COALESCE((
           SELECT ROUND(AVG(r.rating), 2)
           FROM reviews r
           JOIN project_assignments pa ON pa.assignment_id = r.assignment_id
           WHERE pa.freelancer_id = freelancers.freelancer_id AND r.reviewer_role = 'Client'
         ), 0.00),
         total_reviews = (
           SELECT COUNT(*)
           FROM reviews r
           JOIN project_assignments pa ON pa.assignment_id = r.assignment_id
           WHERE pa.freelancer_id = freelancers.freelancer_id AND r.reviewer_role = 'Client'
         )
   WHERE freelancer_id = (SELECT freelancer_id FROM project_assignments WHERE assignment_id = NEW.assignment_id);
END;

-- ============================================================================
-- SEED DATA (10-30 rows per table)
-- ============================================================================
INSERT INTO staff_users (staff_id, full_name, email, staff_role, department, is_active) VALUES
(1, 'Nadia Thorne', 'nadia.thorne@nexora.ai', 'Admin', 'Trust & Safety', 1),
(2, 'Marcus Vance', 'marcus.vance@nexora.ai', 'Admin', 'Platform Operations', 1),
(3, 'Priya Nair', 'priya.nair@nexora.ai', 'Admin', 'Dispute Resolution', 1),
(4, 'Lucas Meyer', 'lucas.meyer@nexora.ai', 'Admin', 'Account Verification', 1),
(5, 'Hannah Brooks', 'hannah.brooks@nexora.ai', 'Admin', 'Payments & Compliance', 1),
(6, 'Devon Carter', 'devon.carter@nexora.ai', 'Admin', 'Catalog & Taxonomy', 1),
(7, 'Elena Rostova', 'elena.rostova@nexora.ai', 'Manager', 'Marketplace Strategy', 1),
(8, 'Kenji Takahashi', 'kenji.takahashi@nexora.ai', 'Manager', 'Revenue Analytics', 1),
(9, 'Claire Beaumont', 'claire.beaumont@nexora.ai', 'Manager', 'Enterprise Growth', 1),
(10, 'Tariq Al-Mansoor', 'tariq.mansoor@nexora.ai', 'Manager', 'AI Quality Assurance', 1);

INSERT INTO ai_categories (category_id, category_name, slug, description, is_active) VALUES
(1, 'AI App Development', 'ai-app-development', 'End-to-end web and mobile applications powered by foundation models and inference APIs.', 1),
(2, 'Custom AI Models', 'custom-ai-models', 'Domain-specific fine-tuning, bespoke model architectures, and weight optimization.', 1),
(3, 'Generative AI', 'generative-ai', 'Text, image, audio, and multimodal generative pipelines for creative and commercial use.', 1),
(4, 'Data & AI Solutions', 'data-ai-solutions', 'Predictive analytics, forecasting pipelines, feature engineering, and tabular ML.', 1),
(5, 'AI Integration & Automation', 'ai-integration-automation', 'Agentic workflows, RAG knowledge bases, CRM bots, and enterprise API orchestration.', 1),
(6, 'AI Consulting & Strategy', 'ai-consulting-strategy', 'Architecture audits, model evaluation frameworks, and responsible AI governance.', 1),
(7, 'Computer Vision', 'computer-vision', 'Object detection, segmentation, OCR, visual inspection, and video analytics.', 1),
(8, 'Natural Language Processing', 'natural-language-processing', 'Information extraction, semantic search, entity recognition, and summarization.', 1),
(9, 'MLOps & Deployment', 'mlops-deployment', 'Containerized GPU serving, CI/CD for models, latency tuning, and observability.', 1),
(10, 'Speech & Audio AI', 'speech-audio-ai', 'Speech-to-text transcription, voice synthesis, diarization, and real-time audio AI.', 1);

INSERT INTO ai_skills (skill_id, category_id, skill_name, description) VALUES
(1, 5, 'RAG & Vector Databases', 'Retrieval-Augmented Generation using pgvector, Pinecone, Qdrant, or Weaviate.'),
(2, 2, 'LLM Fine-Tuning (LoRA/QLoRA)', 'Parameter-efficient fine-tuning of open-weight language models.'),
(3, 1, 'PyTorch', 'Deep learning model authoring, training loops, and custom layers in PyTorch.'),
(4, 5, 'Agentic Workflows & LangGraph', 'Multi-step tool-using AI agents with deterministic guardrails.'),
(5, 7, 'YOLOv8 & Object Detection', 'Real-time bounding box detection, tracking, and edge vision deployment.'),
(6, 8, 'Transformer NLP & HuggingFace', 'Token classification, semantic embeddings, and transformer fine-tuning.'),
(7, 4, 'Time-Series Forecasting', 'Demand, churn, and financial forecasting with Prophet, XGBoost, and TFT.'),
(8, 3, 'Generative Image Pipelines', 'ComfyUI, ControlNet, Diffusion fine-tuning, and automated creative asset flows.'),
(9, 9, 'MLOps & Kubernetes Serving', 'vLLM, Triton Inference Server, Docker, and automated model monitoring.'),
(10, 1, 'FastAPI AI Backends', 'High-concurrency streaming APIs for LLM and ML microservices.'),
(11, 10, 'Whisper & Speech Diarization', 'Multilingual ASR transcription and speaker-attributed audio pipelines.'),
(12, 4, 'Data Pipelines & Feature Stores', 'ETL orchestration, Spark/dbt feature pipelines, and vector indexing.'),
(13, 6, 'LLM Evaluation & Red Teaming', 'Automated benchmark harnesses, hallucination metrics, and safety audits.'),
(14, 7, 'Document OCR & Layout AI', 'Multimodal document parsing for invoices, contracts, and technical PDFs.'),
(15, 8, 'Semantic Search & Reranking', 'Hybrid BM25 + dense vector retrieval with cross-encoder rerankers.'),
(16, 6, 'AI Governance & Compliance', 'EU AI Act readiness, PII redaction pipelines, and audit trails.');

INSERT INTO freelancers (freelancer_id, full_name, email, headline, bio, country, hourly_rate, availability_status, avg_rating, total_reviews, verified, account_status) VALUES
(1, 'Elara Voss', 'elara.voss@nexora-talent.ai', 'Generative AI Specialist', 'Architects production RAG assistants, multimodal workflows, and fine-tuned LLM systems for creative studios and SaaS teams.', 'Germany', 125.00, 'Available', 5.00, 2, 1, 'Active'),
(2, 'Mateo Riyaz', 'mateo.riyaz@nexora-talent.ai', 'AI App Developer', 'Full-stack AI engineer building low-latency FastAPI and React applications powered by streaming LLM and agentic backends.', 'Spain', 110.00, 'Available', 0.00, 0, 1, 'Active'),
(3, 'Jin Park', 'jin.park@nexora-talent.ai', 'AI Automation Expert', 'Designs autonomous multi-agent pipelines, enterprise workflow orchestration, and custom tool integrations.', 'South Korea', 120.00, 'Busy', 5.00, 1, 1, 'Active'),
(4, 'Theo Marin', 'theo.marin@nexora-talent.ai', 'AI/ML Engineer', 'Computer vision and custom model engineer specializing in PyTorch, YOLOv8, and optimized GPU inference.', 'France', 115.00, 'Available', 5.00, 1, 1, 'Active'),
(5, 'Amina Patel', 'amina.patel@nexora-talent.ai', 'NLP & Search Architect', 'Builds domain-tuned semantic search engines, clinical/legal summarization tools, and cross-encoder reranking pipelines.', 'United Kingdom', 130.00, 'Available', 0.00, 0, 1, 'Active'),
(6, 'Soren Lindqvist', 'soren.lindqvist@nexora-talent.ai', 'MLOps & Infrastructure Lead', 'Productionizes large language and vision models on Kubernetes, vLLM, and autoscaling GPU clusters.', 'Sweden', 140.00, 'Available', 4.00, 1, 1, 'Active'),
(7, 'Camila Duarte', 'camila.duarte@nexora-talent.ai', 'Predictive Analytics Scientist', 'Time-series forecasting, customer lifetime value modeling, and feature store architecture for retail and fintech.', 'Brazil', 95.00, 'Available', 4.00, 1, 1, 'Active'),
(8, 'Liam OConnor', 'liam.oconnor@nexora-talent.ai', 'Document & OCR AI Engineer', 'Extracts structured schemas from complex PDFs, engineering drawings, and multi-language financial statements.', 'Ireland', 105.00, 'Busy', 0.00, 0, 1, 'Active'),
(9, 'Yuki Tanaka', 'yuki.tanaka@nexora-talent.ai', 'Speech & Multimodal Engineer', 'Real-time voice AI, Whisper ASR tuning, speaker diarization, and low-latency conversational audio agents.', 'Japan', 118.00, 'Available', 5.00, 1, 1, 'Active'),
(10, 'Nadia Haddad', 'nadia.haddad@nexora-talent.ai', 'AI Governance & Eval Advisor', 'Designs automated LLM evaluation suites, bias audits, and PII-safe deployment architectures.', 'Canada', 135.00, 'Available', 5.00, 1, 1, 'Active'),
(11, 'Rohan Deshmukh', 'rohan.deshmukh@nexora-talent.ai', 'Diffusion & Creative AI Engineer', 'Custom ControlNet and ComfyUI generative pipelines for e-commerce product photography and brand consistency.', 'India', 88.00, 'Available', 0.00, 0, 1, 'Active'),
(12, 'Zoe Alvarez', 'zoe.alvarez@nexora-talent.ai', 'Applied ML & Data Engineer', 'End-to-end ETL, vector database indexing, and anomaly detection systems for high-throughput telemetry.', 'United States', 112.00, 'Unavailable', 0.00, 0, 0, 'Active');

INSERT INTO freelancer_skills (freelancer_id, skill_id, proficiency_level, years_experience) VALUES
(1, 1, 'Expert', 4), (1, 2, 'Expert', 4), (1, 4, 'Advanced', 3),
(2, 10, 'Expert', 5), (2, 1, 'Advanced', 3), (2, 4, 'Advanced', 3),
(3, 4, 'Expert', 4), (3, 1, 'Expert', 4), (3, 12, 'Advanced', 5),
(4, 3, 'Expert', 6), (4, 5, 'Expert', 5), (4, 9, 'Advanced', 4),
(5, 6, 'Expert', 6), (5, 15, 'Expert', 5), (5, 1, 'Advanced', 3),
(6, 9, 'Expert', 6), (6, 10, 'Expert', 5), (6, 3, 'Advanced', 4),
(7, 7, 'Expert', 5), (7, 12, 'Expert', 6),
(8, 14, 'Expert', 5), (8, 6, 'Advanced', 4),
(9, 11, 'Expert', 4), (9, 10, 'Advanced', 3),
(10, 13, 'Expert', 4), (10, 16, 'Expert', 5),
(11, 8, 'Expert', 4), (11, 3, 'Advanced', 3),
(12, 12, 'Expert', 5), (12, 7, 'Advanced', 3);

INSERT INTO ai_services (service_id, freelancer_id, category_id, service_title, description, base_price, delivery_days, is_active) VALUES
(1, 1, 5, 'Custom Enterprise RAG Assistant', 'Design and deploy a grounded retrieval assistant over your internal docs with citations and guardrails.', 3800.00, 21, 1),
(2, 1, 2, 'Domain LLM Fine-Tuning Sprint', 'Curate training pairs, run LoRA fine-tuning, and benchmark against base models.', 4500.00, 24, 1),
(3, 2, 1, 'Full-Stack AI Web App MVP', 'Production React + FastAPI web app with streaming inference, auth, and prompt telemetry.', 4200.00, 28, 1),
(4, 3, 5, 'Autonomous Content & CRM Workflow', 'Multi-agent automation connecting Slack, Notion, and CRM with human-in-the-loop approvals.', 2800.00, 14, 1),
(5, 4, 7, 'Custom Vision Detection Model', 'Labeling audit, YOLOv8/PyTorch training, and ONNX edge export for industrial or retail inspection.', 3900.00, 21, 1),
(6, 5, 8, 'Hybrid Semantic Search Engine', 'Dense + lexical retrieval with cross-encoder reranking for technical and legal corpora.', 3600.00, 18, 1),
(7, 6, 9, 'vLLM GPU Cluster Deployment', 'Autoscaling Kubernetes inference setup with Prometheus metrics and latency optimization.', 3400.00, 14, 1),
(8, 7, 4, 'Demand & Revenue Forecasting Pipeline', 'Automated feature pipeline and multi-horizon forecasting dashboard in Python.', 2900.00, 16, 1),
(9, 8, 7, 'Intelligent Invoice & PDF Extractor', 'Multimodal OCR and schema validation pipeline with confidence scoring.', 2500.00, 14, 1),
(10, 9, 10, 'Multilingual Whisper Audio Pipeline', 'Batch and streaming transcription with speaker diarization and summary generation.', 2700.00, 15, 1),
(11, 10, 6, 'LLM Evaluation & Safety Audit', 'Comprehensive red-teaming harness, faithfulness scoring, and EU AI Act readiness report.', 2400.00, 10, 1),
(12, 11, 3, 'E-Commerce Generative Studio Pipeline', 'Brand-consistent product staging and background generation using ControlNet workflows.', 2100.00, 12, 1);

INSERT INTO clients (client_id, organization_name, contact_name, email, industry, country, client_type, account_status) VALUES
(1, 'Lumen Studio', 'Clara Sterling', 'clara@lumenstudio.io', 'Creative Technology', 'United States', 'Agency', 'Active'),
(2, 'Arcfield', 'Daniel Cho', 'dcho@arcfield.co', 'E-Commerce & Retail', 'United Kingdom', 'Startup', 'Active'),
(3, 'Vellum Labs', 'Dr. Hannah Weiss', 'hweiss@vellumlabs.ai', 'Biotech & Research', 'Germany', 'Research Lab', 'Active'),
(4, 'Playmode', 'Julian Mercer', 'julian@playmode.fm', 'Interactive Media', 'Canada', 'Startup', 'Active'),
(5, 'Orbara', 'Mei Lin', 'mei.lin@orbara.com', 'Supply Chain & Logistics', 'Singapore', 'Enterprise', 'Active'),
(6, 'NordicGrid Energy', 'Anders Holm', 'anders@nordicgrid.se', 'Clean Energy', 'Sweden', 'Enterprise', 'Active'),
(7, 'FinPulse Analytics', 'Rachel Green', 'rachel@finpulse.io', 'Fintech', 'United States', 'SMB', 'Active'),
(8, 'MedScribe Health', 'Dr. Samuel Osei', 'sosei@medscribe.org', 'Healthcare Tech', 'United Kingdom', 'Startup', 'Active'),
(9, 'Kinetix Robotics', 'Kenzo Sato', 'ksato@kinetix.jp', 'Manufacturing', 'Japan', 'Enterprise', 'Active'),
(10, 'Atelier Noir', 'Sophie Laurent', 'sophie@ateliernoir.fr', 'Luxury Fashion', 'France', 'SMB', 'Active'),
(11, 'CivicData Institute', 'Omar Farooq', 'omar.farooq@civicdata.org', 'Public Sector Research', 'Netherlands', 'Research Lab', 'Active'),
(12, 'Veridian Legal', 'Arthur Pendelton', 'arthur@veridianlegal.co.uk', 'Legal Services', 'United Kingdom', 'Enterprise', 'Active');

INSERT INTO projects (project_id, client_id, category_id, title, description, budget_min, budget_max, deadline_date, estimated_weeks, status) VALUES
(1, 1, 5, 'Build a Custom AI Assistant for a Creative Studio', 'Internal knowledge assistant indexing pitch decks, brand guidelines, and past creative briefs using RAG with source citations.', 3500.00, 6000.00, '2027-02-15', 4, 'Open'),
(2, 2, 3, 'Generative Image Pipeline for an E-commerce Brand', 'Automated lifestyle product scene generation preserving SKU geometry and brand lighting standards.', 1500.00, 3000.00, '2027-01-28', 3, 'Open'),
(3, 3, 8, 'AI-Powered Research & Summary Tool (Web App)', 'Web workspace allowing researchers to upload technical PDFs, extract claims, and compare findings across papers.', 4000.00, 8000.00, '2027-03-01', 6, 'Open'),
(4, 6, 4, 'Grid Load & Solar Output Forecasting Engine', 'Multi-horizon hourly forecasting pipeline integrating weather feeds and regional sensor telemetry.', 3200.00, 5500.00, '2027-02-20', 5, 'Open'),
(5, 4, 1, 'AI App for Creative Ideas', 'Interactive brainstorming canvas with voice notes, semantic clustering, and real-time AI moodboard prompts.', 3800.00, 5200.00, '2027-02-02', 4, 'In Progress'),
(6, 5, 4, 'Data Pipeline & AI Tagging', 'Automated logistics SKU categorization and anomaly tagging pipeline processing 200k daily shipment events.', 2800.00, 4200.00, '2027-02-08', 3, 'In Progress'),
(7, 1, 5, 'Content Generation Workflow', 'Multi-step editorial assistant drafting campaign briefs and social variations with brand-tone verification.', 3200.00, 4500.00, '2027-02-12', 4, 'In Progress'),
(8, 2, 7, 'Model Fine-Tuning (Vision)', 'Fine-tune a visual defect and product-tag classifier across 45,000 catalog images with ONNX export.', 3000.00, 4600.00, '2027-02-18', 4, 'In Progress'),
(9, 8, 10, 'Clinical Voice Note Transcription & Coding', 'HIPAA-conscious Whisper diarization pipeline mapping consultation audio into structured SOAP notes.', 4200.00, 5800.00, '2027-01-15', 5, 'Under Review'),
(10, 12, 6, 'Contract Review LLM Safety & Eval Harness', 'Automated benchmark suite measuring clause extraction accuracy and hallucination rate before rollout.', 2200.00, 3400.00, '2027-01-20', 2, 'Under Review'),
(11, 1, 5, 'AI Integration for Creative Workflow', 'Connected Figma, Notion, and Slack with an approval-gated RAG assistant for studio producers.', 3600.00, 4400.00, '2026-11-25', 4, 'Completed'),
(12, 2, 5, 'Automate Content Creation with AI', 'Automated catalog copy generation and SEO attribute enrichment integrated directly into Shopify.', 2000.00, 2600.00, '2026-11-10', 3, 'Completed'),
(13, 3, 7, 'Custom Vision Model for Product Tags', 'Trained and quantized a multi-label vision model for lab sample vial classification.', 3200.00, 4000.00, '2026-10-30', 4, 'Completed'),
(14, 7, 9, 'Legacy Fraud Model Container Migration', 'Migrate legacy scikit-learn scoring service to autoscaling Kubernetes cluster.', 2400.00, 3500.00, '2026-11-05', 3, 'Cancelled');

INSERT INTO project_requirements (project_id, skill_id, requirement_title, requirement_detail, priority) VALUES
(1, 1, 'Vector Index & Hybrid Retrieval', 'Index 15,000+ studio PDFs and slide decks with metadata filtering by client and year.', 'Must Have'),
(1, 4, 'Citation & Slack Integration', 'Return clickable page citations and expose a Slack slash-command endpoint.', 'Must Have'),
(2, 8, 'Product Geometry Preservation', 'Use ControlNet depth/canny conditioning so SKU proportions remain exact.', 'Must Have'),
(2, 3, 'Batch Rendering API', 'Expose REST endpoint generating 4 studio lighting variations per SKU.', 'Nice to Have'),
(3, 6, 'Scientific Claim Extraction', 'Parse multi-column PDFs and extract methodology, sample size, and conclusions.', 'Must Have'),
(3, 15, 'Cross-Paper Semantic Search', 'Hybrid dense + BM25 search with reranking across uploaded collections.', 'Must Have'),
(4, 7, '48-Hour Horizon Forecasting', 'Deliver quantile forecasts (P10/P50/P90) updated every 60 minutes.', 'Must Have'),
(4, 12, 'Automated Feature Pipeline', 'Ingest weather API and smart-meter telemetry with schema validation.', 'Must Have'),
(5, 10, 'Streaming FastAPI Backend', 'Sub-300ms first-token streaming via SSE with session persistence.', 'Must Have'),
(5, 1, 'Semantic Idea Clustering', 'Embed notes and group related concepts dynamically on canvas.', 'Nice to Have'),
(6, 12, '200k Daily Event Throughput', 'Process daily shipment feeds with idempotent retries and dead-letter logging.', 'Must Have'),
(6, 6, 'Zero-Shot & Fine-Tuned Tagging', 'Classify customs descriptions into 120 HS-code buckets at >=93% F1.', 'Must Have'),
(7, 4, 'Human-in-the-Loop Gate', 'Pause workflow at draft stage for producer approval before publishing.', 'Must Have'),
(7, 1, 'Brand Style Memory', 'Retrieve approved tone examples dynamically per client brand.', 'Must Have'),
(8, 5, 'Catalog Attribute Classifier', 'Achieve >=95% top-1 accuracy across 38 apparel and hardware categories.', 'Must Have'),
(8, 9, 'ONNX & TensorRT Export', 'Package inference container achieving <35ms per image on T4 GPU.', 'Nice to Have'),
(9, 11, 'Speaker Diarization', 'Separate clinician and patient turns with >=94% word accuracy.', 'Must Have'),
(10, 13, 'Golden Evaluation Dataset', 'Curate 250 adversarial and standard clause test cases with automated CI scoring.', 'Must Have'),
(11, 4, 'Multi-Tool Orchestration', 'Connect Notion, Slack, and Google Drive webhooks securely.', 'Must Have'),
(11, 1, 'Permission-Aware Retrieval', 'Respect folder-level access controls during vector search.', 'Must Have'),
(12, 4, 'Shopify Webhook Sync', 'Auto-generate localized product titles and alt text upon SKU creation.', 'Must Have'),
(13, 3, 'Multi-Label PyTorch Training', 'Handle class imbalance via focal loss and synthetic augmentation.', 'Must Have'),
(14, 9, 'Kubernetes Helm Chart', 'Blue-green deployment manifests with Prometheus latency alerts.', 'Must Have'),
(14, 10, 'API Compatibility Layer', 'Preserve legacy JSON payload contract during cutover.', 'Nice to Have');

INSERT INTO proposals (proposal_id, project_id, freelancer_id, bid_amount, estimated_days, cover_letter, status) VALUES
(1, 1, 1, 4800.00, 25, 'I have built citation-backed RAG workspaces for three design studios using pgvector and LangGraph. Ready to start immediately.', 'Shortlisted'),
(2, 1, 5, 5400.00, 28, 'Proposing a hybrid BM25 + dense reranked pipeline with strict document-level ACL filtering.', 'Pending'),
(3, 1, 2, 4300.00, 24, 'Full-stack FastAPI + React studio assistant with Slack bot integration included.', 'Pending'),
(4, 2, 11, 2400.00, 18, 'Specialized ControlNet + ComfyUI product staging workflow preserving exact SKU geometry.', 'Shortlisted'),
(5, 2, 4, 2800.00, 20, 'Custom diffusion pipeline with automated lighting presets and QA checks.', 'Pending'),
(6, 3, 5, 6200.00, 38, 'Deep experience in scientific NLP, layout-aware PDF parsing, and citation verification.', 'Pending'),
(7, 4, 7, 4400.00, 30, 'Temporal Fusion Transformer + LightGBM ensemble for hourly solar and load forecasting.', 'Pending'),
(8, 5, 1, 4500.00, 26, 'Interactive streaming FastAPI + vector clustering canvas tailored for Playmode.', 'Accepted'),
(9, 5, 2, 4900.00, 28, 'Can deliver full-stack web workspace with real-time collaborative canvas.', 'Rejected'),
(10, 6, 7, 3600.00, 21, 'High-throughput Python ETL + transformer SKU classifier with drift alerts.', 'Accepted'),
(11, 7, 3, 4000.00, 24, 'Approval-gated multi-agent editorial pipeline built with LangGraph.', 'Accepted'),
(12, 8, 4, 3800.00, 25, 'PyTorch + ONNX Runtime vision fine-tuning pipeline benchmarked on T4 GPUs.', 'Accepted'),
(13, 9, 9, 5100.00, 32, 'WhisperX diarization + structured clinical JSON extraction pipeline.', 'Accepted'),
(14, 10, 10, 2900.00, 14, 'Automated red-teaming and RAGAS/deep-eval CI harness for legal contracts.', 'Accepted'),
(15, 11, 1, 4000.00, 24, 'End-to-end creative studio workflow connecting Notion, Slack, and vector memory.', 'Accepted'),
(16, 12, 3, 2200.00, 18, 'Automated content generation workflow with Shopify API integration.', 'Accepted');

INSERT INTO project_assignments (assignment_id, project_id, freelancer_id, proposal_id, agreed_amount, progress_percent, assignment_status, start_date, due_date, completed_at) VALUES
(1, 5, 1, 8, 4500.00, 78, 'Active', '2026-11-20', '2027-02-02', NULL),
(2, 6, 7, 10, 3600.00, 46, 'Active', '2026-11-25', '2027-02-08', NULL),
(3, 7, 3, 11, 4000.00, 60, 'Active', '2026-11-28', '2027-02-12', NULL),
(4, 8, 4, 12, 3800.00, 32, 'Active', '2026-12-01', '2027-02-18', NULL),
(5, 9, 9, 13, 5100.00, 95, 'Under Review', '2026-11-05', '2027-01-15', NULL),
(6, 10, 10, 14, 2900.00, 100, 'Under Review', '2026-11-18', '2027-01-20', NULL),
(7, 11, 1, 15, 4000.00, 100, 'Completed', '2026-10-10', '2026-11-25', '2026-11-23 16:30:00'),
(8, 12, 3, 16, 2200.00, 100, 'Completed', '2026-10-05', '2026-11-10', '2026-11-08 11:15:00'),
(9, 13, 4, NULL, 3500.00, 100, 'Completed', '2026-09-20', '2026-10-30', '2026-10-28 18:00:00'),
(10, 14, 6, NULL, 3000.00, 25, 'Cancelled', '2026-10-12', '2026-11-05', NULL);

INSERT INTO payments (payment_id, assignment_id, milestone_label, amount, platform_fee, net_amount, payment_method, payment_status, transaction_ref, paid_at) VALUES
(1, 1, 'Milestone 1 — Architecture & Vector Store', 2250.00, 225.00, 2025.00, 'Escrow', 'Paid', 'TXN-NX-20261122-001', '2026-11-22 10:00:00'),
(2, 1, 'Milestone 2 — Final Canvas Delivery', 2250.00, 225.00, 2025.00, 'Escrow', 'Pending', 'TXN-NX-20261205-002', NULL),
(3, 2, 'Milestone 1 — ETL Ingestion Setup', 1800.00, 180.00, 1620.00, 'Bank Transfer', 'Paid', 'TXN-NX-20261127-003', '2026-11-27 14:20:00'),
(4, 3, 'Milestone 1 — Agent Graph Prototype', 2000.00, 200.00, 1800.00, 'Card', 'Paid', 'TXN-NX-20261130-004', '2026-11-30 09:45:00'),
(5, 4, 'Milestone 1 — Dataset Audit & Baseline', 1900.00, 190.00, 1710.00, 'Escrow', 'Paid', 'TXN-NX-20261203-005', '2026-12-03 15:10:00'),
(6, 5, 'Milestone 1 — Diarization Engine', 2550.00, 255.00, 2295.00, 'Wire', 'Paid', 'TXN-NX-20261115-006', '2026-11-15 11:00:00'),
(7, 5, 'Milestone 2 — SOAP Note Mapping', 2550.00, 255.00, 2295.00, 'Wire', 'Partial', 'TXN-NX-20261204-007', NULL),
(8, 6, 'Full Contract Escrow Deposit', 2900.00, 290.00, 2610.00, 'Escrow', 'Pending', 'TXN-NX-20261119-008', NULL),
(9, 7, 'Milestone 1 — Workspace Integration', 2000.00, 200.00, 1800.00, 'Card', 'Paid', 'TXN-NX-20261025-009', '2026-10-25 13:00:00'),
(10, 7, 'Milestone 2 — Production Handover', 2000.00, 200.00, 1800.00, 'Card', 'Paid', 'TXN-NX-20261124-010', '2026-11-24 17:10:00'),
(11, 8, 'Full Payment — Content Workflow', 2200.00, 220.00, 1980.00, 'Escrow', 'Paid', 'TXN-NX-20261109-011', '2026-11-09 12:30:00'),
(12, 9, 'Milestone 1 — Vision Model Training', 1750.00, 175.00, 1575.00, 'Bank Transfer', 'Paid', 'TXN-NX-20261005-012', '2026-10-05 10:15:00'),
(13, 9, 'Milestone 2 — Quantized Model Delivery', 1750.00, 175.00, 1575.00, 'Bank Transfer', 'Paid', 'TXN-NX-20261029-013', '2026-10-29 16:40:00'),
(14, 10, 'Initial Retainer (Refunded on Cancel)', 1000.00, 100.00, 900.00, 'Escrow', 'Refunded', 'TXN-NX-20261015-014', '2026-10-15 09:00:00');

INSERT INTO reviews (review_id, assignment_id, reviewer_role, rating, comment) VALUES
(1, 7, 'Client', 5, 'Exceptional work — thoughtful, creative, and technically excellent. A true AI expert and a pleasure to collaborate with.'),
(2, 7, 'Freelancer', 5, 'Lumen Studio provided crystal-clear feedback and rapid producer testing throughout the sprint.'),
(3, 8, 'Client', 5, 'Jin automated our entire catalog workflow ahead of schedule and documented every prompt guardrail cleanly.'),
(4, 8, 'Freelancer', 5, 'Arcfield team was super responsive with Shopify staging credentials and test cases.'),
(5, 9, 'Client', 5, 'Theo delivered a compact vision model that beat our internal accuracy baseline by 6%.'),
(6, 9, 'Freelancer', 5, 'Vellum Labs supplied clean, well-labeled lab sample imagery and clear acceptance metrics.'),
(7, 1, 'Client', 5, 'Milestone 1 exceeded expectations — the vector clustering feels instant and intuitive.'),
(8, 2, 'Client', 4, 'Strong ETL pipeline progress; minor delay aligning customs taxonomy edge cases, resolved quickly.'),
(9, 5, 'Client', 5, 'Speaker diarization accuracy on noisy clinic recordings is remarkable.'),
(10, 6, 'Client', 5, 'Thorough evaluation suite that caught three subtle clause-hallucination patterns pre-launch.'),
(11, 3, 'Freelancer', 5, 'Great creative collaboration on the editorial approval UX.'),
(12, 10, 'Client', 4, 'Project scope was cancelled by mutual agreement due to internal infra freeze; smooth wrap-up.');

INSERT INTO disputes (dispute_id, assignment_id, raised_by_role, assigned_staff_id, subject, description, status, resolution_notes, resolved_at) VALUES
(1, 10, 'Client', 3, 'Legacy API compatibility scope change', 'Client requested cancellation after internal infra freeze mid-sprint.', 'Resolved', 'Mutual cancellation approved; milestone 1 deposit refunded via Escrow.', '2026-11-06 14:00:00'),
(2, 2, 'Client', 1, 'Taxonomy edge-case clarification', 'Clarification requested on 14 non-standard HS-code freight labels.', 'Resolved', 'Freelancer added mapping rule and updated unit tests; both parties signed off.', '2026-12-01 11:20:00'),
(3, 4, 'Freelancer', 3, 'Delayed GPU staging access', 'Waiting 4 days for client staging container credentials.', 'Resolved', 'Client provisioned T4 sandbox; due date extended by 4 days.', '2026-12-04 09:30:00'),
(4, 5, 'Client', 5, 'Partial invoice release verification', 'Milestone 2 wire transfer awaiting bank settlement confirmation.', 'Investigating', 'Compliance team verifying SWIFT reference with partner bank.', NULL),
(5, 6, 'Freelancer', 5, 'Escrow release pending final sign-off', 'All 250 test cases passed; awaiting client final sign-off.', 'Open', NULL, NULL),
(6, 1, 'Freelancer', 2, 'Additional audio format support request', 'Client asked to add FLAC uploads beyond original WAV spec.', 'Resolved', 'Confirmed as minor add-on within Milestone 2 scope.', '2026-11-29 16:45:00'),
(7, 3, 'Client', 4, 'Rate-limit spike during batch test', 'OpenAI/Anthropic rate limit triggered during 500-article load test.', 'Resolved', 'Added exponential backoff queue; verified in staging.', '2026-12-02 15:10:00'),
(8, 7, 'Client', 1, 'SSO token expiry configuration', 'Admin token TTL adjustment needed post-deployment.', 'Dismissed', 'Resolved via documentation walkthrough; no contract dispute.', '2026-11-25 10:00:00'),
(9, 8, 'Freelancer', 2, 'Shopify sandbox rate throttle', 'Staging store API throttle slowed bulk sync test.', 'Resolved', 'Batched GraphQL mutations to stay under Shopify burst cap.', '2026-11-03 17:00:00'),
(10, 9, 'Client', 6, 'Model license header clarification', 'Confirmed Apache-2.0 compatible weights used in final artifact.', 'Resolved', 'Bill of materials attached to final delivery archive.', '2026-10-29 12:00:00');
