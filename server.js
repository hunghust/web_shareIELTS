const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const path = require('path');
require('dotenv').config();
const db = require('./config/db');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Routes placeholders
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'homepage.html'));
});

// API Routes
// Login
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    const query = 'SELECT * FROM users WHERE username = ? AND password_hash = ?';
    db.query(query, [username, password], (err, results) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ success: false, message: 'Database error' });
        }
        if (results.length > 0) {
            res.json({ success: true, message: 'Login successful', user: { id: results[0].id, username: results[0].username } });
        } else {
            res.status(401).json({ success: false, message: 'Invalid credentials' });
        }
    });
});

// Change Credentials (username and/or password)
app.post('/api/change-credentials', (req, res) => {
    const { username, oldPassword, newUsername, newPassword } = req.body;

    if (!username || !oldPassword) {
        return res.status(400).json({ success: false, message: 'Tên đăng nhập và mật khẩu cũ là bắt buộc.' });
    }

    if (!newUsername && !newPassword) {
        return res.status(400).json({ success: false, message: 'Vui lòng nhập thông tin mới cần thay đổi.' });
    }

    // Verify current credentials
    const verifyQuery = 'SELECT * FROM users WHERE username = ? AND password_hash = ?';
    db.query(verifyQuery, [username, oldPassword], (err, results) => {
        if (err) return res.status(500).json({ success: false, message: 'Database error' });

        if (results.length === 0) {
            return res.status(401).json({ success: false, message: 'Tên đăng nhập hoặc mật khẩu cũ không đúng.' });
        }

        // Build update query
        const updates = [];
        const params = [];

        if (newUsername) {
            updates.push('username = ?');
            params.push(newUsername);
        }
        if (newPassword) {
            updates.push('password_hash = ?');
            params.push(newPassword);
        }

        params.push(username);
        const updateQuery = `UPDATE users SET ${updates.join(', ')} WHERE username = ?`;

        db.query(updateQuery, params, (err, result) => {
            if (err) {
                if (err.code === 'ER_DUP_ENTRY') {
                    return res.status(400).json({ success: false, message: 'Tên đăng nhập mới đã tồn tại.' });
                }
                return res.status(500).json({ success: false, message: 'Database error' });
            }
            res.json({ success: true, message: 'Cập nhật thành công!' });
        });
    });
});

// --- Admin API Routes ---

// Get all reviews
app.get('/api/admin/reviews', (req, res) => {
    // Order by date desc
    const query = `
        SELECT r.*, 
               rp.skill, rp.part_number, rp.content
        FROM exam_reviews r
        LEFT JOIN review_parts rp ON r.id = rp.review_id
        ORDER BY r.exam_date DESC, r.id DESC, rp.skill, rp.part_number
    `;
    db.query(query, (err, results) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ success: false, message: 'Database error' });
        }

        // Group by Review ID
        const reviewsMap = new Map();

        results.forEach(row => {
            if (!reviewsMap.has(row.id)) {
                reviewsMap.set(row.id, {
                    id: row.id,
                    exam_date: row.exam_date,
                    location: row.location,
                    status: row.status,
                    skills: {} // { 'Speaking': [ {part:1, content:..} ] }
                });
            }

            if (row.skill) {
                const review = reviewsMap.get(row.id);
                if (!review.skills[row.skill]) {
                    review.skills[row.skill] = [];
                }
                review.skills[row.skill].push({
                    part_number: row.part_number,
                    content: row.content
                });
            }
        });

        res.json({ success: true, data: Array.from(reviewsMap.values()) });
    });
});

// Delete review
app.delete('/api/admin/reviews/:id', (req, res) => {
    const id = req.params.id;
    const query = 'DELETE FROM exam_reviews WHERE id = ?';
    db.query(query, [id], (err, result) => {
        if (err) return res.status(500).json({ success: false, message: 'Database error' });
        res.json({ success: true, message: 'Deleted successfully' });
    });
});

// Approve review
app.patch('/api/admin/reviews/:id/approve', (req, res) => {
    const id = req.params.id;
    const query = 'UPDATE exam_reviews SET status = "approved" WHERE id = ?';
    db.query(query, [id], (err, result) => {
        if (err) return res.status(500).json({ success: false, message: 'Database error' });
        res.json({ success: true, message: 'Approved successfully' });
    });
});

// Update review content
app.put('/api/admin/reviews/:id', (req, res) => {
    const id = req.params.id;
    const { skill, parts } = req.body; // Expect: skill name and array of parts 

    if (!skill || !parts || !Array.isArray(parts)) {
        return res.status(400).json({ success: false, message: 'Invalid data' });
    }

    // Check if review exists
    db.query('SELECT * FROM exam_reviews WHERE id = ?', [id], (err, results) => {
        if (err || results.length === 0) return res.status(404).json({ success: false, message: 'Not found' });

        // Update parts for THIS SKILL only.
        const deleteParts = 'DELETE FROM review_parts WHERE review_id = ? AND skill = ?';
        db.query(deleteParts, [id, skill], (err) => {
            if (err) return res.status(500).json({ success: false, message: 'Database error deleting old parts' });

            if (parts.length === 0) {
                return res.json({ success: true, message: 'Updated successfully' });
            }

            const values = parts.map(p => [id, skill, p.part_number, p.content]);
            const insertParts = 'INSERT INTO review_parts (review_id, skill, part_number, content) VALUES ?';

            db.query(insertParts, [values], (err) => {
                if (err) return res.status(500).json({ success: false, message: 'Database error inserting parts' });
                res.json({ success: true, message: 'Updated successfully' });
            });
        });
    });
});

// --- Public Homepage API Routes ---

