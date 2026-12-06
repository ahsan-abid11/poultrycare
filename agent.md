CREATE TABLE inv_company (
    company_id    BIGINT GENERATED ALWAYS AS IDENTITY,
    company_code  VARCHAR(30)  NOT NULL,
    company_name  VARCHAR(150) NOT NULL,
    active        CHAR(1) NOT NULL DEFAULT 'Y',

    CONSTRAINT pk_inv_company
        PRIMARY KEY (company_id),

    CONSTRAINT uk_inv_company_code
        UNIQUE (company_code),

    CONSTRAINT ck_inv_company_active
        CHECK (active IN ('Y', 'N'))
);

CREATE TABLE inv_unit (
    unit_id            BIGINT GENERATED ALWAYS AS IDENTITY,
    unit_code          VARCHAR(10) NOT NULL,
    unit_name          VARCHAR(50) NOT NULL,

    base_unit_id       BIGINT,
    conversion_factor  NUMERIC(20,6) NOT NULL DEFAULT 1,

    active             CHAR(1) NOT NULL DEFAULT 'Y',

    CONSTRAINT pk_inv_unit
        PRIMARY KEY (unit_id),

    CONSTRAINT uk_inv_unit_code
        UNIQUE (unit_code),

    CONSTRAINT fk_inv_unit_base
        FOREIGN KEY (base_unit_id)
        REFERENCES inv_unit(unit_id),

    CONSTRAINT ck_inv_unit_factor
        CHECK (conversion_factor > 0),

    CONSTRAINT ck_inv_unit_active
        CHECK (active IN ('Y', 'N'))
);

CREATE TABLE inv_product (
    product_id       BIGINT GENERATED ALWAYS AS IDENTITY,
    product_code     VARCHAR(30)  NOT NULL,
    product_name     VARCHAR(150) NOT NULL,

    company_id       BIGINT NOT NULL,
    base_unit_id     BIGINT NOT NULL,

    purchase_price   NUMERIC(18,2),
    retail_price     NUMERIC(18,2),

    active           CHAR(1) NOT NULL DEFAULT 'Y',

    CONSTRAINT pk_inv_product
        PRIMARY KEY (product_id),

    CONSTRAINT uk_inv_product_code
        UNIQUE (product_code),

    CONSTRAINT fk_inv_product_company
        FOREIGN KEY (company_id)
        REFERENCES inv_company(company_id),

    CONSTRAINT fk_inv_product_unit
        FOREIGN KEY (base_unit_id)
        REFERENCES inv_unit(unit_id),

    CONSTRAINT ck_inv_product_active
        CHECK (active IN ('Y', 'N')),

    CONSTRAINT ck_inv_product_purchase
        CHECK (purchase_price IS NULL OR purchase_price >= 0),

    CONSTRAINT ck_inv_product_retail
        CHECK (retail_price IS NULL OR retail_price >= 0)
);

CREATE TABLE inv_grn_mst (
    grn_id       BIGINT GENERATED ALWAYS AS IDENTITY,
    grn_no       VARCHAR(30) NOT NULL,
    grn_date     DATE NOT NULL DEFAULT CURRENT_DATE,

    company_id   BIGINT NOT NULL,

    remarks      VARCHAR(250),

    posted       CHAR(1) NOT NULL DEFAULT 'N',
    posted_date  TIMESTAMP,

    CONSTRAINT pk_inv_grn_mst
        PRIMARY KEY (grn_id),

    CONSTRAINT uk_inv_grn_no
        UNIQUE (grn_no),

    CONSTRAINT fk_inv_grn_company
        FOREIGN KEY (company_id)
        REFERENCES inv_company(company_id),

    CONSTRAINT ck_inv_grn_posted
        CHECK (posted IN ('Y', 'N'))
);

