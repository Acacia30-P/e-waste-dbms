-- E-Waste Collection & Recycling Management System Schema
-- Normalized to Third Normal Form (3NF)

CREATE DATABASE IF NOT EXISTS ewaste_db;
USE ewaste_db;

-- 1. Disable foreign key checks to allow clean drops
SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS Recycling_Records;
DROP TABLE IF EXISTS Collection_Records;
DROP TABLE IF EXISTS E_Waste_Items;
DROP TABLE IF EXISTS Collection_Centers;
DROP TABLE IF EXISTS Users;
SET FOREIGN_KEY_CHECKS = 1;

-- 2. Create tables

-- Users Table
CREATE TABLE Users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    address VARCHAR(255) DEFAULT NULL,
    phone VARCHAR(20) DEFAULT NULL,
    email VARCHAR(100) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Collection Centers Table
CREATE TABLE Collection_Centers (
    center_id INT AUTO_INCREMENT PRIMARY KEY,
    center_name VARCHAR(150) NOT NULL,
    location VARCHAR(255) NOT NULL,
    contact_number VARCHAR(20) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- E-Waste Items Table
CREATE TABLE E_Waste_Items (
    item_id INT AUTO_INCREMENT PRIMARY KEY,
    item_name VARCHAR(100) NOT NULL,
    category ENUM('Mobile Phones', 'Laptops', 'Batteries', 'Monitors', 'Printers', 'Televisions', 'Other Electronics') NOT NULL,
    weight DECIMAL(10,2) NOT NULL CHECK (weight > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Collection Records Table
CREATE TABLE Collection_Records (
    collection_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    center_id INT NOT NULL,
    item_id INT NOT NULL,
    collection_date DATE NOT NULL,
    quantity INT NOT NULL CHECK (quantity > 0),
    FOREIGN KEY (user_id) REFERENCES Users(user_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    FOREIGN KEY (center_id) REFERENCES Collection_Centers(center_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    FOREIGN KEY (item_id) REFERENCES E_Waste_Items(item_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Recycling Records Table
CREATE TABLE Recycling_Records (
    recycling_id INT AUTO_INCREMENT PRIMARY KEY,
    item_id INT NOT NULL,
    center_id INT NOT NULL,
    recycling_date DATE NOT NULL,
    recycled_weight DECIMAL(10,2) NOT NULL CHECK (recycled_weight > 0),
    FOREIGN KEY (item_id) REFERENCES E_Waste_Items(item_id) ON DELETE RESTRICT ON UPDATE CASCADE,
    FOREIGN KEY (center_id) REFERENCES Collection_Centers(center_id) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. Seed sample data

-- Seed Users
INSERT INTO Users (name, address, phone, email) VALUES
('John Doe', '123 Elm St, New York, NY', '555-0199', 'john.doe@email.com'),
('Jane Smith', '456 Oak Ave, San Francisco, CA', '555-0144', 'jane.smith@email.com'),
('Alice Johnson', '789 Pine Rd, Seattle, WA', '555-0122', 'alice.j@email.com'),
('Bob Brown', '101 Cedar Ln, Austin, TX', '555-0133', 'bob.brown@email.com'),
('Emma Wilson', '202 Maple Dr, Chicago, IL', '555-0177', 'emma.w@email.com');

-- Seed Collection Centers
INSERT INTO Collection_Centers (center_name, location, contact_number) VALUES
('Eco-Cycle Green Center', '100 GreenWay Blvd, Metro City', '555-8811'),
('GreenEarth Depot', '50 Industrial Pkwy, West End', '555-8822'),
('Silicon Valley Recycle Hub', '300 Innovation Way, South Bay', '555-8833');

-- Seed E-Waste Items
INSERT INTO E_Waste_Items (item_name, category, weight) VALUES
('iPhone 11 Pro', 'Mobile Phones', 0.19),
('MacBook Pro 16-inch', 'Laptops', 2.10),
('Rechargeable AAA Batteries Pack', 'Batteries', 0.05),
('UltraSharp 27-inch Monitor', 'Monitors', 5.80),
('LaserJet Pro Printer', 'Printers', 7.50),
('Smart TV 55-inch', 'Televisions', 16.50),
('Standard USB Keyboard & Mouse', 'Other Electronics', 0.90);

-- Seed Collection Records
INSERT INTO Collection_Records (user_id, center_id, item_id, collection_date, quantity) VALUES
(1, 1, 1, '2026-05-10', 2),
(2, 2, 2, '2026-05-12', 1),
(3, 3, 3, '2026-05-15', 10),
(4, 1, 4, '2026-05-18', 1),
(5, 2, 5, '2026-05-20', 1),
(1, 3, 6, '2026-05-22', 1),
(2, 1, 7, '2026-05-25', 2),
(3, 2, 1, '2026-06-01', 3),
(4, 3, 3, '2026-06-03', 20),
(5, 1, 4, '2026-06-05', 2);

-- Seed Recycling Records
INSERT INTO Recycling_Records (item_id, center_id, recycling_date, recycled_weight) VALUES
(1, 1, '2026-05-15', 0.35),
(2, 2, '2026-05-20', 2.00),
(4, 1, '2026-05-25', 5.50),
(6, 3, '2026-05-30', 15.00),
(5, 2, '2026-06-07', 7.20);
