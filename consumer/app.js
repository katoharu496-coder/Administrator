"use strict";

// ==========================================
// WINN E/D CONSUMER
// Version: 2.1.0
// Cloudflare Workers + D1
// ==========================================


// ==========================================
// 1. API CONFIGURATION
// ==========================================

const API_BASE =
    "https://fancy-frost-c609.khaingo-hoian-danang34.workers.dev/api";

const CONFIG_ENDPOINT =
    `${API_BASE}/public/ed-config`;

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
// 3. APPLICATION STATE
// ==========================================

let config = { ...DEFAULT_CONFIG };

let configLoaded = false;
let consumerLocked = false;


// ==========================================
// 4. ELEMENTS
// ==========================================

const input = $("input");
const output = $("output");
const status = $("status");

const encodeButton = $("encodeButton");
const decodeButton = $("decodeButton");
const copyButton = $("copyButton");
const clearButton = $("clearButton");

const maintenanceNotice = $("maintenanceNotice");
const maintenanceMessage = $("maintenanceMessage");

const accessDenied = $("accessDenied");
const appContent = $("appContent");
const configStatus = $("configStatus");


// ==========================================
// 5. APPLICATION VISIBILITY
// ==========================================

function hideApplication() {

    if (appContent) {
        appContent.hidden = true;
    }

    if (configStatus) {
        configStatus.hidden = true;
    }

    encodeButton.disabled = true;
    decodeButton.disabled = true;
    copyButton.disabled = true;
    clearButton.disabled = true;
}


function showApplication() {

    if (accessDenied) {
        accessDenied.hidden = true;
    }

    if (maintenanceNotice) {
        maintenanceNotice.hidden = true;
    }

    if (appContent) {
        appContent.hidden = false;
    }

    if (configStatus) {
        configStatus.hidden = false;
    }
}


// ==========================================
// 6. CONSUMER ACCESS CONTROL
// ==========================================

function lockConsumer(message) {

    consumerLocked = true;

    hideApplication();

    if (maintenanceNotice) {
        maintenanceNotice.hidden = true;
    }

    if (accessDenied) {

        accessDenied.hidden = false;

        const messageElement =
            accessDenied.querySelector("p");

        if (messageElement && message) {
            messageElement.textContent = message;
        }

    } else if (configStatus) {

        configStatus.hidden = false;

        configStatus.textContent =
            message || "WINN E/D Consumer hiện đang bị khóa.";
    }

    document.title = "Truy cập bị khóa | WINN E/D";

    console.warn("WINN E/D Consumer access disabled.");
}


// ==========================================
// 7. LOAD PUBLIC CONFIGURATION
// ==========================================

async function loadConfiguration() {

    try {

        const response = await fetch(CONFIG_ENDPOINT, {
            method: "GET",
            cache: "no-store"
        });

        const result = await response.json();

        // CONSUMER LOCKED

        if (
            response.status === 403 &&
            result.code === "CONSUMER_DISABLED"
        ) {

            lockConsumer(
                result.message ||
                "WINN E/D Consumer hiện không được phép truy cập."
            );

            return false;
        }

        // OTHER SERVER ERRORS

        if (!response.ok) {
            throw new Error(
                result.message || "Không thể tải cấu hình."
            );
        }

        if (!result.success || !result.config) {
            throw new Error(
                "Dữ liệu cấu hình không hợp lệ."
            );
        }

        // ADDITIONAL ACCESS CHECK

        if (result.config.consumerEnabled === false) {

            lockConsumer(
                "WINN E/D Consumer hiện không được phép truy cập."
            );

            return false;
        }

        // LOAD CONFIGURATION

        config = {
            ...DEFAULT_CONFIG,
            ...result.config
        };

        configLoaded = true;

        consumerLocked = false;

        applyConfiguration();

        if (configStatus) {
            configStatus.textContent =
                "Đã kết nối và tải cấu hình hệ thống.";
        }

        console.log(
            "WINN E/D configuration loaded."
        );

        return true;

    } catch (error) {

        console.error(
            "Configuration error:",
            error
        );

        configLoaded = false;

        // FAIL CLOSED

        hideApplication();

        if (accessDenied) {
            accessDenied.hidden = true;
        }

        if (maintenanceNotice) {
            maintenanceNotice.hidden = true;
        }

        if (configStatus) {

            configStatus.hidden = false;

            configStatus.textContent =
                "Không thể kết nối máy chủ. Vui lòng tải lại trang.";
        }

        showStatus(
            "Không thể tải cấu hình từ máy chủ."
        );

        return false;
    }
}