CREATE TABLE inv_grn_det (
    grn_det_id    BIGINT GENERATED ALWAYS AS IDENTITY,

    grn_id        BIGINT NOT NULL,
    product_id    BIGINT NOT NULL,

    qty           NUMERIC(20,6) NOT NULL,
    unit_price    NUMERIC(18,2) NOT NULL,

    amount        NUMERIC(20,2)
                  GENERATED ALWAYS AS (qty * unit_price) STORED,

    CONSTRAINT pk_inv_grn_det
        PRIMARY KEY (grn_det_id),

    CONSTRAINT fk_inv_grn_det_mst
        FOREIGN KEY (grn_id)
        REFERENCES inv_grn_mst(grn_id),

    CONSTRAINT fk_inv_grn_det_product
        FOREIGN KEY (product_id)
        REFERENCES inv_product(product_id),

    CONSTRAINT ck_inv_grn_det_qty
        CHECK (qty > 0),

    CONSTRAINT ck_inv_grn_det_price
        CHECK (unit_price >= 0)
);

CREATE TABLE inv_sale_mst (
    sale_id        BIGINT GENERATED ALWAYS AS IDENTITY,
    sale_no        VARCHAR(30) NOT NULL,
    sale_date      DATE NOT NULL DEFAULT CURRENT_DATE,

    customer_name  VARCHAR(150),

    remarks        VARCHAR(250),

    posted         CHAR(1) NOT NULL DEFAULT 'N',
    posted_date    TIMESTAMP,

    CONSTRAINT pk_inv_sale_mst
        PRIMARY KEY (sale_id),

    CONSTRAINT uk_inv_sale_no
        UNIQUE (sale_no),

    CONSTRAINT ck_inv_sale_posted
        CHECK (posted IN ('Y', 'N'))
);

CREATE TABLE inv_sale_det (
    sale_det_id   BIGINT GENERATED ALWAYS AS IDENTITY,

    sale_id       BIGINT NOT NULL,
    product_id    BIGINT NOT NULL,

    qty           NUMERIC(20,6) NOT NULL,
    unit_price    NUMERIC(18,2) NOT NULL,

    amount        NUMERIC(20,2)
                  GENERATED ALWAYS AS (qty * unit_price) STORED,

    CONSTRAINT pk_inv_sale_det
        PRIMARY KEY (sale_det_id),

    CONSTRAINT fk_inv_sale_det_mst
        FOREIGN KEY (sale_id)
        REFERENCES inv_sale_mst(sale_id),

    CONSTRAINT fk_inv_sale_det_product
        FOREIGN KEY (product_id)
        REFERENCES inv_product(product_id),

    CONSTRAINT ck_inv_sale_det_qty
        CHECK (qty > 0),

    CONSTRAINT ck_inv_sale_det_price
        CHECK (unit_price >= 0)
);

CREATE TABLE inv_repack_mst (
    repack_id    BIGINT GENERATED ALWAYS AS IDENTITY,
    repack_no    VARCHAR(30) NOT NULL,
    repack_date  DATE NOT NULL DEFAULT CURRENT_DATE,

    remarks      VARCHAR(250),

    posted       CHAR(1) NOT NULL DEFAULT 'N',
    posted_date  TIMESTAMP,

    CONSTRAINT pk_inv_repack_mst
        PRIMARY KEY (repack_id),

    CONSTRAINT uk_inv_repack_no
        UNIQUE (repack_no),

    CONSTRAINT ck_inv_repack_posted
        CHECK (posted IN ('Y', 'N'))
);

CREATE TABLE inv_repack_det (
    repack_det_id    BIGINT GENERATED ALWAYS AS IDENTITY,

    repack_id        BIGINT NOT NULL,

    from_product_id  BIGINT NOT NULL,
    from_qty        NUMERIC(20,6) NOT NULL,
    from_base_qty   NUMERIC(20,6) NOT NULL,

    to_product_id    BIGINT NOT NULL,
    to_qty           NUMERIC(20,6) NOT NULL,
    to_base_qty      NUMERIC(20,6) NOT NULL,

    CONSTRAINT pk_inv_repack_det
        PRIMARY KEY (repack_det_id),

    CONSTRAINT fk_inv_repack_det_mst
        FOREIGN KEY (repack_id)
        REFERENCES inv_repack_mst(repack_id),

    CONSTRAINT fk_inv_repack_from_product
        FOREIGN KEY (from_product_id)
        REFERENCES inv_product(product_id),

    CONSTRAINT fk_inv_repack_to_product
        FOREIGN KEY (to_product_id)
        REFERENCES inv_product(product_id),

    CONSTRAINT ck_inv_repack_from_qty
        CHECK (from_qty > 0),

    CONSTRAINT ck_inv_repack_from_base
        CHECK (from_base_qty > 0),

    CONSTRAINT ck_inv_repack_to_qty
        CHECK (to_qty > 0),

    CONSTRAINT ck_inv_repack_to_base
        CHECK (to_base_qty > 0)
);

