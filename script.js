// =========================================================
// =========================================================
// ការកំណត់សំខាន់ៗ
// =========================================================
const SHEET_ID = '1Obw-YkR24DrZ5O6NGxfp02OSW7JpDXNa1gz-OD9ofzQ';
const SHEET_NAME = 'Books';
const LIBRARY_PASSCODE = '1234';
const ADMIN_PASSCODE = 'admin9999';
// បិទភ្ជាប់ Web app URL ដែលបាន Copy ពី Apps Script ត្រង់នេះ៖
const LOG_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbxOSozdNp7gcLj-pL0da-YvY-ld6nEaxmrz1jM083KHAyzDAlh_7KZjrgk_nT8hA22R/exec';
// =========================================================

let allBooks = [];
let currentFilteredBooks = [];

window.onload = function () {
    const savedUser = localStorage.getItem('library_reader');
    const savedRole = localStorage.getItem('library_role');
    if (savedUser) {
        showCatalog(savedUser, savedRole === 'admin');
    }
};

// មុខងារកត់ត្រាឈ្មោះអ្នកចូលអានចូលទៅក្នុង Google Sheets (Tab: Logs)
function logReaderVisit(readerName, roleText) {
    if (!LOG_SCRIPT_URL || LOG_SCRIPT_URL.includes('ដាក់_WEB_APP_URL')) return;
    
    fetch(LOG_SCRIPT_URL, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: readerName, role: roleText })
    }).catch(err => console.error('Log error:', err));
}

function handleLogin() {
    const name = document.getElementById('reader-name').value.trim();
    const pass = document.getElementById('library-pass').value.trim();
    const errorEl = document.getElementById('login-error');

    if (!name) {
        errorEl.textContent = 'សូមបញ្ចូលឈ្មោះរបស់អ្នកជាមុនសិន!';
        errorEl.style.display = 'block';
        return;
    }

    if (pass === ADMIN_PASSCODE) {
        localStorage.setItem('library_reader', name);
        localStorage.setItem('library_role', 'admin');
        errorEl.style.display = 'none';
        logReaderVisit(name, 'Admin');
        showCatalog(name, true);
    } else if (pass === LIBRARY_PASSCODE) {
        localStorage.setItem('library_reader', name);
        localStorage.setItem('library_role', 'reader');
        errorEl.style.display = 'none';
        logReaderVisit(name, 'អ្នកអានទូទៅ');
        showCatalog(name, false);
    } else {
        errorEl.textContent = 'លេខកូដសម្ងាត់មិនត្រឹមត្រូវទេ! សូមសួរបណ្ណារក្ស។';
        errorEl.style.display = 'block';
    }
}

function showCatalog(userName, isAdmin) {
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('catalog-screen').style.display = 'block';
    
    const roleLabel = isAdmin ? ' (Admin)' : '';
    document.getElementById('welcome-user').textContent = `សូមស្វាគមន៍, ${userName}${roleLabel}`;
    
    // បង្ហាញប៊ូតុងទាញយក លុះត្រាតែជា Admin
    const downloadBtn = document.getElementById('admin-download-btn');
    if (downloadBtn) {
        downloadBtn.style.display = isAdmin ? 'inline-block' : 'none';
    }

    fetchBooksFromGoogleSheet();
}

function logout() {
    localStorage.removeItem('library_reader');
    localStorage.removeItem('library_role');
    location.reload();
}

function formatDriveImage(url) {
    if (!url) return '';
    const match = url.match(/\/d\/([a-zA-Z0-9_-]+)/) || url.match(/id=([a-zA-Z0-9_-]+)/);
    if (match && match[1]) {
        return `https://drive.google.com/thumbnail?id=${match[1]}&sz=w300`;
    }
    return url;
}