// ==========================================
// 8. APPLY CONFIGURATION
// ==========================================

function applyConfiguration() {

    if (consumerLocked) return;

    $("systemName").textContent =
        config.systemName;

    $("footerName").textContent =
        config.systemName;

    document.title =
        config.systemName;

    // BUTTON AVAILABILITY

    encodeButton.hidden =
        !config.encodeEnabled;

    decodeButton.hidden =
        !config.decodeEnabled;

    // DEFAULT MODE

    if (config.defaultMode === "decode") {

        input.placeholder =
            "Nhập văn bản cần giải mã...";

    } else {

        input.placeholder =
            "Nhập văn bản cần mã hóa...";
    }

    // ANIMATIONS

    document.body.classList.toggle(
        "no-animations",
        !config.animations
    );

    // MAINTENANCE MODE

    if (config.maintenanceMode) {

        maintenanceNotice.hidden = false;

        maintenanceMessage.textContent =
            config.maintenanceMessage ||
            "WINN E/D hiện đang được bảo trì. Vui lòng quay lại sau.";

        hideApplication();

        return;
    }

    // NORMAL MODE

    showApplication();

    encodeButton.disabled =
        !config.encodeEnabled;

    decodeButton.disabled =
        !config.decodeEnabled;

    copyButton.disabled = false;

    clearButton.disabled = false;
}


// ==========================================
// 9. CODE TABLE
// ==========================================

const codes = {
    'a':'1','b':'9','c':'8','d':'7',
    'đ':'+11+','ă':'@3','â':'@₫',
    'e':'2','ê':'-:)',
    'f':'@6','g':'3','h':'4','i':'5',
    'j':'@7','k':'6','l':'!1','m':'!2',
    'n':'!3','o':'!4','ô':'-:',
    'ơ':'-/:)1','p':'!5','q':'!6',
    'r':'!7','s':'!8','t':'!9',
    'u':'@1','ư':'--/25','v':'@2',
    'w':'@8','x':'@4','y':'@5','z':'@9'
};


// ==========================================
// 10. TONE SYSTEM
// ==========================================

const tones = {
    '\u0300':'-:5',
    '\u0301':'-:51',
    '\u0303':'-512&',
    '\u0323':'-)22'
};

const vowels = new Set([
    'a','ă','â','e','ê','i',
    'o','ô','ơ','u','ư','y'
]);


// ==========================================
// 11. GET ACTIVE TONES
// ==========================================

function getActiveTones() {

    return {
        ...tones,
        '\u0309': config.questionSuffix
    };
}


// ==========================================
// 12. ENCODE CHARACTER
// ==========================================

function encodeChar(char) {

    const upper =
        char !== char.toLowerCase();

    const lower =
        char.toLowerCase();

    if (lower === 'đ') {

        return (upper ? '' : 'e') +
            codes['đ'];
    }

    const decomposed = [
        ...lower.normalize("NFD")
    ];

    const base = decomposed[0];

    let marks = decomposed.slice(1);

    let shaped = base;

    if (
        base === 'a' &&
        marks.includes('\u0306')
    ) {

        shaped = 'ă';

        marks = marks.filter(
            x => x !== '\u0306'
        );

    } else if (
        base === 'a' &&
        marks.includes('\u0302')
    ) {

        shaped = 'â';

        marks = marks.filter(
            x => x !== '\u0302'
        );

    } else if (
        base === 'e' &&
        marks.includes('\u0302')
    ) {

        shaped = 'ê';

        marks = marks.filter(
            x => x !== '\u0302'
        );

    } else if (
        base === 'o' &&
        marks.includes('\u0302')
    ) {

        shaped = 'ô';

        marks = marks.filter(
            x => x !== '\u0302'
        );

    } else if (
        base === 'o' &&
        marks.includes('\u031b')
    ) {

        shaped = 'ơ';

        marks = marks.filter(
            x => x !== '\u031b'
        );

    } else if (
        base === 'u' &&
        marks.includes('\u031b')
    ) {

        shaped = 'ư';

        marks = marks.filter(
            x => x !== '\u031b'
        );
    }

    const code = codes[shaped];

    if (!code) {

        return '~' +
            char.codePointAt(0)
                .toString(16)
                .toUpperCase();
    }

    let tone = "";

    const activeTones = getActiveTones();

    for (const mark of marks) {

        if (activeTones[mark]) {

            tone = activeTones[mark];

            break;
        }
    }

    return (upper ? '' : 'e') +
        code +
        tone;
}