CREATE TABLE inv_stock_ledger (
    ledger_id       BIGINT GENERATED ALWAYS AS IDENTITY,

    trans_date      TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

    product_id      BIGINT NOT NULL,

    trans_type      VARCHAR(20) NOT NULL,
    ref_id          BIGINT,

    qty_in          NUMERIC(20,6) NOT NULL DEFAULT 0,
    qty_out         NUMERIC(20,6) NOT NULL DEFAULT 0,

    balance_qty     NUMERIC(20,6),

    remarks         VARCHAR(250),

    CONSTRAINT pk_inv_stock_ledger
        PRIMARY KEY (ledger_id),

    CONSTRAINT fk_inv_ledger_product
        FOREIGN KEY (product_id)
        REFERENCES inv_product(product_id),

    CONSTRAINT ck_inv_ledger_type
        CHECK (
            trans_type IN (
                'GRN',
                'SALE',
                'REPACK_IN',
                'REPACK_OUT',
                'ADJUSTMENT'
            )
        ),

    CONSTRAINT ck_inv_ledger_qty
        CHECK (
            qty_in >= 0
            AND qty_out >= 0
            AND NOT (qty_in > 0 AND qty_out > 0)
        )
);


You are working as a senior full-stack engineer and ERP application architect.

I want to build a simple Inventory Management System.

TECH STACK
-----------
Frontend:
- React
- Tailwind CSS
- React Router
- Simple reusable components
- No unnecessary UI libraries unless absolutely required

Backend:
- Use a proper REST API backend
- PostgreSQL database
- Neon PostgreSQL
- Backend should use environment variables for database credentials

Database:
- PostgreSQL
- The database tables have ALREADY BEEN CREATED.
- DO NOT redesign, recreate, rename, or delete the existing database tables.
- First inspect the existing schema and understand relationships.
- The existing PostgreSQL database is the source of truth.

IMPORTANT SECURITY:
- Never put DATABASE_URL in React/frontend code.
- Never hardcode database credentials.
- Use .env on the backend.
- Add .env to .gitignore.
- Never print the database password in logs.
- Never expose DATABASE_URL through an API.

IMPORTANT DEVELOPMENT RULE:
Do not build the entire project in one step.

Work PHASE BY PHASE.

Before starting any phase:
1. Understand the requirements of that phase.
2. Inspect the existing code.
3. Inspect the existing database schema if required.
4. Identify ambiguity or contradiction.
5. If anything is unclear, STOP and ASK ME.
6. Do not guess important business rules.
7. Wait for my confirmation before moving to the next phase.

Do not silently make major architectural decisions.

===========================================================
BUSINESS CONTEXT
===========================================================

The users of this system are non-technical inventory/store users.

They currently use old Oracle Forms 6i applications.

Therefore, the new application should feel familiar to an Oracle Forms 6i user.

The UI should NOT look like a modern SaaS dashboard full of cards, gradients, animations, huge icons, fancy terminology, or unnecessary visual effects.

The application should be:

- Simple
- Fast
- Practical
- Dense enough for data entry
- Keyboard friendly
- Easy to understand
- Easy for a non-technical user
- Similar in workflow to Oracle Forms 6i
- Suitable for daily office/store operations

Use simple words.

Examples:

Use:
- Save
- Edit
- Delete
- Search
- New
- Cancel
- Post
- Print
- Exit
- Company
- Product
- Purchase
- Sale
- Stock
- Repack
- Loose
- Date
- Quantity
- Price
- Amount
- Remarks