async function fetchBooksFromGoogleSheet() {
    const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(SHEET_NAME)}`;

    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`HTTP Error: ${response.status}`);
        }
        const text = await response.text();
        const match = text.match(/google\.visualization\.Query\.setResponse\(([\s\S]*)\);?$/);
        if (!match) {
            throw new Error('ទម្រង់ទិន្នន័យមិនមែនជា JSON ពី Google Sheets ទេ');
        }
        const data = JSON.parse(match[1]);
        const rows = data.table.rows;

        allBooks = rows.map(row => {
            const cells = row.c;

            // រាប់ចំនួនលេខកូដក្នុងជួរ A ប្រសិនបើជួរ J មិនបានបំពេញលេខ
            const codeText = (cells[0] && cells[0].v !== null) ? String(cells[0].v).trim() : '';
            const autoCountFromCodes = codeText ? codeText.split(',').filter(c => c.trim() !== '').length : 1;

            // បំប្លែងលេខខ្មែរ (០-៩) ទៅជាលេខសកល (0-9) ប្រសិនបើមានបំពេញក្នុងជួរ J
            let qtyStr = (cells[9] && cells[9].v !== null) ? String(cells[9].v) : '';
            const khmerDigits = ['០', '១', '២', '៣', '៤', '៥', '៦', '៧', '៨', '៩'];
            qtyStr = qtyStr.replace(/[០-៩]/g, d => khmerDigits.indexOf(d));
            const numMatch = qtyStr.match(/\d+/);
            const quantity = numMatch ? parseInt(numMatch[0], 10) : autoCountFromCodes;

            return {
                code: cells[0] && cells[0].v ? String(cells[0].v).trim() : '',
                title: cells[1] && cells[1].v ? String(cells[1].v).trim() : '',
                author: cells[2] && cells[2].v ? String(cells[2].v).trim() : 'មិនស្គាល់អ្នកនិពន្ធ',
                category: cells[3] && cells[3].v ? String(cells[3].v).trim() : 'ទូទៅ',
                shelf: cells[4] && cells[4].v ? String(cells[4].v).trim() : '-',
                status: cells[5] && cells[5].v ? String(cells[5].v).trim() : 'ទំនេរ',
                cover: formatDriveImage(cells[6] && cells[6].v ? String(cells[6].v).trim() : ''),
                // ជួរ H (index 7): សម្រាយសៀវភៅ
                summary: cells[7] && cells[7].v ? String(cells[7].v).trim() : '',
                // ជួរ I (index 8): តំណភ្ជាប់ PDF
                pdfUrl: cells[8] && cells[8].v ? String(cells[8].v).trim() : '',
                // ជួរ J (index 9): ចំនួនក្បាល
                quantity: quantity > 0 ? quantity : 1
            };
        }).filter(book =>
            (book.title !== '' || book.author !== 'មិនស្គាល់អ្នកនិពន្ធ') &&
            book.title !== 'ចំណងជើងសៀវភៅ' &&
            book.code !== 'លេខកូដសៀវភៅ'
        );

        populateCategories(allBooks);
        renderBooks(allBooks);
    } catch (error) {
        console.error('Error:', error);
        document.getElementById('book-list').innerHTML =
            `<div class="loading" style="color:red;">មិនអាចទាញទិន្នន័យបានទេ! (${error.message})</div>`;
    }
}

function populateCategories(books) {
    const select = document.getElementById('category-filter');
    select.innerHTML = '<option value="all">ប្រភេទសៀវភៅទាំងអស់</option>';
    const categories = [...new Set(books.map(b => b.category))].filter(Boolean);
    categories.forEach(cat => {
        const option = document.createElement('option');
        option.value = cat;
        option.textContent = cat;
        select.appendChild(option);
    });
}
function getAutoBookCount(book) {
    const codeList = (book.code || '')
        .split(',')
        .map(c => c.trim())
        .filter(c => c !== '');

    if (codeList.length > 0) {
        return codeList.length;
    }

    const fallbackNum = parseInt(book.quantity, 10);
    return Number.isNaN(fallbackNum) ? 0 : fallbackNum;
}
function renderBooks(booksToRender) {
    currentFilteredBooks = booksToRender;
    const listEl = document.getElementById('book-list');
    const countEl = document.getElementById('book-count');

   updateBookStats(booksToRender);

    if (booksToRender.length === 0) {
        listEl.innerHTML = `<div class="loading">មិនមានសៀវភៅដែលអ្នកកំពុងស្វែងរកទេ។</div>`;
        return;
    }

    const html = booksToRender.map((book, index) => {
        // បង្រួមលេខកូដសម្រាប់បង្ហាញលើកាតខាងក្រៅ ប្រសិនបើមានលើសពី ១ ក្បាល
        const codeList = book.code.split(',').map(c => c.trim()).filter(c => c !== '');
        let shortCodeDisplay = book.code;
        if (codeList.length > 1) {
            shortCodeDisplay = `${codeList[0]} (+${codeList.length - 1} ក្បាលទៀត)`;
        }
        // បង្រួមស្ថានភាពលើកាតខាងក្រៅឱ្យខ្លី (ដកអក្សរក្នុងវង់ក្រចកចេញ)
        const shortStatusDisplay = book.status.replace(/\s*\(.*?\)/g, '').trim() || book.status;
        const isAvailable = book.status.includes('ទំនេរ');
        const statusClass = isAvailable ? 'status-available' : 'status-borrowed';
        const pdfBadge = book.pdfUrl ? `<span class="pdf-badge">📖 មាន PDF</span>` : '';
        const coverHtml = book.cover
            ? `<img src="${book.cover}" alt="${book.title}" class="book-cover-img" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.onerror=null; this.dataset.failed='1'; this.style.display='none'; this.nextElementSibling.style.display='flex';"><div class="book-cover-placeholder" style="display:none;">📚</div>`
           : `<div class="book-cover-placeholder">📚</div>`;

        return `
            <div class="book-card" onclick="openBookModal(${index})">
                <div class="book-cover-wrapper">
                    ${coverHtml}
                </div>
                <div class="book-info">
                    <div>
                        <div class="book-header">
                            <span class="book-code" title="${book.code}">${shortCodeDisplay}</span>                        
                            <span class="book-status ${statusClass}" title="${book.status}">${shortStatusDisplay}</span>
                        </div>
                        <div class="book-title">${book.title}</div>
                        <div class="book-meta">អ្នកនិពន្ធ៖ ${book.author}</div>
                        <div class="book-meta">ប្រភេទ៖ ${book.category}</div>
                        <div class="book-meta"><strong>ចំនួន៖</strong> ${getAutoBookCount(book)} ក្បាល</div>
                    </div>
                    <div>
                        <div class="book-shelf">ទីតាំងធ្នើរ៖ ${book.shelf}</div>
                        <div class="read-hint">ចុចដើម្បីអានសម្រាយសៀវភៅ ${pdfBadge}</div>
                    </div>
                </div>
            </div>
        `;
    }).join('');
    listEl.innerHTML = html;
}

