"use strict";

// ==========================================
// WINN E/D CONFIGURATION
// Version: 2.1.0
// Cloudflare Workers + D1
// ==========================================


// ==========================================
// 1. API CONFIGURATION
// ==========================================

const API_BASE =
    "https://fancy-frost-c609.khaingo-hoian-danang34.workers.dev/api";

const TOKEN_KEY = "winn_control_token";

const $ = id => document.getElementById(id);


// ==========================================
// 2. DEFAULT CONFIGURATION
// ==========================================

const DEFAULT_CONFIG = {
    systemName: "WINN E/D",

    encodeEnabled: true,
    decodeEnabled: true,

    defaultMode: "encode",

    uppercase: false,
    preserveSpaces: true,
    questionSuffix: '&"99?>',

    trimOutput: true,
    outputFormat: "original",

    autoCopy: false,
    animations: true,

    maintenanceMode: false,
    maintenanceMessage: "",

    consumerEnabled: true
};


// ==========================================
// 3. ELEMENTS
// ==========================================

const saveButton = $("saveButton");
const resetButton = $("resetButton");
const backButton = $("backButton");

const saveStatus = $("saveStatus");
const saveDot = $("saveDot");
const toast = $("toast");


// ==========================================
// 4. APPLICATION STATE
// ==========================================

let config = { ...DEFAULT_CONFIG };

let isAuthenticated = false;
let isSaving = false;
let isDirty = false;
let isInitialized = false;


// ==========================================
// 5. FORM ELEMENTS
// ==========================================

const fields = {
    systemName: $("systemName"),
    defaultMode: $("defaultMode"),

    consumerEnabled: $("consumerEnabled"),

    uppercase: $("uppercase"),
    preserveSpaces: $("preserveSpaces"),
    questionSuffix: $("questionSuffix"),

    trimOutput: $("trimOutput"),
    outputFormat: $("outputFormat"),

    autoCopy: $("autoCopy"),
    animations: $("animations")
};


// ==========================================
// 6. API HELPER
// ==========================================

async function apiRequest(endpoint, options = {}) {

    const token = localStorage.getItem(TOKEN_KEY);

    const headers = {
        "Content-Type": "application/json",
        ...(options.headers || {})
    };

    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    const response = await fetch(
        `${API_BASE}${endpoint}`,
        {
            ...options,
            headers,
            cache: "no-store"
        }
    );

    let result;

    try {
        result = await response.json();
    } catch {
        throw new Error(
            "Phản hồi từ máy chủ không hợp lệ."
        );
    }

    if (!response.ok || !result.success) {

        if (response.status === 401) {

            localStorage.removeItem(TOKEN_KEY);

            redirectToLogin();

            throw new Error(
                "Phiên đăng nhập đã hết hạn."
            );
        }

        if (response.status === 403) {

            throw new Error(
                "Tài khoản không có quyền Owner để quản lý cấu hình."
            );
        }

        throw new Error(
            result.message || "Không thể kết nối máy chủ."
        );
    }

    return result;
}


// ==========================================
// 7. AUTHENTICATION
// ==========================================

async function verifySession() {

    const token = localStorage.getItem(TOKEN_KEY);

    if (!token) {

        redirectToLogin();

        return false;
    }

    try {

        await apiRequest("/auth/me");

        isAuthenticated = true;

        return true;

    } catch (error) {

        console.error(
            "Authentication error:",
            error
        );

        if (
            error.message.includes("quyền Owner")
        ) {

            showToast(error.message);

            setTimeout(() => {
                redirectToLogin();
            }, 1800);

            return false;
        }

        localStorage.removeItem(TOKEN_KEY);

        redirectToLogin();

        return false;
    }
}


function redirectToLogin() {

    window.location.replace("../index.html");
}


// ==========================================
// 8. LOAD CONFIGURATION FROM D1
// ==========================================

async function loadConfiguration() {

    try {

        const result = await apiRequest(
            "/admin/ed-config"
        );

        if (
            !result.config ||
            typeof result.config !== "object"
        ) {

            throw new Error(
                "Dữ liệu cấu hình từ máy chủ không hợp lệ."
            );
        }

        config = {
            ...DEFAULT_CONFIG,
            ...result.config
        };

        renderConfiguration();

        updateStorageStatus(true);

        console.log(
            "WINN E/D configuration loaded from D1."
        );

        return true;

    } catch (error) {

        console.error(
            "Configuration loading error:",
            error
        );

        updateStorageStatus(false);

        showToast(
            error.message || "Không thể tải cấu hình."
        );

        return false;
    }
}