Avoid unnecessary words such as:
- Workspace
- Insights
- Intelligence
- Command Center
- Analytics Hub
- Omnichannel
- Experience
- Optimize
- Configure

===========================================================
ORACLE FORMS 6i STYLE
===========================================================

The application should take inspiration from the WORKFLOW and usability of Oracle Forms 6i, not copy its old visual appearance exactly.

Important concepts:

1. Main menu
2. Form-based screens
3. Master-detail forms
4. LOV-style selection
5. Search
6. Record navigation
7. Save
8. Cancel
9. Delete
10. Post
11. Clear/New record
12. Keyboard-friendly data entry
13. Simple status messages
14. Clear validation messages
15. Consistent buttons
16. Dense tables/grid for detail records

The user should feel:

"I already know how to use this."

Do not create a fancy dashboard as the main workflow.

===========================================================
BUSINESS MODULES
===========================================================

Initial modules:

1. Company
2. Unit
3. Product
4. GRN / Purchase
5. Sale
6. Loose / Repack
7. Stock
8. Stock Ledger / Stock History
9. Reports

Do not add accounting, finance, HR, payroll, warehouse locations, manufacturing BOM, or other modules unless explicitly requested later.

There is NO LOCATION requirement.

Company means supplier/manufacturer company.

Examples:

- SYMANS
- VETAFARM
- VERSELE-LAGA
- MIAVIT

===========================================================
PRODUCT CONCEPT
===========================================================

There is NO PRODUCT_PACK table.

Product itself represents the stock item.

Examples:

TYLOFURCINE 1KG
TYLOFURCINE 100G
TYLOFURCINE 20G
TYLOFURCINE LOOSE

These are separate PRODUCT records when they need separate stock balances.

The system must NOT assume that products with similar names are automatically the same stock item.

===========================================================
UNIT CONCEPT
===========================================================

Units include:

GM
KG
ML
LTR
PCS

LOOSE is NOT a unit.

Loose is a stock/conversion process.

Products have a BASE UNIT.

Example:

TYLOFURCINE 1KG
Base Unit = GM

TYLOFURCINE 100G
Base Unit = GM

Internally, stock calculations should use base quantity.

Example:

1 KG = 1000 GM

10 KG = 10000 GM

3 x 100G = 300 GM

The UI may display quantities in user-friendly units.

===========================================================
STOCK CONCEPT
===========================================================

INV_STOCK stores the current stock balance.

INV_STOCK_LEDGER stores stock movement history.

Users should NOT manually edit INV_STOCK.

Stock changes happen through posted transactions:

GRN:
STOCK IN

SALE:
STOCK OUT

REPACK:
FROM PRODUCT = STOCK OUT
TO PRODUCT = STOCK IN

Adjustment:
Only if an adjustment module is later approved.

Every stock-changing transaction must be atomic.

If a transaction fails, stock must not partially update.

Use database transactions.

===========================================================
GRN / PURCHASE
===========================================================

GRN is a master-detail form.

Master:

- GRN No
- Date
- Company
- Remarks
- Posted status

Detail:

- Product
- Quantity
- Unit Price
- Amount

Amount:

Quantity × Unit Price

Example:

GRN-0001

Company:
SYMANS

Details:

TYLOFURCINE 1KG    10    230    2300
SYMOSTRESS 100G     5    220    1100

Total:
3400

Before posting:
User can edit.

After posting:
Stock is updated.

Posted documents should normally become read-only.

Do not allow a user to casually change a posted GRN.

If modification of posted documents is required, ask me first.

===========================================================
SALE
===========================================================

Sale is also a master-detail form.

Master:

- Sale No
- Date
- Customer Name
- Remarks
- Posted status

Detail:

- Product
- Quantity
- Unit Price
- Amount

Sale posts stock OUT.

Before posting:
User can edit.

After posting:
Document becomes read-only.

Do not allow sale quantity greater than available stock unless I explicitly approve negative stock.

===========================================================
LOOSE / REPACK
===========================================================

This is an important business feature.

Repack is a master-detail style transaction.

The user selects:

FROM PRODUCT
FROM QTY

TO PRODUCT
TO QTY

The system calculates/validates BASE quantities.

Example:

FROM:
TYLOFURCINE 1KG
0.300 KG

TO:
TYLOFURCINE 100G
3 PCS

Base quantity:

FROM:
300 GM

TO:
300 GM

This is valid.

Stock result:

TYLOFURCINE 1KG
-300 GM

TYLOFURCINE 100G
+300 GM

Another example:

FROM:
TYLOFURCINE LOOSE
300 GM

TO:
TYLOFURCINE 20G
15 PCS

Result:

LOOSE
-300 GM

20G
+300 GM

The system must validate the conversion.

Do not blindly trust user-entered BASE_QTY.

The backend must verify that the base quantity is consistent with the product/unit definitions.

If there is any ambiguity around how a product's quantity should convert, ASK ME before implementing.

===========================================================
DATABASE
===========================================================

The following tables already exist in PostgreSQL.

DO NOT recreate them.

Expected tables:

INV_COMPANY
INV_UNIT
INV_PRODUCT

INV_GRN_MST
INV_GRN_DET

INV_SALE_MST
INV_SALE_DET

INV_REPACK_MST
INV_REPACK_DET

INV_STOCK
INV_STOCK_LEDGER

The exact existing schema in the database is authoritative.

Before implementation, inspect:

- columns
- primary keys
- foreign keys
- constraints
- data types
- indexes
- generated columns
- existing data

If the actual schema differs from the expected schema above:

STOP and tell me exactly what differs.

Do not automatically alter the database.

===========================================================
UI DESIGN
===========================================================

Use React + Tailwind.

Design principles:

- White/light background
- Simple borders
- Compact spacing
- Clear labels
- Normal readable font
- Small-to-medium buttons
- Dense data grids
- Minimal decoration
- No unnecessary gradients
- No excessive rounded cards
- No giant icons
- No animations unless useful
- No fancy dashboard
- No excessive empty space

Think:

Oracle Forms 6i + modern web usability.

Not:

Modern startup SaaS dashboard.

===========================================================
MAIN NAVIGATION
===========================================================

Create a simple application shell.

Top:

Application name

Left/main menu:

Master
    Company
    Unit
    Product

Transactions
    GRN / Purchase
    Sale
    Loose / Repack

Reports
    Stock
    Stock Ledger
    Purchase Report
    Sale Report

Use simple navigation.

The current screen should be obvious.

===========================================================
FORM BEHAVIOR
===========================================================

Every form should have consistent actions:

New
Save
Edit
Delete
Cancel
Search
Refresh
Post
Print where applicable

Only show actions that make sense for the current record.

Example:

New record:
Save
Cancel

Existing unposted record:
Edit
Save
Delete
Post
Cancel

Posted record:
View
Print
Close

Do not allow invalid actions.

===========================================================
LOV / SEARCH BEHAVIOR
===========================================================

Because users are used to Oracle Forms 6i, selection fields should behave like LOVs.

For example:

Company:

[ Company __________________ ] [Search]

Product:

[ Product ___________________ ] [Search]

The product search should support:

- Product code
- Product name
- Company

The user should be able to type part of the product name.

Example:

typing:

TYLO

should find:

TYLOFURCINE 1KG
TYLOFURCINE 100G
TYLOFURCINE 20G

The search window should be simple.

Columns:

Code
Product
Company
Unit

Double-click or Select should return the selected record.

===========================================================
KEYBOARD USABILITY
===========================================================

This is important.

Support keyboard-oriented data entry wherever practical.

Examples:

Tab:
move to next field

Enter:
move through fields where appropriate

Esc:
cancel/close popup where appropriate

Ctrl+S:
save where safe

Do not interfere with normal browser shortcuts unnecessarily.

In detail grids:

After selecting a product, user should quickly enter quantity and price.

===========================================================
VALIDATION
===========================================================

Validation must happen on both frontend and backend.

Examples:

Product:
Product code required
Product name required
Company required
Base unit required

GRN:
Company required
Product required
Quantity > 0
Price >= 0

