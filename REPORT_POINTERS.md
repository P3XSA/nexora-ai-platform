# Deliverable 1 — Report Writing Pointers (Based on Nexora System)

Use these concrete pointers mapped directly to the implemented system in `database/` and `server/` when writing your PUSL2019 report.

---

## Section 1 — Design & Normalization

### 1.1 Case Study Introduction (Key Issues to Highlight)
Instead of copying the prompt, frame your solution around these concrete engineering problems solved by **Nexora**:
- **Multi-role workflow separation**: Four distinct actors (`Freelancers`, `Clients`, `Admin Staff`, `Managers`) interact with shared contracts without duplicating identity or role attributes.
- **Skill & requirement granularity**: AI projects require specific capabilities (e.g., *RAG*, *YOLOv8*, *Whisper*). Storing skills as comma-separated text would break search and matching; resolving them via junction tables enables indexed skill-based talent discovery (`sp_search_freelancers_by_skill`).
- **Contract lifecycle & financial integrity**: Enforcing one-active-assignment-per-project (`UNIQUE(project_id)` on `project_assignments`), atomic proposal acceptance + competing-bid rejection (`sp_assign_freelancer`), automated platform-fee calculation, and bidirectional reputation tracking.

### 1.2 ER / EER Diagram Entities & Cardinalities
Include all **14 tables** (or group `staff_users` & `disputes` clearly as governance entities):
- `clients` (1) —— posts —— (0..*) `projects`
- `ai_categories` (1) —— classifies —— (0..*) `projects`, `ai_skills`, `ai_services`
- `freelancers` (1..*) —— possesses —— (0..*) `ai_skills` via `freelancer_skills` (M:N with attributes `proficiency_level`, `years_experience`)
- `freelancers` (1) —— offers —— (0..*) `ai_services`
- `projects` (1) —— specifies —— (1..*) `project_requirements` (optional FK to `ai_skills`)
- `projects` (1) & `freelancers` (1) —— submit —— `proposals` (UNIQUE `(project_id, freelancer_id)`)
- `projects` (1) —— awarded to —— (0..1) `project_assignments` (1:1 optional from project, 1:N from `freelancers`, 0..1 from `proposals`)
- `project_assignments` (1) —— settled via —— (0..*) `payments`
- `project_assignments` (1) —— evaluated by —— (0..2) `reviews` (UNIQUE `(assignment_id, reviewer_role)`)
- `project_assignments` (1) —— escalated to —— (0..*) `disputes` —— handled by —— (0..1) `staff_users`

### 1.3 Key Design Assumptions
1. **Single Freelancer per Project Contract**: Each `projects` row can have at most one active `project_assignments` row (`UNIQUE(project_id)`), preventing double-awarding.
2. **One Proposal per Freelancer per Project**: Enforced via `UNIQUE(project_id, freelancer_id)` on `proposals`.
3. **Milestone-Based Payments**: An assignment can have multiple `payments` rows (e.g., Milestone 1, Milestone 2) whose sum is tracked against `agreed_amount` by `fn_get_assignment_outstanding_balance`.
4. **Tiered Platform Fee Snapshotting**: Nexora charges 10% on standard milestones (`< $5,000`) and 8% on enterprise milestones (`>= $5,000`). Storing `platform_fee` and `net_amount` on `payments` preserves historical fee rates even if future policy changes.
5. **Bidirectional Reviews**: Both Client and Freelancer can leave exactly one review per assignment (`UNIQUE(assignment_id, reviewer_role)`), while `freelancers.avg_rating` reflects only Client-to-Freelancer ratings.

### 1.4 Relational Mapping & Normalization up to 3NF
Walk through the steps clearly:
- **UNF -> 1NF**: Removed repeating groups (freelancer skills, project requirements, milestone payments, reviews) into dedicated tables (`freelancer_skills`, `project_requirements`, `payments`, `reviews`). Every column is atomic and every table has a single/composite PK.
- **1NF -> 2NF**: Checked composite-key tables (`freelancer_skills` with PK `(freelancer_id, skill_id)`). Confirmed `proficiency_level` and `years_experience` depend on the **full** composite key (not just `freelancer_id` or `skill_id`), eliminating partial dependencies.
- **2NF -> 3NF**: Eliminated transitive dependencies:
  - `category_name` and `slug` are stored in `ai_categories` instead of repeating in `ai_skills`, `ai_services`, and `projects`.
  - `organization_name` and `industry` stay in `clients`, referenced via `client_id` in `projects`.
  - `freelancer` details stay in `freelancers`, referenced via `freelancer_id`.
  - *Note on controlled denormalization*: Explain explicitly that `freelancers.avg_rating` and `total_reviews` are maintained synchronously by `trg_review_after_insert` for fast marketplace sorting, while `fn_get_freelancer_avg_rating()` provides the authoritative live calculation.

