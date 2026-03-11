document.addEventListener('DOMContentLoaded', () => {
    const reviewsTableBody = document.getElementById('reviewsTableBody');
    const paginationContainer = document.getElementById('adminPaginationContainer');
    const logoutBtn = document.getElementById('logoutBtn');
    const adminNameSpan = document.getElementById('adminName');

    // Filter elements
    const filterSort = document.getElementById('adminFilterSort');
    const filterStatus = document.getElementById('adminFilterStatus');
    const filterResetBtn = document.getElementById('adminFilterResetBtn');

    // Check Auth
    const adminUser = JSON.parse(localStorage.getItem('adminUser'));
    const justLoggedIn = sessionStorage.getItem('justLoggedIn');

    if (!adminUser || !justLoggedIn) {
        localStorage.removeItem('adminUser');
        sessionStorage.removeItem('justLoggedIn');
        window.location.href = 'login_admin.html';
        return;
    }
    sessionStorage.removeItem('justLoggedIn');
    adminNameSpan.textContent = `Xin chào, ${adminUser.username}`;

    logoutBtn.onclick = () => {
        localStorage.removeItem('adminUser');
        window.location.href = 'login_admin.html';
    };

    // Modals
    const editModal = document.getElementById('editModal');
    const deleteModal = document.getElementById('deleteModal');
    const approveModal = document.getElementById('approveModal');
    const closeEditModal = document.getElementById('closeEditModal');

    let currentReviewId = null;
    let currentReviewData = null;
    let allReviews = [];
    let currentPage = 1;
    const ITEMS_PER_PAGE = 10;

    closeEditModal.onclick = () => { editModal.style.display = 'none'; };
    window.onclick = (e) => {
        if (e.target == editModal) editModal.style.display = 'none';
        if (e.target == deleteModal) deleteModal.style.display = 'none';
        if (e.target == approveModal) approveModal.style.display = 'none';
    };

    // --- Filter & Sort Events ---
    filterSort.addEventListener('change', () => { currentPage = 1; renderTable(); });
    filterStatus.addEventListener('change', () => { currentPage = 1; renderTable(); });
    filterResetBtn.addEventListener('click', () => {
        filterSort.value = 'newest';
        filterStatus.value = '';
        currentPage = 1;
        renderTable();
    });

    // Load Reviews
    loadReviews();

    const SKILL_ORDER = ['Listening', 'Reading', 'Writing', 'Speaking'];

    function toLocalDateStr(d) {
        const date = new Date(d);
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
    }

    function formatDateVN(d) {
        const date = new Date(d);
        const day = String(date.getDate()).padStart(2, '0');
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const year = date.getFullYear();
        return `${day}/${month}/${year}`;
    }

    function escapeHtml(str) {
        const div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    async function loadReviews() {
        try {
            const res = await fetch('/api/admin/reviews');
            const data = await res.json();
            if (data.success) {
                allReviews = data.data;
                renderTable();
            } else {
                reviewsTableBody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:20px;color:#999;">Lỗi tải dữ liệu.</td></tr>';
            }
        } catch (err) {
            console.error(err);
            reviewsTableBody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:20px;color:#999;">Lỗi kết nối.</td></tr>';
        }
    }

    function getFilteredReviews() {
        let filtered = [...allReviews];

        // Filter by status
        const statusFilter = filterStatus.value;
        if (statusFilter) {
            filtered = filtered.filter(r => r.status === statusFilter);
        }

        // Sort
        const sortOrder = filterSort.value;
        filtered.sort((a, b) => {
            const dateA = new Date(a.exam_date);
            const dateB = new Date(b.exam_date);
            return sortOrder === 'oldest' ? dateA - dateB : dateB - dateA;
        });

        return filtered;
    }

    function renderTable() {
        const filtered = getFilteredReviews();
        const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE) || 1;

        if (currentPage > totalPages) currentPage = totalPages;

        const start = (currentPage - 1) * ITEMS_PER_PAGE;
        const pageItems = filtered.slice(start, start + ITEMS_PER_PAGE);

        reviewsTableBody.innerHTML = '';

        if (filtered.length === 0) {
            reviewsTableBody.innerHTML = '<tr><td colspan="5" style="text-align:center;padding:20px;color:#999;">Không có đề thi nào.</td></tr>';
            paginationContainer.innerHTML = '';
            return;
        }

        pageItems.forEach(r => {
            const tr = document.createElement('tr');

            // Date
            const dateStr = formatDateVN(toLocalDateStr(r.exam_date) + 'T00:00:00');
            const tdDate = document.createElement('td');
            tdDate.textContent = dateStr;
            tr.appendChild(tdDate);

            // Location
            const tdLoc = document.createElement('td');
            tdLoc.textContent = r.location;
            tr.appendChild(tdLoc);

            // Skills (badges for skills that have content)
            const tdSkills = document.createElement('td');
            const skillsDiv = document.createElement('div');
            skillsDiv.className = 'skill-badges';
            const skillsWithContent = SKILL_ORDER.filter(skill => {
                const parts = r.skills[skill];
                return parts && parts.some(p => p.content && p.content.trim() !== '');
            });
            skillsWithContent.forEach(skill => {
                const badge = document.createElement('span');
                badge.className = 'skill-badge';
                badge.textContent = skill;
                skillsDiv.appendChild(badge);
            });
            if (skillsWithContent.length === 0) {
                skillsDiv.innerHTML = '<span style="color:#aaa;font-size:0.78rem;">—</span>';
            }
            tdSkills.appendChild(skillsDiv);
            tr.appendChild(tdSkills);

            // Status
            const tdStatus = document.createElement('td');
            const statusClass = r.status === 'approved' ? 'status-approved' : 'status-pending';
            const statusText = r.status === 'approved' ? 'Đã duyệt' : 'Chờ duyệt';
            tdStatus.innerHTML = `<span class="status-badge ${statusClass}">${statusText}</span>`;
            tr.appendChild(tdStatus);

            // Actions
            const tdActions = document.createElement('td');
            const actionsDiv = document.createElement('div');
            actionsDiv.className = 'table-actions';

            // Edit button
            const editBtn = document.createElement('button');
            editBtn.className = 'btn btn-outline';
            editBtn.textContent = 'Sửa';
            editBtn.onclick = (e) => {
                e.stopPropagation();
                openEditModal(r);
            };
            actionsDiv.appendChild(editBtn);

            // Delete button
            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'btn btn-outline';
            deleteBtn.style.cssText = 'color:var(--error-color);border-color:var(--error-color);';
            deleteBtn.textContent = 'Xoá';
            deleteBtn.onclick = (e) => {
                e.stopPropagation();
                currentReviewId = r.id;
                deleteModal.style.display = 'flex';
            };
            actionsDiv.appendChild(deleteBtn);

            // Approve button (only for pending)
            if (r.status === 'pending') {
                const approveBtn = document.createElement('button');
                approveBtn.className = 'btn btn-primary';
                approveBtn.textContent = 'Duyệt';
                approveBtn.style.fontSize = '0.78rem';
                approveBtn.style.padding = '5px 12px';
                approveBtn.onclick = (e) => {
                    e.stopPropagation();
                    currentReviewId = r.id;
                    approveModal.style.display = 'flex';
                };
                actionsDiv.appendChild(approveBtn);
            }

            tdActions.appendChild(actionsDiv);
            tr.appendChild(tdActions);

            // Click row to open edit modal
            tr.onclick = () => openEditModal(r);

            reviewsTableBody.appendChild(tr);
        });

        renderPagination(totalPages, currentPage);
    }

    function openEditModal(r) {
        const review = allReviews.find(rv => rv.id === r.id);
        if (review) {
            currentReviewId = r.id;
            currentReviewData = review;
            populateEditModal(review);
            editModal.style.display = 'flex';
        }
    }

    function renderPagination(totalPages, current) {
        paginationContainer.innerHTML = '';
        if (totalPages <= 1) return;

        // Previous
        const prevBtn = document.createElement('button');
        prevBtn.textContent = '‹';
        prevBtn.disabled = current <= 1;
        prevBtn.onclick = () => { currentPage = current - 1; renderTable(); };
        paginationContainer.appendChild(prevBtn);

        // Page numbers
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
                btn.onclick = () => { currentPage = p; renderTable(); };
                paginationContainer.appendChild(btn);
            }
        });

        // Next
        const nextBtn = document.createElement('button');
        nextBtn.textContent = '›';
        nextBtn.disabled = current >= totalPages;
        nextBtn.onclick = () => { currentPage = current + 1; renderTable(); };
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

    // --- Edit Modal Logic ---
    const partsCountMap = { 'Listening': 4, 'Reading': 3, 'Writing': 2, 'Speaking': 3 };
    let editBuffer = {};

    function populateEditModal(review) {
        const partsContainer = document.getElementById('partsContainer');
        const skillTabs = document.querySelectorAll('#skillTabs .skill-tab');

        editBuffer = {};
        SKILL_ORDER.forEach(skill => {
            const count = partsCountMap[skill] || 3;
            const existingParts = review.skills[skill] || [];
            editBuffer[skill] = [];
            for (let i = 1; i <= count; i++) {
                const p = existingParts.find(x => x.part_number === i);
                editBuffer[skill].push(p ? (p.content || '') : '');
            }
        });

        skillTabs.forEach(tab => {
            const skillName = tab.dataset.skill;
            const hasData = review.skills[skillName] && review.skills[skillName].some(p => p.content && p.content.trim() !== '');
            tab.style.fontWeight = hasData ? 'bold' : 'normal';

            tab.onclick = () => {
                saveCurrentTabToBuffer();
                if (tab.classList.contains('active')) {
                    tab.classList.remove('active');
                    partsContainer.innerHTML = '';
                    partsContainer.style.display = 'none';
                } else {
                    skillTabs.forEach(t => t.classList.remove('active'));
                    tab.classList.add('active');
                    partsContainer.style.display = 'block';
                    renderPartsInput(skillName);
                }
            };
        });

        skillTabs.forEach(t => t.classList.remove('active'));
        const listeningTab = document.querySelector('#skillTabs .skill-tab[data-skill="Listening"]');
        if (listeningTab) listeningTab.click();
    }

    function saveCurrentTabToBuffer() {
        const activeTab = document.querySelector('#skillTabs .skill-tab.active');
        if (!activeTab) return;
        const skill = activeTab.dataset.skill;
        const inputs = document.querySelectorAll('#partsContainer textarea');
        if (inputs.length === 0) return;
        inputs.forEach(input => {
            const idx = parseInt(input.dataset.part) - 1;
            if (editBuffer[skill]) {
                editBuffer[skill][idx] = input.value;
            }
        });
    }

    function renderPartsInput(skill) {
        const partsContainer = document.getElementById('partsContainer');
        partsContainer.innerHTML = '';
        const count = partsCountMap[skill] || 3;
        const buffered = editBuffer[skill] || [];

        for (let i = 1; i <= count; i++) {
            const wrapper = document.createElement('div');
            wrapper.className = 'part-content';
            const label = document.createElement('label');
            label.textContent = `Part ${i}`;
            label.style.fontWeight = 'bold';
            const textarea = document.createElement('textarea');
            textarea.dataset.part = i;
            textarea.value = buffered[i - 1] || '';
            wrapper.appendChild(label);
            wrapper.appendChild(textarea);
            partsContainer.appendChild(wrapper);
        }
    }

    function getChangedSkills() {
        saveCurrentTabToBuffer();
        const changed = [];
        for (const skill of SKILL_ORDER) {
            const count = partsCountMap[skill] || 3;
            const existingParts = (currentReviewData.skills[skill] || []);
            const originals = [];
            for (let i = 1; i <= count; i++) {
                const p = existingParts.find(x => x.part_number === i);
                originals.push(p ? (p.content || '') : '');
            }
            const buffered = editBuffer[skill] || [];
            let isDifferent = false;
            for (let i = 0; i < count; i++) {
                if ((originals[i] || '') !== (buffered[i] || '')) {
                    isDifferent = true;
                    break;
                }
            }
            if (isDifferent) {
                const parts = [];
                for (let i = 0; i < count; i++) {
                    parts.push({ part_number: i + 1, content: buffered[i] || '' });
                }
                changed.push({ skill, parts });
            }
        }
        return changed;
    }

    // Save Edit
    document.getElementById('saveEditBtn').onclick = async () => {
        if (!currentReviewId) {
            editModal.style.display = 'none';
            return;
        }
        const changedSkills = getChangedSkills();

        if (changedSkills.length === 0) {
            editModal.style.display = 'none';
            return;
        }

        try {
            for (const { skill, parts } of changedSkills) {
                await fetch(`/api/admin/reviews/${currentReviewId}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ skill, parts })
                });
            }
            editModal.style.display = 'none';
            loadReviews();
        } catch (err) {
            console.error(err);
            alert('Lỗi kết nối');
        }
    };

    // Delete
    document.getElementById('cancelDelete').onclick = () => deleteModal.style.display = 'none';
    document.getElementById('confirmDelete').onclick = async () => {
        if (!currentReviewId) return;
        try {
            const res = await fetch(`/api/admin/reviews/${currentReviewId}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) {
                deleteModal.style.display = 'none';
                loadReviews();
            } else {
                alert('Lỗi: ' + data.message);
            }
        } catch (err) {
            alert('Lỗi kết nối');
        }
    };

    // Approve
    document.getElementById('cancelApprove').onclick = () => approveModal.style.display = 'none';
    document.getElementById('confirmApprove').onclick = async () => {
        if (!currentReviewId) return;
        try {
            const res = await fetch(`/api/admin/reviews/${currentReviewId}/approve`, { method: 'PATCH' });
            const data = await res.json();
            if (data.success) {
                approveModal.style.display = 'none';
                loadReviews();
            } else {
                alert('Lỗi: ' + data.message);
            }
        } catch (err) {
            alert('Lỗi kết nối');
        }
    };

});