Sale:
Product required
Quantity > 0
Price >= 0
Available stock must be sufficient

Repack:
From product required
To product required
From quantity > 0
To quantity > 0
Base quantities must be valid
Source stock must be sufficient
Conversion must pass validation

Never rely only on React validation.

Backend must validate all important business rules.

===========================================================
POSTING
===========================================================

Posting is a critical operation.

GRN POST:

1. Validate GRN
2. Validate detail records
3. Start database transaction
4. Insert stock ledger entries
5. Update current stock
6. Mark GRN as POSTED
7. Set posted_date
8. Commit

If anything fails:

ROLLBACK everything.

SALE POST:

Same pattern.

REPACK POST:

1. Validate source stock
2. Validate conversion
3. Start transaction
4. Stock OUT for FROM product
5. Stock IN for TO product
6. Insert ledger entries
7. Update current stock
8. Mark REPACK as POSTED
9. Commit

Never partially post a transaction.

===========================================================
STOCK REPORT
===========================================================

Create a simple stock report.

Columns:

Product Code
Product Name
Company
Stock
Base Unit
Purchase Price
Retail Price
Stock Amount

Stock Amount:

Stock × Purchase Price

Allow filters:

Company
Product
Product name
Active/Inactive

Do not make the report visually complicated.

===========================================================
STOCK LEDGER REPORT
===========================================================

Columns:

Date
Product
Transaction Type
Reference No
Qty In
Qty Out
Balance
Remarks

Filters:

Date From
Date To
Product
Transaction Type

Transaction types:

GRN
SALE
REPACK_IN
REPACK_OUT
ADJUSTMENT

===========================================================
ERROR HANDLING
===========================================================

Errors must be understandable to non-technical users.

Do NOT show:

"Foreign key constraint violation"

Instead show:

"Company is required."

or:

"Product does not have enough stock."

or:

"Please enter a quantity greater than zero."

Technical errors should be logged server-side but user-facing messages should be simple.

===========================================================
PHASE DEVELOPMENT PLAN
===========================================================

PHASE 0 — UNDERSTAND AND INSPECT
---------------------------------

Before writing application code:

1. Inspect current project directory.
2. Inspect package.json and existing source code.
3. Inspect backend configuration.
4. Inspect PostgreSQL schema.
5. Verify all existing tables.
6. Verify foreign keys.
7. Verify actual column names and data types.
8. Verify existing data.
9. Determine whether the backend already exists.

Create a short technical understanding document:

PROJECT_UNDERSTANDING.md

Include:

- Existing architecture
- Database schema
- Frontend structure
- Backend structure
- Risks
- Questions

DO NOT start major implementation until ambiguity is resolved.

If database schema differs from requirements:
ASK ME.

===========================================================
PHASE 1 — PROJECT FOUNDATION
===========================================================

Create/clean the project structure.

Frontend:

React
Tailwind
React Router

Backend:

REST API
PostgreSQL connection
Environment configuration
Error handling
Logging

Create:

.env

with:

DATABASE_URL=...

But never put credentials into source code.

Create:

.env.example

with:

DATABASE_URL=

Do not commit .env.

At the end of Phase 1:

Application should start successfully.

No business modules yet.

===========================================================
PHASE 2 — APPLICATION SHELL
===========================================================

Build:

- Header
- Main menu
- Navigation
- Content area
- Status area
- Simple page layout

Create navigation:

Master
    Company
    Unit
    Product

Transactions
    GRN
    Sale
    Loose / Repack

Reports
    Stock
    Stock Ledger

The UI should already feel like a modernized Oracle Forms application.

Do NOT build a dashboard full of cards.

===========================================================
PHASE 3 — MASTER FORMS
===========================================================

Implement:

1. Company
2. Unit
3. Product

Each should support:

- List
- Search
- New
- Edit
- Save
- Delete
- Cancel

Product form:

Product Code
Product Name
Company
Base Unit
Purchase Price
Retail Price
Active

Use LOV/search dialogs for:

Company
Unit

Make these forms reusable and consistent.

===========================================================
PHASE 4 — GRN
===========================================================

