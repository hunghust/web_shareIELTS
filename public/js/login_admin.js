document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('loginForm');
    const changePassModal = document.getElementById('changePassModal');
    const openChangePassModalBtn = document.getElementById('openChangePassModal');
    const closeBtn = document.querySelector('.close');
    const changePassForm = document.getElementById('changePassForm');

    // Login Logic
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('username').value;
        const password = document.getElementById('password').value;
        const messageDiv = document.getElementById('loginMessage');

        try {
            const response = await fetch('/api/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, password })
            });
            const data = await response.json();

            if (data.success) {
                localStorage.setItem('adminUser', JSON.stringify(data.user));
                sessionStorage.setItem('justLoggedIn', 'true');
                window.location.href = 'admin_management.html';
            } else {
                messageDiv.textContent = data.message;
            }
        } catch (error) {
            console.error('Error:', error);
            messageDiv.textContent = 'Có lỗi xảy ra.';
        }
    });

    // Modal Logic
    openChangePassModalBtn.onclick = () => {
        changePassModal.style.display = 'flex';
    }

    closeBtn.onclick = () => {
        changePassModal.style.display = 'none';
        document.getElementById('cpMessage').textContent = '';
        changePassForm.reset();
    }

    window.onclick = (event) => {
        if (event.target == changePassModal) {
            changePassModal.style.display = 'none';
        }
    }

    // Change Credentials Logic
    changePassForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('cp-username').value;
        const newUsername = document.getElementById('cp-newUsername').value.trim();
        const oldPassword = document.getElementById('cp-oldPassword').value;
        const newPassword = document.getElementById('cp-newPassword').value;
        const messageDiv = document.getElementById('cpMessage');

        // Validate at least one change
        if (!newUsername && !newPassword) {
            messageDiv.style.color = 'red';
            messageDiv.textContent = 'Vui lòng nhập tên đăng nhập mới hoặc mật khẩu mới.';
            return;
        }

        try {
            const response = await fetch('/api/change-credentials', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username, oldPassword, newUsername: newUsername || undefined, newPassword: newPassword || undefined })
            });
            const data = await response.json();

            if (data.success) {
                messageDiv.style.color = 'green';
                messageDiv.textContent = 'Cập nhật thành công!';
                setTimeout(() => {
                    changePassModal.style.display = 'none';
                    changePassForm.reset();
                    messageDiv.textContent = '';
                }, 2000);
            } else {
                messageDiv.style.color = 'red';
                messageDiv.textContent = data.message;
            }
        } catch (error) {
            messageDiv.style.color = 'red';
            messageDiv.textContent = 'Có lỗi xảy ra.';
        }
    });
});
