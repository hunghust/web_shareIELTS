-- Create Users table (for Admin)
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create Exam Reviews table (Represents "One Exam" entity)
-- Removed 'skill' column. Added 'creator_name' optional? No, requirement doesn't say.
CREATE TABLE IF NOT EXISTS exam_reviews (
    id INT AUTO_INCREMENT PRIMARY KEY,
    submission_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    exam_date DATE NOT NULL,
    location VARCHAR(255) NOT NULL,
    status ENUM('pending', 'approved') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Create Review Parts table to store content for each part of EACH SKILL
CREATE TABLE IF NOT EXISTS review_parts (
    id INT AUTO_INCREMENT PRIMARY KEY,
    review_id INT NOT NULL,
    skill ENUM('Listening', 'Reading', 'Writing', 'Speaking') NOT NULL,
    part_number INT NOT NULL,
    content TEXT,
    FOREIGN KEY (review_id) REFERENCES exam_reviews(id) ON DELETE CASCADE
);

-- Seed Admin User
INSERT IGNORE INTO users (username, password_hash) VALUES ('admin', 'admin123');

-- Seed Exam Reviews (Exams)
-- Exam 1: Full skills? Or partial?
INSERT INTO exam_reviews (exam_date, location, status) VALUES 
('2024-02-14', 'IDP Hanoi', 'approved'),
('2024-02-14', 'BC Ho Chi Minh', 'pending');

-- Seed Review Parts for Exam 1 (ID: 1)
-- Speaking
INSERT INTO review_parts (review_id, skill, part_number, content) VALUES 
(1, 'Speaking', 1, 'Topic: Work/Study. Examiner asked about my daily routine.'),
(1, 'Speaking', 2, 'Describe a time you were busy.'),
(1, 'Speaking', 3, 'Discussion about time management.');
-- Listening (Exam 1)
INSERT INTO review_parts (review_id, skill, part_number, content) VALUES 
(1, 'Listening', 1, 'Form completion: Booking a hotel.'),
(1, 'Listening', 2, 'Map labeling: Park layout.');

-- Seed Review Parts for Exam 2 (ID: 2)
-- Writing only
INSERT INTO review_parts (review_id, skill, part_number, content) VALUES 
(2, 'Writing', 1, 'Table regarding fish consumption.'),
(2, 'Writing', 2, 'Opinion essay: Should students learn practical skills at school?');
