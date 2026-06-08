# Database Design & Normalization Document

This document provides a detailed breakdown of the database design for the **E-Waste Collection & Recycling Management System**, including normalization reasoning, Entity-Relationship (ER) diagrams, and the relational schema layout.

---

## 1. Database Normalization (Up to 3NF)

To ensure high data integrity, minimize redundancy, and prevent update/delete anomalies, the relational database design has been normalized to the **Third Normal Form (3NF)**.

### First Normal Form (1NF)
**Rule**: A table is in 1NF if all attributes contain only atomic (indivisible) values, and there are no repeating groups or columns.
* **Implementation**:
  * Every table in our database has a unique primary key (`user_id`, `center_id`, `item_id`, `collection_id`, `recycling_id`).
  * Columns represent single, atomic properties (e.g. `name`, `address`, `phone`, `email` are stored in separate columns, not packed as comma-separated values).
  * No row contains lists or arrays of data.

### Second Normal Form (2NF)
**Rule**: A table is in 2NF if it is in 1NF and all non-key attributes are fully functionally dependent on the entire primary key (no partial dependencies on a subset of a composite primary key).
* **Implementation**:
  * Since we use single-attribute auto-incrementing surrogate primary keys (`user_id`, `center_id`, etc.) rather than composite keys, there is no possibility of partial dependency.
  * Every non-key column (e.g. a user's `email`, a center's `location`, or an item's `weight`) depends on the *entirety* of its table's primary key.

### Third Normal Form (3NF)
**Rule**: A table is in 3NF if it is in 2NF and there are no transitive dependencies (i.e. non-key columns must depend only on the primary key, not on other non-key columns).
* **Implementation**:
  * In `Collection_Records`, instead of storing the user's `name` or `phone`, or the collection center's `center_name` or `location`, we store only foreign keys `user_id`, `center_id`, and `item_id`.
  * If we had stored the user's name directly in `Collection_Records`, it would create a transitive dependency: `collection_id -> user_id -> name`. By separating user attributes into the `Users` table and referencing only `user_id`, we remove transitive dependencies.
  * The same logic applies to `Recycling_Records` referencing `item_id` and `center_id` to retrieve details from `E_Waste_Items` and `Collection_Centers`.

---

## 2. Entity-Relationship (ER) Diagram

The ER diagram below models the entities and the relationships between them.

```mermaid
erDiagram
    Users ||--o{ Collection_Records : "makes"
    Collection_Centers ||--o{ Collection_Records : "receives"
    Collection_Centers ||--o{ Recycling_Records : "performs"
    E_Waste_Items ||--o{ Collection_Records : "contained_in"
    E_Waste_Items ||--o{ Recycling_Records : "recycled_as"

    Users {
        int user_id PK
        string name
        string address
        string phone
        string email "UNIQUE"
    }

    Collection_Centers {
        int center_id PK
        string center_name
        string location
        string contact_number
    }

    E_Waste_Items {
        int item_id PK
        string item_name
        string category "ENUM"
        decimal weight "in kg"
    }

    Collection_Records {
        int collection_id PK
        int user_id FK
        int center_id FK
        int item_id FK
        date collection_date
        int quantity
    }

    Recycling_Records {
        int recycling_id PK
        int item_id FK
        int center_id FK
        date recycling_date
        decimal recycled_weight "in kg"
    }
```

---

## 3. Relational Schema Diagram

The diagram below details the physical layout of the database, showing column names, types, primary keys (PK), foreign keys (FK), and indices.

```mermaid
classDiagram
    class Users {
        +user_id : INT [PK, AUTO_INCREMENT]
        name : VARCHAR(100) [NOT NULL]
        address : VARCHAR(255)
        phone : VARCHAR(20)
        email : VARCHAR(100) [UNIQUE, NOT NULL]
    }
    class Collection_Centers {
        +center_id : INT [PK, AUTO_INCREMENT]
        center_name : VARCHAR(150) [NOT NULL]
        location : VARCHAR(255) [NOT NULL]
        contact_number : VARCHAR(20)
    }
    class E_Waste_Items {
        +item_id : INT [PK, AUTO_INCREMENT]
        item_name : VARCHAR(100) [NOT NULL]
        category : ENUM [NOT NULL]
        weight : DECIMAL(10,2) [NOT NULL]
    }
    class Collection_Records {
        +collection_id : INT [PK, AUTO_INCREMENT]
        #user_id : INT [FK, NOT NULL]
        #center_id : INT [FK, NOT NULL]
        #item_id : INT [FK, NOT NULL]
        collection_date : DATE [NOT NULL]
        quantity : INT [NOT NULL]
    }
    class Recycling_Records {
        +recycling_id : INT [PK, AUTO_INCREMENT]
        #item_id : INT [FK, NOT NULL]
        #center_id : INT [FK, NOT NULL]
        recycling_date : DATE [NOT NULL]
        recycled_weight : DECIMAL(10,2) [NOT NULL]
    }

    Collection_Records --> Users : user_id
    Collection_Records --> Collection_Centers : center_id
    Collection_Records --> E_Waste_Items : item_id
    Recycling_Records --> E_Waste_Items : item_id
    Recycling_Records --> Collection_Centers : center_id
```

---

## 4. Key Relationships & Integrity Constraints
1. **Foreign Key Integrity**:
   - `Collection_Records.user_id` cannot be deleted if transactions exist, or deletes can be set to `CASCADE` / `RESTRICT` depending on operational logic. For security, we use `ON DELETE RESTRICT` (prevent deletion of users with collection history) to avoid dangling records.
   - Similar constraints are placed on `center_id` and `item_id` references.
2. **Data Constraints**:
   - `Users.email` is marked `UNIQUE` to prevent duplicate accounts.
   - `E_Waste_Items.category` uses a SQL `ENUM` to enforce categorization:
     `('Mobile Phones', 'Laptops', 'Batteries', 'Monitors', 'Printers', 'Televisions', 'Other Electronics')`
   - Numeric constraints: `quantity` must be greater than zero, and weights must be positive decimals.
