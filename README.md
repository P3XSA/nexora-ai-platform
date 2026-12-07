# Nexora — AI Projects and Services Freelancing Platform

A full-stack relational database system and editorial web application built for **PUSL2019 Assessment 1 (AI Projects and Services Freelancing Platform)**.

## Key Features
- **Four User Perspectives** (via live workspace Persona Switcher):
  - **Freelancers**: Maintain profiles and multi-valued AI skills, publish AI services, submit project proposals, track active assignments, inspect net earnings, and review clients.
  - **Clients / Organizations**: Maintain organization profiles, post AI projects with structured skill requirements, shortlist/accept proposals, record milestone payments, and rate freelancers.
  - **Administrative Staff**: Moderate freelancer/client accounts, manage AI categories & skills, and investigate/resolve contract disputes.
  - **Managers / Decision Makers**: Monitor platform KPIs, revenue/fee trends, category demand, and query live SQL Views & Stored Procedures.
- **Database Architecture (MySQL 8.0+ / 9.x Primary + Zero-Config SQLite Mirror)**:
  - **14 normalized tables (3NF)** with `PRIMARY KEY`, `FOREIGN KEY`, `UNIQUE`, and `CHECK` constraints (`database/01_schema.sql`).
  - **>= 10 meaningful sample records per table** (`database/02_seed_data.sql`).
  - **3 User Defined Functions**, **4 Views**, **5 Triggers**, and **5 Stored Procedures** (`database/03_programmability.sql`).
  - Single-file MySQL bundle (`database/nexora_full_mysql.sql`) ready for **MySQL Workbench** Reverse Engineering (Database Diagram) and CLI import.

---

## Quick Start (Zero-Config Local Run)
```bash
npm install
npm start
```
Open `http://localhost:3000`.
By default (`DB_MODE=auto`), if MySQL credentials are not yet configured in `.env`, the server automatically boots a local SQLite runtime mirror (`database/sqlite_mirror.sql`) with identical tables, views, triggers, and sample data so you can explore and test immediately.

---

## Connecting to MySQL 8.0+ / 9.7 (Recommended for Coursework Screenshots)

1. Copy `.env.example` to `.env` and set your MySQL password:
   ```env
   DB_MODE=mysql
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=your_actual_mysql_password
   DB_NAME=nexora_ai_platform
   ```
2. Initialize the full MySQL schema, >=10-row seed data, triggers, UDFs, views, and stored procedures:
   ```bash
   npm run db:init-mysql
   ```
   *(Alternatively, open `database/nexora_full_mysql.sql` in **MySQL Workbench** and execute the entire script.)*
3. Start the server:
   ```bash
   npm start
   ```
   The header/sidebar badge will show **MYSQL** as the active database engine, and the app will execute `CALL sp_create_project`, `CALL sp_assign_freelancer`, `CALL sp_record_payment`, `CALL sp_search_freelancers_by_skill`, `CALL sp_generate_revenue_report`, `fn_calculate_platform_fee`, and all 4 SQL Views directly on MySQL.

---

## Project Structure
```
nexora-ai-platform/
├── database/
│   ├── 01_schema.sql              # MySQL 3NF DDL + constraints + indexes
│   ├── 02_seed_data.sql           # >=10 sample records per table
│   ├── 03_programmability.sql     # 3 UDFs, 4 Views, 5 Triggers, 5 Stored Procedures
│   ├── nexora_full_mysql.sql      # Combined single-file MySQL script for Workbench/GitHub
│   └── sqlite_mirror.sql          # Zero-config local runtime mirror
├── server/
│   ├── index.js                   # Express server
│   ├── db.js                      # Dual-engine DB adapter (MySQL + SQLite)
│   ├── init-mysql.js              # Node script to import nexora_full_mysql.sql
│   └── routes/                    # REST API routes
├── public/                        # Simpler Nexora editorial frontend
├── REPORT_POINTERS.md             # Guide for writing Deliverable 1 Report
└── package.json
```