// ==========================================
// 13. DECODE TABLE
// ==========================================

function buildTokenMap() {

    const tokenMap = new Map();

    const activeTones = getActiveTones();

    for (const [letter, code] of Object.entries(codes)) {

        const possibleTones = vowels.has(letter)
            ? [['', ''], ...Object.entries(activeTones)]
            : [['', '']];

        for (const [mark, suffix] of possibleTones) {

            const lowerChar =
                (letter + mark).normalize("NFC");

            tokenMap.set(
                'e' + code + suffix,
                lowerChar
            );

            tokenMap.set(
                code + suffix,
                lowerChar.toUpperCase()
            );
        }
    }

    return [...tokenMap.entries()]
        .sort((a, b) => b[0].length - a[0].length);
}


// ==========================================
// 14. DECODE WORD
// ==========================================

function decodeWord(word, tokenEntries) {

    const memo = new Map();

    function parse(pos) {

        if (pos === word.length) {
            return [];
        }

        if (memo.has(pos)) {
            return memo.get(pos);
        }

        for (const [token, character] of tokenEntries) {

            if (!word.startsWith(token, pos)) {
                continue;
            }

            const end = pos + token.length;

            if (end === word.length) {

                const result = [character];

                memo.set(pos, result);

                return result;
            }

            if (word[end] === '/') {

                const rest = parse(end + 1);

                if (rest !== null) {

                    const result = [
                        character,
                        ...rest
                    ];

                    memo.set(pos, result);

                    return result;
                }
            }
        }

        // UNKNOWN CHARACTER

        if (word[pos] === '~') {

            const match = word.slice(pos)
                .match(/^~([0-9A-F]+)/);

            if (match) {

                const token = match[0];

                const end = pos + token.length;

                try {

                    const character =
                        String.fromCodePoint(
                            parseInt(match[1], 16)
                        );

                    if (end === word.length) {

                        const result = [character];

                        memo.set(pos, result);

                        return result;
                    }

                    if (word[end] === '/') {

                        const rest = parse(end + 1);

                        if (rest !== null) {

                            const result = [
                                character,
                                ...rest
                            ];

                            memo.set(pos, result);

                            return result;
                        }
                    }

                } catch {}
            }
        }

        memo.set(pos, null);

        return null;
    }

    const result = parse(0);

    return result
        ? result.join('')
        : word;
}


// ==========================================
// 15. OUTPUT FORMATTING
// ==========================================

function formatOutput(text) {

    if (config.trimOutput) {
        text = text.trim();
    }

    return text;
}


// ==========================================
// 16. ENCODE TEXT
// ==========================================

function encode() {

    if (consumerLocked || !configLoaded) {
        showStatus("Consumer hiện không khả dụng.");
        return;
    }

    if (!config.encodeEnabled) {
        showStatus(
            "Chức năng mã hóa hiện đang bị tắt."
        );
        return;
    }

    let text = input.value;

    if (config.uppercase) {
        text = text.toUpperCase();
    }

    const words = text.trim()
        ? (
            config.preserveSpaces
                ? text.split(/(\s+)/)
                : text.trim().split(/\s+/)
        )
        : [];

    const result = words.map(word => {

        if (/^\s+$/.test(word)) {

            return config.preserveSpaces
                ? word
                : "";
        }

        return Array.from(word)
            .map(encodeChar)
            .join('/');

    }).join(
        config.preserveSpaces ? "" : "\\"
    );

    output.value = formatOutput(result);

    showStatus("Mã hóa thành công!");

    handleAutoCopy();
}


