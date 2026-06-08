# E-Waste Collection & Recycling Management System (DBMS)

A complete full-stack Database Management System built to log, manage, and analyze electronic waste collections and recycling activities. Featuring a modern, eco-friendly green theme, sidebar navigation, dynamic analytics reports, searchable and paginated tables, and full CRUD operations.

---

## 🌟 Key Features
1. **Interactive Dashboard**: Real-time high-level stats showing total contributors (users), collection facilities, total collected weight (kg), and total recycled weight (kg). Contains a timeline view of the most recent actions.
2. **User Management**: Add, search, edit, and delete contributors. View a personalized modal pop-up displaying a user's full historical contributions.
3. **Collection Centers**: Manage collection sites, addresses, and contacts.
4. **E-Waste Item Catalog**: Pre-register electronic types with standard category tags and unit weights (kg) for automatically calculating collection weights.
5. **Collections Ledger**: Log item drop-offs by link mapping users, centers, and items with custom quantities and dates.
6. **Recycling Logs**: Record processing runs linking item types, center facilities, recycling dates, and recycled weights.
7. **Reports & Analytics**: Graphical charts (using Chart.js) visualizing monthly collection vs recycling trends, collection percentage shares by center, and a leaderboard ranking top contributors.
8. **3NF Normalization**: Fully normalized schema (up to Third Normal Form) ensuring data consistency.

---

## 🛠️ Technology Stack
* **Frontend**: HTML5, CSS3, JavaScript (Vanilla SPA Architecture), Bootstrap 5 (for component templates and grids), Chart.js (for report graphs), and FontAwesome 6 icons.
* **Backend**: Node.js, Express.js.
* **Database**: MySQL.
* **Fallback (Review Mode)**: File-based JSON Database fallback (`data/db.json`) that seeds automatically so the app is instantly testable out-of-the-box without requiring a local MySQL connection.

---

## 📁 File Structure
```
/Users/pradyumnakh/Proj/
├── .env                 # Database credentials and port settings
├── .env.example         # Template for environment settings
├── DATABASE.md          # 3NF normalization, ER, and Relational Schema diagrams
├── db.js                # Database connection pool and mock-DB wrapper
├── package.json         # Node dependencies list and scripts
├── schema.sql           # MySQL DDL table structure and data inserts
├── server.js            # Node/Express app routes and static serving
├── data/
│   └── db.json          # Pre-seeded local fallback database file
└── public/              # Frontend static directory
    ├── index.html       # Single-Page App HTML markup
    ├── styles.css       # Green-themed custom CSS overrides
    └── app.js           # Client-side router, CRUD, and Chart controller
```

---

## 🚀 Getting Started

### Prerequisites
- [Node.js](https://nodejs.org/) (v16.x or later recommended)
- [MySQL](https://www.mysql.com/) server (Optional, the app runs in Fallback mode if MySQL is not present)

### 1. Installation
In your terminal, navigate to the workspace directory and install Node dependencies:
```bash
npm install
```

### 2. Environment Configuration
Create a `.env` file in the root directory (one has been pre-configured for you):
```ini
PORT=3000
DB_HOST=127.0.0.1
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=ewaste_db
DB_FALLBACK=true
```

### 3. Database Initialization (MySQL)
If you are running a MySQL server:
1. Open your MySQL client (CLI, phpMyAdmin, or MySQL Workbench).
2. Execute the DDL statements from the [schema.sql](file:///Users/pradyumnakh/Proj/schema.sql) file to create the `ewaste_db` database, structure the tables, and seed the starter data:
```bash
mysql -u root -p < schema.sql
```

### 4. Running the Application

* **Normal Startup**:
  ```bash
  npm start
  ```
* **Development (Auto-reload on code change)**:
  ```bash
  npm run dev
  ```

Once started, open your web browser and navigate to:
👉 **[http://localhost:3000](http://localhost:3000)**

---

## 💡 Fallback Demo Mode
If the server fails to connect to MySQL (e.g. database server not running or credentials incorrect) and `DB_FALLBACK=true` in `.env`, the system prints a warning to the console and automatically switches to **Demo Mode**. 
In this mode, all reads, writes, validation, search, pagination, and reports are fully functional using the local file `data/db.json`. Any updates you make (creating users, adding collection logs) will be saved to this local file!