### 1.5 Data Dictionary
Copy exact column names, MySQL data types (`INT`, `VARCHAR`, `DECIMAL(10,2)`, `ENUM`, `TINYINT UNSIGNED`, `DATE`, `DATETIME`, `TIMESTAMP`), constraints (`PK`, `FK`, `UNIQUE`, `CHECK`, `NOT NULL`), and descriptions directly from `database/01_schema.sql`.

---

## Section 2 — Implementation & Sample Data (Screenshots)
1. **MySQL Workbench Import**: Open `database/nexora_full_mysql.sql` in MySQL Workbench and run it.
2. **DDL Screenshots**: Screenshot the `CREATE TABLE` statements from `01_schema.sql` (or Workbench execution log).
3. **Database Diagram**: In MySQL Workbench go to **Database -> Reverse Engineer...**, select `nexora_ai_platform`, and arrange the 14 tables cleanly to export/screenshot the EER Database Diagram.
4. **Sample Data Screenshots**: Run `SELECT * FROM <table>;` in MySQL Workbench for key tables (`freelancers`, `clients`, `ai_categories`, `ai_skills`, `ai_services`, `projects`, `proposals`, `project_assignments`, `payments`, `reviews`, `disputes`, `staff_users`) — every table already contains **10 to 30 rows**.

---

## Section 3 — Triggers, UDFs, Views & Stored Procedures
Document and screenshot execution of the objects in `database/03_programmability.sql`:

- **Triggers (5 implemented — minimum 2 required)**:
  1. `trg_assignment_after_insert`: Transitions `Open` project to `In Progress` on assignment.
  2. `trg_payment_before_insert`: Computes `platform_fee` (via `fn_calculate_platform_fee`) and `net_amount` before inserting a payment.
  3. `trg_payment_after_insert` & `trg_payment_after_update`: Auto-completes assignment & project when `progress_percent = 100` and `fn_get_assignment_outstanding_balance = 0.00`.
  4. `trg_review_after_insert`: Updates `freelancers.avg_rating` and `total_reviews` when a Client submits a review.
- **User Defined Functions (3 implemented — minimum 2 required)**:
  1. `fn_calculate_platform_fee(p_amount)` — Returns 8% (`>= $5,000`) or 10% (`< $5,000`).
  2. `fn_get_freelancer_avg_rating(p_freelancer_id)` — Live client rating average.
  3. `fn_get_assignment_outstanding_balance(p_assignment_id)` — Remaining unpaid contract balance.
- **Views (4 implemented — minimum 2 required)**:
  1. `vw_freelancer_project_summary`
  2. `vw_client_project_summary`
  3. `vw_project_payment_summary`
  4. `vw_ai_category_analytics`
- **Stored Procedures (5 implemented — minimum 2 required)**:
  1. `sp_create_project`
  2. `sp_assign_freelancer` (transactional accept + competing-bid rejection + assignment insert)
  3. `sp_record_payment`
  4. `sp_search_freelancers_by_skill`
  5. `sp_generate_revenue_report`

*Tip*: You can trigger these both in MySQL Workbench (`SELECT * FROM vw_project_payment_summary;`, `CALL sp_generate_revenue_report('2026-01-01', '2027-12-31');`) AND live in the Nexora web app's **Reports & SQL** tab!

---

## Section 4 — Critical Evaluation & Future Expansion
- **Strengths**: Strict 3NF relational integrity (`CHECK` constraints on budgets/ratings/progress, `UNIQUE` anti-duplicate-bid rules), transactional assignment workflow (`sp_assign_freelancer`), automated financial & rating triggers, and an intuitive editorial web UI supporting all 4 user roles.
- **Weaknesses / Limitations**: Uses a persona switcher for demonstration rather than full JWT/OAuth password authentication; milestone approvals do not yet store uploaded binary deliverable artifacts in cloud object storage; and project search relies on `LIKE` pattern matching rather than full-text/vector search.
- **Future Expansion**:
  - **Mobile Application Integration**: Expose the existing REST `/api/*` endpoints to a Flutter or React Native mobile client with push notifications for proposal/milestone updates.
  - **Online Payment Integration**: Replace manual transaction references with Stripe Connect / Escrow webhooks triggering `sp_record_payment`.
  - **Real-Time Communication**: Add WebSocket/Socket.IO project chat rooms tied to `assignment_id` for milestone feedback and dispute audit trails.
  - **AI Project Analytics**: Add predictive budget estimation and ML-based freelancer-to-project matching using embedding similarity over `ai_skills` and `project_requirements`.
  - **External AI Service Integrations**: Connect GitHub, Hugging Face, and cloud GPU telemetry APIs to verify model benchmarks and deliverable milestones automatically.
