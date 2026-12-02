(() => {
    "use strict";

    // ==========================================
    // 1. CONFIGURATION
    // ==========================================

    const API_BASE =
        "https://fancy-frost-c609.khaingo-hoian-danang34.workers.dev/api";

    const TOKEN_KEY = "winn_control_token";

    const $ = id => document.getElementById(id);

    let currentUser = null;
    let isAuthenticated = false;

    const pages = {
        overview: ["Tổng quan", "Tổng quan hệ thống"],
        accounts: ["Tài khoản", "Quản lý tài khoản"],
        products: ["Sản phẩm", "Quản lý sản phẩm"],
        logs: ["Nhật ký", "Nhật ký hoạt động"]
    };

    // ==========================================
    // 2. API BRIDGE
    // ==========================================

    async function api(endpoint, options = {}) {
        const token = localStorage.getItem(TOKEN_KEY);

        const headers = {
            "Content-Type": "application/json",
            ...(options.headers || {})
        };

        if (token) {
            headers.Authorization = `Bearer ${token}`;
        }

        let response;

        try {
            response = await fetch(API_BASE + endpoint, {
                ...options,
                headers
            });
        } catch {
            throw new Error(
                "Không thể kết nối máy chủ. Hãy kiểm tra kết nối mạng."
            );
        }

        const data = await response.json().catch(() => ({}));

        if (response.status === 401) {
            if (endpoint !== "/auth/login") {
                forceLogout();
            }

            throw new Error(
                data.message || "Phiên đăng nhập không hợp lệ."
            );
        }

        if (response.status === 404) {
            throw new Error(
                "Không tìm thấy API: " + endpoint
            );
        }

        if (!response.ok) {
            throw new Error(
                data.message || `Lỗi máy chủ (${response.status}).`
            );
        }

        return data;
    }

    // ==========================================
    // 3. UTILITIES
    // ==========================================

    function toast(message) {
        const element = $("toast");

        if (!element) return;

        element.textContent = message;
        element.classList.add("show");

        clearTimeout(toast.timer);

        toast.timer = setTimeout(() => {
            element.classList.remove("show");
        }, 2800);
    }

    function setLoginError(message = "") {
        if ($("loginError")) {
            $("loginError").textContent = message;
        }
    }

    function setLoading(button, loading, text = "Đang xử lý...") {
        if (!button) return;

        if (loading) {
            button.dataset.oldText = button.textContent;
            button.textContent = text;
            button.disabled = true;
        } else {
            button.textContent =
                button.dataset.oldText || button.textContent;

            button.disabled = false;
        }
    }

    // ==========================================
    // 4. AUTHENTICATION
    // ==========================================

    function showLogin() {
        isAuthenticated = false;
        currentUser = null;

        $("dashboard")?.classList.add("hidden");
        $("loginScreen")?.classList.remove("hidden");
    }

    function forceLogout() {
        localStorage.removeItem(TOKEN_KEY);
        showLogin();

        if ($("password")) {
            $("password").value = "";
        }
    }

    async function login(event) {
        event.preventDefault();

        setLoginError();

        const button = $("loginForm")?.querySelector(
            'button[type="submit"]'
        );

        setLoading(button, true, "Đang đăng nhập...");

        try {
            const result = await api("/auth/login", {
                method: "POST",

                body: JSON.stringify({
                    username: $("username").value.trim(),
                    password: $("password").value
                })
            });

            if (!result.success || !result.token) {
                throw new Error(
                    result.message || "Không nhận được access token."
                );
            }

            localStorage.setItem(TOKEN_KEY, result.token);

            // Kiểm tra token thực sự hợp lệ
            const verification = await api("/auth/me");

            if (!verification.success) {
                throw new Error("Không thể xác thực phiên đăng nhập.");
            }

            showDashboard(
                verification.user || verification
            );

            $("password").value = "";

            toast("Đăng nhập thành công.");

        } catch (error) {
            localStorage.removeItem(TOKEN_KEY);
            showLogin();
            setLoginError(error.message);

        } finally {
            setLoading(button, false);
        }
    }

    async function checkSession() {
        // Luôn khóa Dashboard trước khi kiểm tra
        showLogin();

        const token = localStorage.getItem(TOKEN_KEY);

        if (!token) return;

        try {
            const result = await api("/auth/me");

            if (!result.success) {
                throw new Error("Phiên đăng nhập không hợp lệ.");
            }

            showDashboard(result.user || result);

        } catch {
            forceLogout();
        }
    }

    function showDashboard(user) {
        if (!user) {
            forceLogout();
            return;
        }

        currentUser = user;
        isAuthenticated = true;

        $("loginScreen")?.classList.add("hidden");
        $("dashboard")?.classList.remove("hidden");

        if ($("adminName")) {
            $("adminName").textContent =
                user.displayName ||
                user.display_name ||
                user.username ||
                "Administrator";
        }

        if ($("adminRole")) {
            $("adminRole").textContent =
                user.role || "viewer";
        }

        // Ẩn các chức năng dành riêng cho Owner
        document.querySelectorAll("[data-owner-only]").forEach(el => {
            el.classList.toggle(
                "hidden",
                user.role !== "owner"
            );
        });

        navigate("overview");
        loadOverview();
    }

    function logout() {
        forceLogout();
        toast("Đã đăng xuất.");
    }

    // ==========================================
    // 5. AUTHORIZATION
    // ==========================================

    function requireOwner() {
        if (!isAuthenticated || currentUser?.role !== "owner") {
            toast("Cậu không có quyền thực hiện thao tác này.");
            return false;
        }

        return true;
    }

    // ==========================================
    // 6. NAVIGATION
    // ==========================================

    function navigate(page) {
        if (!isAuthenticated) {
            forceLogout();
            return;
        }

        if (!pages[page]) return;

        Object.keys(pages).forEach(key => {
            const element = $(key);

            if (element) {
                element.classList.toggle(
                    "hidden",
                    key !== page
                );
            }
        });

        document.querySelectorAll(".nav").forEach(button => {
            button.classList.toggle(
                "active",
                button.dataset.page === page
            );
        });

        if ($("breadcrumb")) {
            $("breadcrumb").textContent = pages[page][0];
        }

        if ($("pageTitle")) {
            $("pageTitle").textContent = pages[page][1];
        }

        if (page === "accounts") {
            loadAccounts();
        }

        if (page === "overview") {
            loadOverview();
        }
    }

    // ==========================================
    // 7. OVERVIEW
    // ==========================================

    async function loadOverview() {
        if (!isAuthenticated) return;

        if ($("apiStatus")) {
            $("apiStatus").textContent = "Đang kết nối...";
        }

        try {
            const result = await api("/health");

            if ($("apiStatus")) {
                $("apiStatus").textContent =
                    result.success ? "Online" : "Offline";
            }

            if ($("apiDescription")) {
                $("apiDescription").textContent =
                    result.database === "connected"
                        ? "Máy chủ và cơ sở dữ liệu đang hoạt động."
                        : "Không thể kết nối cơ sở dữ liệu.";
            }

        } catch (error) {
            if ($("apiStatus")) {
                $("apiStatus").textContent = "Offline";
            }

            if ($("apiDescription")) {
                $("apiDescription").textContent = error.message;
            }
        }

        if (currentUser?.role === "owner") {
            try {
                const result = await api("/admin/users");

                if ($("totalUsers")) {
                    $("totalUsers").textContent =
                        result.users?.length ?? 0;
                }

                if ($("activeUsers")) {
                    $("activeUsers").textContent =
                        result.users?.filter(
                            user => Number(user.active) === 1
                        ).length ?? 0;
                }

            } catch {
                // Không làm gián đoạn Dashboard
            }
        }
    }

    // ==========================================
    // 8. ACCOUNT MANAGEMENT
    // ==========================================

    async function loadAccounts() {
        if (!isAuthenticated || !requireOwner()) return;

        const list = $("accountsList");

        if (!list) return;

        list.innerHTML = `
            <tr>
                <td colspan="4">Đang tải dữ liệu...</td>
            </tr>
        `;

        try {
            const result = await api("/admin/users");

            if (!Array.isArray(result.users)) {
                throw new Error("Dữ liệu tài khoản không hợp lệ.");
            }

            renderAccounts(result.users);

        } catch (error) {
            list.innerHTML = `
                <tr>
                    <td colspan="4">
                        ${escapeHTML(error.message)}
                    </td>
                </tr>
            `;
        }
    }

    function renderAccounts(users) {
        const list = $("accountsList");

        if (!list) return;

        if (!users.length) {
            list.innerHTML = `
                <tr>
                    <td colspan="4">Chưa có tài khoản.</td>
                </tr>
            `;
            return;
        }

        list.innerHTML = users.map(user => {
            const active = Number(user.active) === 1;
            const isOwner = user.role === "owner";

            return `
                <tr>
                    <td>
                        <strong>${escapeHTML(user.username)}</strong>
                        <br>
                        <small>${escapeHTML(user.display_name)}</small>
                    </td>

                    <td>${escapeHTML(user.role)}</td>

                    <td>
                        ${active ? "Hoạt động" : "Đã khóa"}
                    </td>

                    <td>
                        ${
                            isOwner
                                ? "Tài khoản hệ thống"
                                : `
                                    <button
                                        data-action="role"
                                        data-id="${escapeHTML(user.id)}"
                                        data-role="${escapeHTML(user.role)}"
                                    >
                                        Đổi vai trò
                                    </button>

                                    <button
                                        data-action="status"
                                        data-id="${escapeHTML(user.id)}"
                                        data-active="${active ? "1" : "0"}"
                                    >
                                        ${active ? "Khóa" : "Mở khóa"}
                                    </button>
                                `
                        }
                    </td>
                </tr>
            `;
        }).join("");
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[char]);
    }

    // ==========================================
    // 9. CREATE ACCOUNT
    // ==========================================

    async function createAccount(event) {
        event.preventDefault();

        if (!requireOwner()) return;

        const button = $("accountForm")?.querySelector(
            'button[type="submit"]'
        );

        setLoading(button, true, "Đang tạo...");

        try {
            const result = await api("/admin/users", {
                method: "POST",

                body: JSON.stringify({
                    displayName: $("newDisplayName").value.trim(),
                    username: $("newUsername").value.trim(),
                    password: $("newPassword").value,
                    role: $("newRole").value
                })
            });

            toast(result.message || "Đã tạo tài khoản.");

            $("accountForm").reset();

            $("accountDialog")?.close();

            await loadAccounts();

        } catch (error) {
            toast(error.message);

        } finally {
            setLoading(button, false);
        }
    }

    // ==========================================
    // 10. CHANGE ROLE
    // ==========================================

    async function changeRole(id, oldRole) {
        if (!requireOwner()) return;

        const newRole =
            oldRole === "admin" ? "viewer" : "admin";

        if (!confirm(
            `Đổi vai trò tài khoản này thành ${newRole}?`
        )) return;

        try {
            const result = await api(
                `/admin/users/${encodeURIComponent(id)}/role`,
                {
                    method: "PATCH",
                    body: JSON.stringify({
                        role: newRole
                    })
                }
            );

            toast(result.message || "Đã cập nhật vai trò.");

            await loadAccounts();

        } catch (error) {
            toast(error.message);
        }
    }

    // ==========================================
    // 11. LOCK / UNLOCK ACCOUNT
    // ==========================================

    async function changeStatus(id, active) {
        if (!requireOwner()) return;

        const newStatus = active ? 0 : 1;

        if (!confirm(
            newStatus
                ? "Mở khóa tài khoản này?"
                : "Khóa tài khoản này?"
        )) return;

        try {
            const result = await api(
                `/admin/users/${encodeURIComponent(id)}/status`,
                {
                    method: "PATCH",
                    body: JSON.stringify({
                        active: newStatus
                    })
                }
            );

            toast(result.message || "Đã cập nhật trạng thái.");

            await loadAccounts();

        } catch (error) {
            toast(error.message);
        }
    }

    // ==========================================
    // 12. ACCOUNT EVENTS
    // ==========================================

    function handleAccountAction(event) {
        const button = event.target.closest("[data-action]");

        if (!button) return;

        const id = button.dataset.id;

        if (button.dataset.action === "role") {
            changeRole(id, button.dataset.role);
        }

        if (button.dataset.action === "status") {
            changeStatus(
                id,
                button.dataset.active === "1"
            );
        }
    }

    // ==========================================
    // 13. EVENT LISTENERS
    // ==========================================

    $("loginForm")?.addEventListener("submit", login);

    $("logoutBtn")?.addEventListener("click", logout);

    $("accountForm")?.addEventListener(
        "submit",
        createAccount
    );

    $("addAccountBtn")?.addEventListener("click", () => {
        if (!requireOwner()) return;

        $("accountDialog")?.showModal();
    });

    $("closeModal")?.addEventListener("click", () => {
        $("accountDialog")?.close();
    });

    $("cancelModal")?.addEventListener("click", () => {
        $("accountDialog")?.close();
    });

    $("refreshAccounts")?.addEventListener("click", loadAccounts);

    $("accountsList")?.addEventListener(
        "click",
        handleAccountAction
    );

    document.querySelectorAll(".nav").forEach(button => {
        button.addEventListener("click", () => {
            navigate(button.dataset.page);
        });
    });

    // ==========================================
    // 14. INITIALIZATION
    // ==========================================
        // ==========================================
    // 13.5 PRODUCT NAVIGATION
    // ==========================================

    document.querySelectorAll("[data-product]").forEach(button => {
        button.addEventListener("click", () => {

            if (!isAuthenticated) {
                forceLogout();
                return;
            }

            const product = button.dataset.product;

            if (product === "ed") {
                window.location.href = "ed-config/index.html";
                return;
            }

            if (product === "typography") {
                toast("WINN Typography chưa được triển khai.");
            }

        });
    });
    // Khóa Dashboard ngay khi khởi chạy
    showLogin();

    // Chỉ mở Dashboard sau khi backend xác thực token
    checkSession();

})();
