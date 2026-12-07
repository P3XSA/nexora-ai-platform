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


-- ============================================================================
-- Nexora — AI Projects and Services Freelancing Platform
-- File: 02_seed_data.sql
-- Meaningful Sample Dataset (>= 10 records per table)
-- ============================================================================

USE nexora_ai_platform;

-- 1. STAFF USERS (10 records: 6 Admins, 4 Managers)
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

-- 2. AI CATEGORIES (10 records)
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

-- 3. AI SKILLS (16 records)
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

-- 4. FREELANCERS (12 records)
INSERT INTO freelancers (freelancer_id, full_name, email, headline, bio, country, hourly_rate, availability_status, avg_rating, total_reviews, verified, account_status) VALUES
(1, 'Elara Voss', 'elara.voss@nexora-talent.ai', 'Generative AI Specialist', 'Architects production RAG assistants, multimodal workflows, and fine-tuned LLM systems for creative studios and SaaS teams.', 'Germany', 125.00, 'Available', 4.90, 2, 1, 'Active'),
(2, 'Mateo Riyaz', 'mateo.riyaz@nexora-talent.ai', 'AI App Developer', 'Full-stack AI engineer building low-latency FastAPI and React applications powered by streaming LLM and agentic backends.', 'Spain', 110.00, 'Available', 4.80, 1, 1, 'Active'),
(3, 'Jin Park', 'jin.park@nexora-talent.ai', 'AI Automation Expert', 'Designs autonomous multi-agent pipelines, enterprise workflow orchestration, and custom tool integrations.', 'South Korea', 120.00, 'Busy', 5.00, 1, 1, 'Active'),
(4, 'Theo Marin', 'theo.marin@nexora-talent.ai', 'AI/ML Engineer', 'Computer vision and custom model engineer specializing in PyTorch, YOLOv8, and optimized GPU inference.', 'France', 115.00, 'Available', 4.80, 1, 1, 'Active'),
(5, 'Amina Patel', 'amina.patel@nexora-talent.ai', 'NLP & Search Architect', 'Builds domain-tuned semantic search engines, clinical/legal summarization tools, and cross-encoder reranking pipelines.', 'United Kingdom', 130.00, 'Available', 5.00, 1, 1, 'Active'),
(6, 'Soren Lindqvist', 'soren.lindqvist@nexora-talent.ai', 'MLOps & Infrastructure Lead', 'Productionizes large language and vision models on Kubernetes, vLLM, and autoscaling GPU clusters.', 'Sweden', 140.00, 'Available', 4.70, 1, 1, 'Active'),
(7, 'Camila Duarte', 'camila.duarte@nexora-talent.ai', 'Predictive Analytics Scientist', 'Time-series forecasting, customer lifetime value modeling, and feature store architecture for retail and fintech.', 'Brazil', 95.00, 'Available', 4.50, 1, 1, 'Active'),
(8, 'Liam OConnor', 'liam.oconnor@nexora-talent.ai', 'Document & OCR AI Engineer', 'Extracts structured schemas from complex PDFs, engineering drawings, and multi-language financial statements.', 'Ireland', 105.00, 'Busy', 4.00, 1, 1, 'Active'),
(9, 'Yuki Tanaka', 'yuki.tanaka@nexora-talent.ai', 'Speech & Multimodal Engineer', 'Real-time voice AI, Whisper ASR tuning, speaker diarization, and low-latency conversational audio agents.', 'Japan', 118.00, 'Available', 0.00, 0, 1, 'Active'),
(10, 'Nadia Haddad', 'nadia.haddad@nexora-talent.ai', 'AI Governance & Eval Advisor', 'Designs automated LLM evaluation suites, bias audits, and PII-safe deployment architectures.', 'Canada', 135.00, 'Available', 0.00, 0, 1, 'Active'),
(11, 'Rohan Deshmukh', 'rohan.deshmukh@nexora-talent.ai', 'Diffusion & Creative AI Engineer', 'Custom ControlNet and ComfyUI generative pipelines for e-commerce product photography and brand consistency.', 'India', 88.00, 'Available', 0.00, 0, 1, 'Active'),
(12, 'Zoe Alvarez', 'zoe.alvarez@nexora-talent.ai', 'Applied ML & Data Engineer', 'End-to-end ETL, vector database indexing, and anomaly detection systems for high-throughput telemetry.', 'United States', 112.00, 'Unavailable', 0.00, 0, 0, 'Active');

-- 5. FREELANCER SKILLS (30 records)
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

-- 6. AI SERVICES (12 records)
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

-- 7. CLIENTS / ORGANIZATIONS (12 records)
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
(11, 'CivicData Institute', 'omar.farooq@civicdata.org', 'omar.farooq@civicdata.org', 'Public Sector Research', 'Netherlands', 'Research Lab', 'Active'),
(12, 'Veridian Legal', 'Arthur Pendelton', 'arthur@veridianlegal.co.uk', 'Legal Services', 'United Kingdom', 'Enterprise', 'Active');

-- Fix client 11 contact_name cleanly
UPDATE clients SET contact_name = 'Omar Farooq' WHERE client_id = 11;

-- 8. PROJECTS (14 records: 4 Open, 4 In Progress, 2 Under Review, 3 Completed, 1 Cancelled)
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

-- 9. PROJECT REQUIREMENTS (24 records)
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

-- 10. PROPOSALS (16 records)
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

-- 11. PROJECT ASSIGNMENTS (10 records matching Projects 5..14)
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

-- 12. PAYMENTS (14 records covering Paid, Pending, Partial, Refunded)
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

-- 13. REVIEWS (12 records: bidirectional Client <-> Freelancer reviews)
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

-- 14. DISPUTES (10 records managed by Administrative Staff)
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