function openBookModal(index) {
    const book = currentFilteredBooks[index];
    if (!book) return;

    const isAvailable = book.status.includes('ទំនេរ');
    const statusClass = isAvailable ? 'status-available' : 'status-borrowed';

    const coverHtml = book.cover
        ? `<img src="${book.cover}" alt="${book.title}" class="modal-cover">`
        : `<div class="modal-cover" style="background:#e2e8f0; display:flex; align-items:center; justify-content:center; color:#63738b;">📚 គ្មានរូបក្រប</div>`;

    const summaryText = book.summary
        ? book.summary
        : 'មិនទាន់មានអត្ថបទសម្រាយសៀវភៅសម្រាប់សៀវភៅនេះនៅឡើយទេ។';

    const codeItems = book.code
        .split(',')
        .map(c => c.trim())
        .filter(c => c !== '');

  const modalCodesHtml = codeItems
    .map(codeItem => `
        <span style="
            display:inline-flex;
            align-items:center;
            justify-content:center;
            background:#ffffff;
            border:1px solid #cbd5e1;
            color:#1e3a8a;
            font-weight:600;
            font-size:0.68rem;
            padding:2px 5px;
            border-radius:999px;
            white-space:nowrap;
            flex-shrink:0;
            letter-spacing:-0.2px;
        ">${codeItem}</span>
    `)
    .join('');

const hasCodeScroll = codeItems.length > 4;
const codesContainerStyle = `
    display:flex;
    flex-wrap:wrap;
    align-items:flex-start;
    align-content:flex-start;
    gap:4px;
    row-gap:10px;
    height:31px;
    overflow-y:${hasCodeScroll ? 'auto' : 'hidden'};
    overflow-x:hidden;
    padding:3px 5px;
    background:#f8fafc;
    border:1px solid #e2e8f0;
    border-radius:13px;
    flex:1;
    min-width:0;
`;
    const statusBgColor = isAvailable ? '#dcfce7' : '#fee2e2';
    const statusTextColor = isAvailable ? '#166533' : '#991b1b';

    const pdfButtonHtml = book.pdfUrl
        ? `<a href="${book.pdfUrl}" target="_blank" rel="noopener noreferrer" class="btn-read-pdf">📖 ចុចអានសៀវភៅ (PDF)</a>`
        : `<div style="text-align:center; color:#63738b; font-size:0.9rem; padding:10px; background:#f1f5f9; border-radius:10px;">សៀវភៅនេះមានតែច្បាប់បោះពុម្ពនៅបណ្ណាល័យប៉ុណ្ណោះ (ទីតាំងធ្នើរ៖ ${book.shelf})</div>`;

    document.getElementById('modal-content').innerHTML = `
        <div class="modal-header-grid">
            ${coverHtml}
            <div style="min-width:0;">
                <h2 style="font-size:1.3rem; margin-bottom:10px; color:#1e293b;">${book.title}</h2>
                <div class="book-meta"><strong>អ្នកនិពន្ធ៖</strong> ${book.author}</div>
                <div class="book-meta"><strong>ប្រភេទ៖</strong> ${book.category}</div>
                <div class="book-meta"><strong>ចំនួន៖</strong> ${getAutoBookCount(book)} ក្បាល</div>
                <div class="book-meta"><strong>ទីតាំងធ្នើរ៖</strong> ${book.shelf}</div>
                <div class="book-meta" style="display:flex; align-items:flex-start; gap:6px; margin-top:6px;">
                    <strong style="padding-top:3px;">លេខកូដ៖</strong>
                    <div style="${codesContainerStyle}">
                        ${modalCodesHtml}
                    </div>
                </div>
                <div class="book-meta" style="display:flex; align-items:flex-start; gap:6px; margin-top:8px;">
                    <strong style="padding-top:3px;">ស្ថានភាព៖</strong>
                    <div style="max-height:33px; overflow-y:auto; padding:3px 10px; background:${statusBgColor}; color:${statusTextColor}; border-radius:10px; font-size:0.82rem; font-weight:600; flex:1; min-width:150px; line-height:1.3;">
                        ${book.status}
                    </div>
                </div>
            </div>
        </div>
        <div class="modal-summary-box">
            <div class="modal-summary-title">សេចក្តីសង្ខេប / សម្រាយសៀវភៅ</div>
            <div class="modal-summary-text">${summaryText}</div>
        </div>
        ${pdfButtonHtml}
    `;

    document.getElementById('book-modal').style.display = 'flex';
}