// Submit a new review
app.post('/api/reviews', (req, res) => {
    const { exam_date, location, skills } = req.body;

    // Validate required fields
    if (!exam_date || !location) {
        return res.status(400).json({ success: false, message: 'Ngày thi và địa điểm là bắt buộc.' });
    }

    // Validate at least one part has content
    if (!skills || typeof skills !== 'object') {
        return res.status(400).json({ success: false, message: 'Vui lòng nhập nội dung đề thi.' });
    }

    let hasAnyContent = false;
    for (const skill of Object.keys(skills)) {
        const parts = skills[skill];
        if (Array.isArray(parts)) {
            for (const p of parts) {
                if (p.content && p.content.trim()) {
                    hasAnyContent = true;
                    break;
                }
            }
        }
        if (hasAnyContent) break;
    }

    if (!hasAnyContent) {
        return res.status(400).json({ success: false, message: 'Vui lòng nhập nội dung ít nhất một part.' });
    }

    // Insert exam_reviews row
    const insertReview = 'INSERT INTO exam_reviews (exam_date, location) VALUES (?, ?)';
    db.query(insertReview, [exam_date, location], (err, result) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ success: false, message: 'Database error' });
        }

        const reviewId = result.insertId;

        // Collect all parts to insert
        const values = [];
        for (const skill of Object.keys(skills)) {
            const parts = skills[skill];
            if (Array.isArray(parts)) {
                for (const p of parts) {
                    if (p.content && p.content.trim()) {
                        values.push([reviewId, skill, p.part_number, p.content]);
                    }
                }
            }
        }

        if (values.length === 0) {
            return res.json({ success: true, message: 'Đã lưu thành công!' });
        }

        const insertParts = 'INSERT INTO review_parts (review_id, skill, part_number, content) VALUES ?';
        db.query(insertParts, [values], (err) => {
            if (err) {
                console.error(err);
                return res.status(500).json({ success: false, message: 'Database error inserting parts' });
            }
            res.json({ success: true, message: 'Đã lưu thành công!' });
        });
    });
});

// Get approved reviews for homepage display (with pagination, sort, files)
app.get('/api/reviews/approved', (req, res) => {
    const { skill, sort, page } = req.query;
    const perPage = 9;
    const currentPage = parseInt(page) || 1;
    const sortOrder = sort === 'oldest' ? 'ASC' : 'DESC';

    // Step 1: Get total count of approved review IDs (for pagination)
    let countQuery = 'SELECT COUNT(DISTINCT r.id) AS total FROM exam_reviews r';
    let countParams = [];

    if (skill) {
        countQuery += ` INNER JOIN review_parts rp ON r.id = rp.review_id AND rp.skill = ? AND rp.content IS NOT NULL AND rp.content != ''`;
        countParams.push(skill);
    }
    countQuery += ` WHERE r.status = 'approved'`;

    db.query(countQuery, countParams, (err, countResults) => {
        if (err) {
            console.error(err);
            return res.status(500).json({ success: false, message: 'Database error' });
        }

        const total = countResults[0].total;
        const totalPages = Math.ceil(total / perPage) || 1;
        const offset = (currentPage - 1) * perPage;

        // Step 2: Get paginated review IDs
        let idsQuery;
        let idsParams = [];

        if (skill) {
            idsQuery = `
                SELECT DISTINCT r.id, r.exam_date
                FROM exam_reviews r
                INNER JOIN review_parts rp ON r.id = rp.review_id AND rp.skill = ? AND rp.content IS NOT NULL AND rp.content != ''
                WHERE r.status = 'approved'
                ORDER BY r.exam_date ${sortOrder}, r.id DESC
                LIMIT ? OFFSET ?
            `;
            idsParams = [skill, perPage, offset];
        } else {
            idsQuery = `
                SELECT r.id, r.exam_date
                FROM exam_reviews r
                WHERE r.status = 'approved'
                ORDER BY r.exam_date ${sortOrder}, r.id DESC
                LIMIT ? OFFSET ?
            `;
            idsParams = [perPage, offset];
        }

        db.query(idsQuery, idsParams, (err, idRows) => {
            if (err) {
                console.error(err);
                return res.status(500).json({ success: false, message: 'Database error' });
            }

            if (idRows.length === 0) {
                return res.json({ success: true, data: [], totalPages, currentPage });
            }

            const reviewIds = idRows.map(r => r.id);

            // Step 3: Fetch full data for those IDs
            const dataQuery = `
                SELECT r.*, rp.skill, rp.part_number, rp.content
                FROM exam_reviews r
                LEFT JOIN review_parts rp ON r.id = rp.review_id
                WHERE r.id IN (?)
                ORDER BY r.exam_date ${sortOrder}, r.id DESC, rp.skill, rp.part_number
            `;

            db.query(dataQuery, [reviewIds], (err, results) => {
                if (err) {
                    console.error(err);
                    return res.status(500).json({ success: false, message: 'Database error' });
                }

                // Group by Review ID
                const reviewsMap = new Map();
                // Preserve order from idRows
                idRows.forEach(row => {
                    reviewsMap.set(row.id, {
                        id: row.id,
                        exam_date: null,
                        location: null,
                        status: null,
                        skills: {}
                    });
                });

                results.forEach(row => {
                    const review = reviewsMap.get(row.id);
                    if (!review) return;
                    review.exam_date = row.exam_date;
                    review.location = row.location;
                    review.status = row.status;

                    if (row.skill) {
                        if (!review.skills[row.skill]) {
                            review.skills[row.skill] = [];
                        }
                        review.skills[row.skill].push({
                            part_number: row.part_number,
                            content: row.content
                        });
                    }
                });

                const data = Array.from(reviewsMap.values());
                res.json({ success: true, data, totalPages, currentPage });
            });
        });
    });
});



app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});