// ==========================================
// 9. RENDER CONFIGURATION
// ==========================================

function renderConfiguration() {

    for (const key in fields) {

        const element = fields[key];

        if (!element) continue;

        if (element.type === "checkbox") {

            element.checked = config[key] === true;

        } else {

            element.value = config[key] ?? "";
        }
    }

    isDirty = false;

    setSavedStatus();
}


// ==========================================
// 10. READ CONFIGURATION
// ==========================================

function readConfiguration() {

    // Giữ nguyên những cấu hình
    // không có trường nhập trên giao diện.

    const result = {
        ...config
    };

    for (const key in fields) {

        const element = fields[key];

        if (!element) continue;

        if (element.type === "checkbox") {

            result[key] = element.checked;

        } else {

            result[key] = element.value;
        }
    }

    // Đảm bảo trạng thái Consumer là Boolean.

    result.consumerEnabled =
        fields.consumerEnabled
            ? fields.consumerEnabled.checked
            : config.consumerEnabled === true;

    return result;
}


// ==========================================
// 11. SAVE CONFIGURATION TO D1
// ==========================================

async function saveConfiguration() {

    if (
        !isAuthenticated ||
        !isInitialized ||
        isSaving
    ) {
        return;
    }

    const newConfig = readConfiguration();

    if (!newConfig.systemName.trim()) {

        showToast(
            "Tên hệ thống không được để trống."
        );

        return;
    }

    isSaving = true;

    saveButton.disabled = true;

    saveButton.textContent = "Đang lưu...";

    try {

        const result = await apiRequest(
            "/admin/ed-config",
            {
                method: "PATCH",

                body: JSON.stringify(newConfig)
            }
        );

        if (
            !result.config ||
            typeof result.config !== "object"
        ) {

            throw new Error(
                "Máy chủ không trả về cấu hình hợp lệ."
            );
        }

        config = {
            ...DEFAULT_CONFIG,
            ...result.config
        };

        renderConfiguration();

        updateStorageStatus(true);

        showToast(
            config.consumerEnabled
                ? "Đã lưu cấu hình. Consumer đang được bật."
                : "Đã lưu cấu hình. Consumer đã bị khóa."
        );

        console.log(
            "Configuration saved successfully."
        );

    } catch (error) {

        console.error(
            "Save error:",
            error
        );

        showToast(
            error.message || "Không thể lưu cấu hình."
        );

    } finally {

        isSaving = false;

        saveButton.disabled = false;

        saveButton.textContent = "Lưu thay đổi";
    }
}


// ==========================================
// 12. RESET CONFIGURATION
// ==========================================

async function resetConfiguration() {

    if (
        !isAuthenticated ||
        !isInitialized ||
        isSaving
    ) {
        return;
    }

    const confirmed = confirm(
        "Cậu có chắc muốn khôi phục toàn bộ cấu hình mặc định?"
    );

    if (!confirmed) return;

    config = {
        ...DEFAULT_CONFIG
    };

    renderConfiguration();

    markDirty();

    await saveConfiguration();
}


// ==========================================
// 13. SAVE STATUS
// ==========================================

function markDirty() {

    if (!isInitialized) return;

    isDirty = true;

    saveStatus.textContent =
        "Có thay đổi chưa lưu";

    saveDot.classList.add("dirty");
}


function setSavedStatus() {

    isDirty = false;

    saveStatus.textContent =
        "Đã lưu cấu hình";

    saveDot.classList.remove("dirty");
}


// ==========================================
// 14. STORAGE STATUS
// ==========================================