// ==========================================
// 17. DECODE TEXT
// ==========================================

function decode() {

    if (consumerLocked || !configLoaded) {
        showStatus("Consumer hiện không khả dụng.");
        return;
    }

    if (!config.decodeEnabled) {
        showStatus(
            "Chức năng giải mã hiện đang bị tắt."
        );
        return;
    }

    const tokenEntries = buildTokenMap();

    const text = input.value;

    let result;

    if (config.preserveSpaces) {

        result = text.split(/(\s+)/)
            .map(part => {

                if (/^\s+$/.test(part)) {
                    return part;
                }

                return decodeWord(
                    part,
                    tokenEntries
                );
            })
            .join('');

    } else {

        result = text.split('\\')
            .map(word => decodeWord(
                word,
                tokenEntries
            ))
            .join(' ');
    }

    output.value = formatOutput(result);

    showStatus("Giải mã thành công!");

    handleAutoCopy();
}


// ==========================================
// 18. AUTO COPY
// ==========================================

async function handleAutoCopy() {

    if (!config.autoCopy) return;

    if (!output.value) return;

    try {

        await navigator.clipboard.writeText(
            output.value
        );

        showStatus(
            "Đã xử lý và tự động sao chép kết quả!"
        );

    } catch (error) {

        console.warn(
            "Auto-copy unavailable:",
            error
        );
    }
}


// ==========================================
// 19. COPY RESULT
// ==========================================

async function copyText() {

    if (consumerLocked || !configLoaded) {
        return;
    }

    if (!output.value) {

        showStatus(
            "Không có nội dung để sao chép."
        );

        return;
    }

    try {

        await navigator.clipboard.writeText(
            output.value
        );

        showStatus("Đã sao chép kết quả!");

    } catch {

        output.select();

        const success =
            document.execCommand("copy");

        showStatus(
            success
                ? "Đã sao chép!"
                : "Không thể sao chép kết quả."
        );
    }
}


// ==========================================
// 20. CLEAR CONTENT
// ==========================================

function clearText() {

    if (consumerLocked || !configLoaded) {
        return;
    }

    input.value = "";

    output.value = "";

    status.textContent = "";
}


// ==========================================
// 21. STATUS
// ==========================================

function showStatus(message) {

    if (status) {
        status.textContent = message;
    }
}


// ==========================================
// 22. EVENT LISTENERS
// ==========================================

encodeButton.addEventListener(
    "click",
    encode
);

decodeButton.addEventListener(
    "click",
    decode
);

copyButton.addEventListener(
    "click",
    copyText
);

clearButton.addEventListener(
    "click",
    clearText
);


// ==========================================
// 23. INITIALIZATION
// ==========================================

async function initialize() {

    encodeButton.disabled = true;
    decodeButton.disabled = true;
    copyButton.disabled = true;
    clearButton.disabled = true;

    if (accessDenied) {
        accessDenied.hidden = true;
    }

    if (maintenanceNotice) {
        maintenanceNotice.hidden = true;
    }

    hideApplication();

    const loaded = await loadConfiguration();

    if (!loaded) return;

    if (config.maintenanceMode) {
        return;
    }

    console.log(
        "WINN E/D Consumer initialized."
    );
}


initialize();
// ==========================================
// 24. PERIODIC ACCESS CHECK
// ==========================================

async function checkConsumerAccess() {
    if (consumerLocked) return;

    try {
        const response = await fetch(
            `${API_BASE}/public/consumer-access`,
            {
                method: "GET",
                cache: "no-store"
            }
        );

        if (!response.ok) {
            throw new Error("Không thể kiểm tra quyền truy cập.");
        }

        const result = await response.json();

        if (
            !result.success ||
            result.enabled !== true
        ) {
            lockConsumer(
                "WINN E/D Consumer hiện đang bị khóa."
            );
        }

    } catch (error) {
        console.error("Access check error:", error);

        // Không tiếp tục cho sử dụng khi không xác minh được quyền.
        lockConsumer(
            "Không thể xác minh quyền truy cập. Vui lòng tải lại trang."
        );
    }
}

setInterval(checkConsumerAccess, 5000);