function closeModal() {
    document.getElementById('book-modal').style.display = 'none';
}

function closeModalOnOutside(event) {
    if (event.target.id === 'book-modal') {
        closeModal();
    }
}

function filterBooks() {
    const keyword = document.getElementById('search-input').value.toLowerCase().trim();
    const selectedCategory = document.getElementById('category-filter').value;

    const filtered = allBooks.filter(book => {
        const matchesKeyword =
            book.title.toLowerCase().includes(keyword) ||
            book.author.toLowerCase().includes(keyword) ||
            book.code.toLowerCase().includes(keyword);

        const matchesCategory = selectedCategory === 'all' || book.category === selectedCategory;

        return matchesKeyword && matchesCategory;
    });

    renderBooks(filtered);
}
// =========================================================
// មុខងារទាញយកបញ្ជីសៀវភៅតាមប្រភេទដែលបានជ្រើសរើស (CSV សម្រាប់ Excel)
// =========================================================
function downloadFilteredBooks() {
    if (!currentFilteredBooks || currentFilteredBooks.length === 0) {
        alert('មិនមានទិន្នន័យសៀវភៅសម្រាប់ទាញយកទេ!');
        return;
    }

    const selectedCategory = document.getElementById('category-filter').value;
    const categoryName = selectedCategory === 'all' ? 'ទាំងអស់' : selectedCategory;

    // ក្បាលតារាងក្នុង Excel
    const headers = ['លេខកូដ', 'ចំណងជើងសៀវភៅ', 'អ្នកនិពន្ធ', 'ប្រភេទ', 'ទីតាំងធ្នើរ', 'ស្ថានភាព', 'ចំនួនក្បាល', 'តំណភ្ជាប់ PDF'];

    // រៀបចំជួរទិន្នន័យនីមួយៗ
    const rows = currentFilteredBooks.map(book => [
        book.code,
        book.title,
        book.author,
        book.category,
        book.shelf,
        book.status,
        book.quantity,
        book.pdfUrl || ''
    ].map(field => `"${String(field).replace(/"/g, '""')}"`).join(','));

    // បន្ថែម \uFEFF ដើម្បីឱ្យ Excel បើកអក្សរខ្មែរបានត្រឹមត្រូវមិនខូចពុម្ពអក្សរ
    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    
    const today = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `បញ្ជីសៀវភៅ_${categoryName}_${today}.csv`;
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}
let scrollRafId = null;
let lastToggleTime = 0;

window.addEventListener('scroll', function () {
    if (scrollRafId) return;

    scrollRafId = requestAnimationFrame(function () {
        scrollRafId = null;

        const stickyPanel = document.querySelector('.sticky-top-panel');
        if (!stickyPanel) return;

        const now = Date.now();
        if (now - lastToggleTime < 260) return;

        const y = window.scrollY || window.pageYOffset || 0;
        const isScrolled = stickyPanel.classList.contains('is-scrolled');

        if (!isScrolled && y > 180) {
            stickyPanel.classList.add('is-scrolled');
            lastToggleTime = now;
        } else if (isScrolled && y <= 15) {
            stickyPanel.classList.remove('is-scrolled');
            lastToggleTime = now;
        }
    });
}, { passive: true });
function parseBookCodes(codeCell) {
    if (!codeCell) return [];
    const items = String(codeCell)
        .split(',')
        .map(code => code.trim())
        .filter(Boolean);
    return [...new Set(items)];
}

function updateBookStats(filteredBooks) {
    const titleCount = filteredBooks.length;
    const totalCopies = filteredBooks.reduce((sum, book) => {
        const rawCode = book.code ?? book['លេខកូដសៀវភៅ'] ?? '';
        return sum + parseBookCodes(rawCode).length;
    }, 0);

    const statsEl = document.getElementById('book-count');
    if (statsEl) {
        statsEl.textContent = `បង្ហាញសៀវភៅសរុប៖ ${titleCount} ចំណងជើង (${totalCopies} ក្បាល)`;
    }
}