function updateStorageStatus(connected) {

    const storageItems = document.querySelectorAll(
        ".storage-info"
    );

    if (storageItems.length >= 3) {

        // LOCAL STORAGE

        const localStorageItem = storageItems[0];

        const localDescription =
            localStorageItem.querySelector("p");

        const localBadge =
            localStorageItem.querySelector(".storage-badge");

        if (localDescription) {

            localDescription.textContent =
                "Không sử dụng để lưu cấu hình hệ thống.";
        }

        if (localBadge) {

            localBadge.textContent = "NOT USED";

            localBadge.classList.add("inactive");
        }


        // CLOUDFLARE WORKER

        const workerItem = storageItems[1];

        const workerDescription =
            workerItem.querySelector("p");

        const workerBadge =
            workerItem.querySelector(".storage-badge");

        if (workerDescription) {

            workerDescription.textContent =
                connected
                    ? "Đã kết nối và xác thực phiên đăng nhập."
                    : "Không thể kết nối hoặc xác thực với Worker.";
        }

        if (workerBadge) {

            workerBadge.textContent =
                connected ? "CONNECTED" : "DISCONNECTED";

            workerBadge.classList.toggle(
                "inactive",
                !connected
            );
        }


        // CLOUDFLARE D1

        const databaseItem = storageItems[2];

        const databaseDescription =
            databaseItem.querySelector("p");

        const databaseBadge =
            databaseItem.querySelector(".storage-badge");

        if (databaseDescription) {

            databaseDescription.textContent =
                connected
                    ? "Cấu hình được lưu tập trung trên cơ sở dữ liệu D1."
                    : "Chưa xác nhận được kết nối cơ sở dữ liệu.";
        }

        if (databaseBadge) {

            databaseBadge.textContent =
                connected ? "CONNECTED" : "DISCONNECTED";

            databaseBadge.classList.toggle(
                "inactive",
                !connected
            );
        }
    }


    // HEADER STATUS

    const connectionStatus = document.querySelector(
        ".connection-status"
    );

    if (connectionStatus) {

        connectionStatus.innerHTML = `
            <span class="status-dot"></span>
            ${connected
                ? "Backend connected"
                : "Backend disconnected"
            }
        `;
    }
}


// ==========================================
// 15. TOAST
// ==========================================

let toastTimeout;

function showToast(message) {

    if (!toast) return;

    toast.textContent = message;

    toast.classList.add("show");

    clearTimeout(toastTimeout);

    toastTimeout = setTimeout(() => {

        toast.classList.remove("show");

    }, 2500);
}


// ==========================================
// 16. EVENT LISTENERS
// ==========================================

// FORM CHANGES

for (const key in fields) {

    const element = fields[key];

    if (!element) continue;

    element.addEventListener(
        "input",
        markDirty
    );

    element.addEventListener(
        "change",
        markDirty
    );
}


// SAVE

if (saveButton) {

    saveButton.addEventListener(
        "click",
        saveConfiguration
    );
}


// RESET

if (resetButton) {

    resetButton.addEventListener(
        "click",
        resetConfiguration
    );
}


// BACK TO CONTROL CENTER

if (backButton) {

    backButton.addEventListener("click", () => {

        window.location.href = "../index.html";

    });
}


// ==========================================
// 17. SIDEBAR NAVIGATION
// ==========================================

const sidebarItems = document.querySelectorAll(
    ".sidebar-item"
);

sidebarItems.forEach(item => {

    item.addEventListener("click", () => {

        sidebarItems.forEach(element => {

            element.classList.remove("active");

        });

        item.classList.add("active");

    });

});


// ==========================================
// 18. PREVENT ACCIDENTAL DATA LOSS
// ==========================================

window.addEventListener("beforeunload", event => {

    if (!isDirty || isSaving) return;

    event.preventDefault();

    event.returnValue = "";
});


// ==========================================
// 19. INITIALIZATION
// ==========================================

async function initialize() {

    if (saveButton) {
        saveButton.disabled = true;
    }

    if (resetButton) {
        resetButton.disabled = true;
    }

    updateStorageStatus(false);

    const authenticated = await verifySession();

    if (!authenticated) return;

    const loaded = await loadConfiguration();

    if (loaded) {

        isInitialized = true;

        if (saveButton) {
            saveButton.disabled = false;
        }

        if (resetButton) {
            resetButton.disabled = false;
        }

        console.log(
            "WINN E/D Configuration initialized successfully."
        );

    } else {

        showToast(
            "Không thể tải cấu hình từ máy chủ."
        );
    }
}


// ==========================================
// START APPLICATION
// ==========================================

initialize();