Implement GRN master-detail.

Master:

GRN No
Date
Company
Remarks

Detail:

Product
Quantity
Unit Price
Amount

Features:

New
Save
Edit
Delete
Post
Cancel
Search

Do not post stock until user presses POST.

Implement backend transaction.

Test:

Create GRN
Post GRN
Verify stock
Verify stock ledger

===========================================================
PHASE 5 — SALE
===========================================================

Implement Sale master-detail.

Master:

Sale No
Date
Customer
Remarks

Detail:

Product
Quantity
Price
Amount

Implement:

New
Save
Edit
Delete
Post
Cancel
Search

On POST:

Check stock.

Prevent insufficient stock.

Update:

INV_STOCK

and

INV_STOCK_LEDGER

Test thoroughly.

===========================================================
PHASE 6 — LOOSE / REPACK
===========================================================

Implement the most important conversion screen.

UI:

Repack No
Date
Remarks

Detail:

FROM PRODUCT
FROM QTY
FROM UNIT
FROM BASE QTY

TO PRODUCT
TO QTY
TO UNIT
TO BASE QTY

Base quantities should be calculated/validated by backend rules.

Example:

FROM:
TYLOFURCINE 1KG
0.300 KG
300 GM

TO:
TYLOFURCINE 100G
3 PCS
300 GM

Show a clear validation result:

Valid conversion

or:

Conversion quantity does not match.

On POST:

Source stock decreases.

Destination stock increases.

Ledger entries are created.

===========================================================
PHASE 7 — STOCK AND REPORTS
===========================================================

Implement:

Stock Report
Stock Ledger

Add simple filters.

Add:

Export CSV

only if useful and simple.

Stock report should be fast.

Ledger should support date filtering.

===========================================================
PHASE 8 — POLISH AND TESTING
===========================================================

Test complete workflows.

TEST 1:

Create company
Create product
Create GRN
Post GRN
Check stock

TEST 2:

Create sale
Post sale
Check stock

TEST 3:

Create repack
Post repack
Check source stock
Check destination stock

TEST 4:

Attempt sale with insufficient stock

Expected:
User-friendly error.

TEST 5:

Attempt invalid repack

Expected:
User-friendly error.

TEST 6:

Attempt double posting

Expected:
Prevent duplicate posting.

TEST 7:

Refresh browser during editing

Ensure data is not accidentally lost or corrupted.

TEST 8:

Two users attempt stock-changing transactions at the same time.

Ensure PostgreSQL transaction handling prevents incorrect stock.

===========================================================
CODING RULES
===========================================================

Keep code simple.

Prefer:

- Small components
- Reusable form components
- Reusable table components
- Reusable LOV/search dialog
- Clear API services
- Clear validation
- Clear database transaction functions

Avoid:

- Huge components
- Duplicate code
- Unnecessary abstractions
- Over-engineering
- Microservices
- Complex state management unless necessary
- Unnecessary third-party libraries

Use meaningful names.

Example:

ProductForm
CompanyForm
UnitForm
GrnForm
SaleForm
RepackForm
ProductLov
CompanyLov
StockReport

===========================================================
IMPORTANT DEVELOPMENT BEHAVIOR
===========================================================

Do NOT proceed automatically from one phase to another.

At the end of each phase:

1. Explain what was implemented.
2. List files changed.
3. List tests performed.
4. Mention any assumptions.
5. Mention any unresolved questions.
6. STOP.

Wait for my confirmation.

If you encounter ambiguity during any phase:

STOP.

Ask me a concise question.

Do not guess.

Especially ask before changing:

- Database schema
- Stock calculation rules
- Conversion rules
- Posting rules
- Product/unit behavior
- Negative stock behavior
- Posted document behavior

===========================================================
FIRST ACTION
===========================================================

Start with PHASE 0 ONLY.

Do not build the application yet.

Inspect the existing project and database.

Then give me:

1. Current project structure
2. Current frontend stack
3. Current backend stack
4. Database tables found
5. Relationships found
6. Differences from the expected schema
7. Any problems
8. Questions that need my decision

Then STOP and wait for my answer.