document.addEventListener('DOMContentLoaded', () => {

    // ===== CONSTANTS =====
    const SKILL_ORDER = ['Listening', 'Reading', 'Writing', 'Speaking'];
    const PARTS_COUNT = { Listening: 4, Reading: 3, Writing: 2, Speaking: 3 };

    // Helper: extract YYYY-MM-DD in local timezone (avoids UTC offset bug)
    function toLocalDateStr(d) {
        const date = new Date(d);
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    // Helper: format date for display in Vietnamese
    function formatDateVN(d) {
        const date = new Date(d);
        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();
        return `${day}/${month}/${year}`;
    }

    // ===== SUBMISSION FORM =====
    const submitSkillTabs = document.querySelectorAll('#submitSkillTabs .skill-tab-btn');
    const submitPartsArea = document.getElementById('submitPartsArea');
    const submitBtn = document.getElementById('submitBtn');
    const formError = document.getElementById('formError');

    // Store part content across tab switches
    const submissionData = {
        Listening: Array(4).fill(''),
        Reading: Array(3).fill(''),
        Writing: Array(2).fill(''),
        Speaking: Array(3).fill('')
    };

    let currentSubmitSkill = 'Listening';

    // Render part inputs for submission form
    function renderSubmitParts(skill) {
        // Save current tab content before switching
        saveCurrentSubmitParts();

        currentSubmitSkill = skill;
        const count = PARTS_COUNT[skill];
        submitPartsArea.innerHTML = '';

        for (let i = 0; i < count; i++) {
            const div = document.createElement('div');
            div.className = 'part-input';
            div.innerHTML = `
                <label>Part ${i + 1}</label>
                <textarea data-idx="${i}" placeholder="Nhập nội dung Part ${i + 1}...">${submissionData[skill][i] || ''}</textarea>
            `;
            submitPartsArea.appendChild(div);
        }
    }

    // Save textareas into submissionData
    function saveCurrentSubmitParts() {
        const textareas = submitPartsArea.querySelectorAll('textarea');
        textareas.forEach(ta => {
            const idx = parseInt(ta.dataset.idx);
            submissionData[currentSubmitSkill][idx] = ta.value;
        });
    }

    // Tab click handlers
    submitSkillTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            submitSkillTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            renderSubmitParts(tab.dataset.skill);
        });
    });

    // Initialize with Listening
    renderSubmitParts('Listening');

    // Submit button
    submitBtn.addEventListener('click', () => {
        saveCurrentSubmitParts();

        const examDate = document.getElementById('examDate').value;
        const location = document.getElementById('examLocation').value.trim();

        // Validation
        if (!examDate) {
            showFormError('Vui lòng chọn ngày thi.');
            return;
        }
        if (!location) {
            showFormError('Vui lòng nhập địa điểm thi.');
            return;
        }

        // Check at least one part has content
        let hasContent = false;
        for (const skill of SKILL_ORDER) {
            for (const val of submissionData[skill]) {
                if (val.trim()) {
                    hasContent = true;
                    break;
                }
            }
            if (hasContent) break;
        }

        if (!hasContent) {
            showFormError('Vui lòng nhập nội dung ít nhất một part đề thi.');
            return;
        }

        hideFormError();
        // Show confirm modal
        document.getElementById('confirmModal').style.display = 'flex';
    });

    function showFormError(msg) {
        formError.textContent = msg;
        formError.style.display = 'block';
    }

    function hideFormError() {
        formError.style.display = 'none';
    }

    // Confirm modal
    document.getElementById('confirmCancel').onclick = () => {
        document.getElementById('confirmModal').style.display = 'none';
    };

    document.getElementById('confirmSave').onclick = async () => {
        document.getElementById('confirmModal').style.display = 'none';

        saveCurrentSubmitParts();

        const examDate = document.getElementById('examDate').value;
        const location = document.getElementById('examLocation').value.trim();

        // Build skills object (only include parts with content)
        const skills = {};
        for (const skill of SKILL_ORDER) {
            const parts = [];
            const count = PARTS_COUNT[skill];
            for (let i = 0; i < count; i++) {
                if (submissionData[skill][i].trim()) {
                    parts.push({ part_number: i + 1, content: submissionData[skill][i] });
                }
            }
            if (parts.length > 0) {
                skills[skill] = parts;
            }
        }

        try {
            const res = await fetch('/api/reviews', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ exam_date: examDate, location, skills })
            });
            if (!res.ok) {
                const errData = await res.json().catch(() => null);
                showFormError(errData?.message || `Lỗi server (${res.status})`);
                return;
            }
            const data = await res.json();

            if (data.success) {
                // Show thank you modal
                document.getElementById('thankModal').style.display = 'flex';
            } else {
                showFormError(data.message || 'Có lỗi xảy ra.');
            }
        } catch (err) {
            console.error(err);
            showFormError('Lỗi kết nối. Vui lòng thử lại.');
        }
    };

    // Thank you modal — close reloads page
    document.getElementById('thankClose').onclick = () => {
        window.location.reload();
    };

    // Close modals on backdrop click
    window.addEventListener('click', (e) => {
        if (e.target === document.getElementById('confirmModal')) {
            document.getElementById('confirmModal').style.display = 'none';
        }
    });

    // ===== APPROVED REVIEWS DISPLAY =====
    const reviewsDisplay = document.getElementById('reviewsDisplay');
    const paginationContainer = document.getElementById('paginationContainer');
    const filterSort = document.getElementById('filterSort');
    const filterSkill = document.getElementById('filterSkill');
    const filterBtn = document.getElementById('filterBtn');
    const filterResetBtn = document.getElementById('filterResetBtn');

    let currentPage = 1;

    // Load and render approved reviews
    async function loadApprovedReviews(page = 1) {
        reviewsDisplay.innerHTML = '<p class="no-reviews-msg">Đang tải...</p>';
        paginationContainer.innerHTML = '';

        try {
            const params = new URLSearchParams();
            params.set('page', page);
            params.set('sort', filterSort.value || 'newest');
            if (filterSkill.value) params.set('skill', filterSkill.value);

            const res = await fetch('/api/reviews/approved?' + params.toString());
            if (!res.ok) {
                console.error('API error:', res.status, res.statusText);
                reviewsDisplay.innerHTML = `<p class="no-reviews-msg">Lỗi server (${res.status}). Vui lòng restart server.</p>`;
                return;
            }
            const data = await res.json();

            if (data.success) {
                currentPage = data.currentPage;
                renderReviewsGrid(data.data, data.totalPages, data.currentPage);
            } else {
                reviewsDisplay.innerHTML = '<p class="no-reviews-msg">Lỗi tải dữ liệu.</p>';
            }
        } catch (err) {
            console.error('Fetch error:', err);
            reviewsDisplay.innerHTML = '<p class="no-reviews-msg">Lỗi kết nối. Hãy đảm bảo server đang chạy.</p>';
        }
    }

    function renderReviewsGrid(reviews, totalPages, currentPage) {
        reviewsDisplay.innerHTML = '';

        if (reviews.length === 0) {
            reviewsDisplay.innerHTML = '<p class="no-reviews-msg">Chưa có đề thi.</p>';
            paginationContainer.innerHTML = '';
            return;
        }

        reviews.forEach(review => {
            const card = createReviewCard(review);
            reviewsDisplay.appendChild(card);
        });

        renderPagination(totalPages, currentPage);
    }

    function createReviewCard(review) {
        const card = document.createElement('div');
        card.className = 'review-display-card';

        // Header: date + location
        const dateStr = formatDateVN(toLocalDateStr(review.exam_date) + 'T00:00:00');
        const header = document.createElement('div');
        header.className = 'review-card-header';
        header.innerHTML = `<span class="review-date">📅 ${dateStr}</span> · <span class="review-location">📍 ${escapeHtml(review.location)}</span>`;
        card.appendChild(header);

        // Determine which skills have non-empty content
        const skillsWithContent = SKILL_ORDER.filter(skill => {
            const parts = review.skills[skill];
            return parts && parts.some(p => p.content && p.content.trim() !== '');
        });

        if (skillsWithContent.length === 0) {
            const noContent = document.createElement('div');
            noContent.style.cssText = 'color:#999;font-size:0.85rem;padding:8px 0;';
            noContent.textContent = 'Chưa có nội dung.';
            card.appendChild(noContent);
        } else {
            // Skill tabs
            const tabsDiv = document.createElement('div');
            tabsDiv.className = 'review-skill-tabs';

            const partsDiv = document.createElement('div');
            partsDiv.className = 'review-parts-content';

            // Default skill: filtered skill if exists, else highest priority
            const activeFilter = filterSkill.value;
            let defaultSkill = (activeFilter && skillsWithContent.includes(activeFilter)) ? activeFilter : skillsWithContent[0];

            skillsWithContent.forEach(skill => {
                const tabBtn = document.createElement('button');
                tabBtn.className = 'review-skill-tab';
                tabBtn.textContent = skill;
                tabBtn.dataset.skill = skill;

                tabBtn.addEventListener('click', () => {
                    if (tabBtn.classList.contains('active')) {
                        tabBtn.classList.remove('active');
                        partsDiv.classList.remove('show');
                        partsDiv.innerHTML = '';
                    } else {
                        tabsDiv.querySelectorAll('.review-skill-tab').forEach(t => t.classList.remove('active'));
                        tabBtn.classList.add('active');
                        renderReviewParts(partsDiv, review, skill);
                        partsDiv.classList.add('show');
                    }
                });

                tabsDiv.appendChild(tabBtn);
            });

            card.appendChild(tabsDiv);
            card.appendChild(partsDiv);

            // Auto-expand default skill
            const defaultTab = tabsDiv.querySelector(`[data-skill="${defaultSkill}"]`);
            if (defaultTab) defaultTab.click();
        }

        return card;
    }

    function renderReviewParts(container, review, skill) {
        container.innerHTML = '';
        const parts = review.skills[skill] || [];
        const sorted = parts.sort((a, b) => a.part_number - b.part_number);

        sorted.forEach(p => {
            if (!p.content || !p.content.trim()) return;
            const div = document.createElement('div');
            div.className = 'review-part-item';
            div.innerHTML = `
                <div class="part-label">Part ${p.part_number}</div>
                <div class="part-text">${escapeHtml(p.content)}</div>
            `;
            container.appendChild(div);
        });
    }

    function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }



    // ===== PAGINATION =====
    function renderPagination(totalPages, current) {
        paginationContainer.innerHTML = '';
        if (totalPages <= 1) return;

        // Previous button
        const prevBtn = document.createElement('button');
        prevBtn.textContent = '‹';
        prevBtn.disabled = current <= 1;
        prevBtn.onclick = () => loadApprovedReviews(current - 1);
        paginationContainer.appendChild(prevBtn);

        // Page numbers (show max 7 pages with ellipsis)
        const pages = getPageNumbers(current, totalPages);
        pages.forEach(p => {
            if (p === '...') {
                const dots = document.createElement('button');
                dots.textContent = '...';
                dots.disabled = true;
                dots.style.border = 'none';
                dots.style.background = 'transparent';
                paginationContainer.appendChild(dots);
            } else {
                const btn = document.createElement('button');
                btn.textContent = p;
                if (p === current) btn.classList.add('active');
                btn.onclick = () => loadApprovedReviews(p);
                paginationContainer.appendChild(btn);
            }
        });

        // Next button
        const nextBtn = document.createElement('button');
        nextBtn.textContent = '›';
        nextBtn.disabled = current >= totalPages;
        nextBtn.onclick = () => loadApprovedReviews(current + 1);
        paginationContainer.appendChild(nextBtn);
    }

    function getPageNumbers(current, total) {
        if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);

        const pages = [];
        if (current <= 4) {
            for (let i = 1; i <= 5; i++) pages.push(i);
            pages.push('...', total);
        } else if (current >= total - 3) {
            pages.push(1, '...');
            for (let i = total - 4; i <= total; i++) pages.push(i);
        } else {
            pages.push(1, '...', current - 1, current, current + 1, '...', total);
        }
        return pages;
    }

    // Filter handlers
    filterBtn.addEventListener('click', () => {
        loadApprovedReviews(1);
    });

    filterResetBtn.addEventListener('click', () => {
        filterSort.value = 'newest';
        filterSkill.value = '';
        loadApprovedReviews(1);
    });

    // ===== INIT =====
    loadApprovedReviews();

});
