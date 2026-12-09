// =========================================================
// ការកំណត់សំខាន់ៗ
// =========================================================
const SHEET_ID = '1Obw-YkR24DrZ5O6NGxfp02OSW7JpDXNa1gz-OD9ofzQ';
const SHEET_NAME = 'Sheet1';
const LIBRARY_PASSCODE = '1234';
// =========================================================

let allBooks = [];
let currentFilteredBooks = [];

window.onload = function () {
    const savedUser = localStorage.getItem('library_reader');
    if (savedUser) {
        showCatalog(savedUser);
    }
};

function handleLogin() {
    const name = document.getElementById('reader-name').value.trim();
    const pass = document.getElementById('library-pass').value.trim();
    const errorEl = document.getElementById('login-error');

    if (!name) {
        errorEl.textContent = 'សូមបញ្ចូលឈ្មោះរបស់អ្នកជាមុនសិន!';
        errorEl.style.display = 'block';
        return;
    }

    if (pass === LIBRARY_PASSCODE) {
        localStorage.setItem('library_reader', name);
        errorEl.style.display = 'none';
        showCatalog(name);
    } else {
        errorEl.textContent = 'លេខកូដសម្ងាត់មិនត្រឹមត្រូវទេ! សូមសួរបណ្ណារក្ស។';
        errorEl.style.display = 'block';
    }
}

function showCatalog(userName) {
    document.getElementById('login-screen').style.display = 'none';
    document.getElementById('catalog-screen').style.display = 'block';
    document.getElementById('welcome-user').textContent = `សូមស្វាគមន៍, ${userName}`;
    fetchBooksFromGoogleSheet();
}

function logout() {
    localStorage.removeItem('library_reader');
    location.reload();
}

function formatDriveImage(url) {
    if (!url) return '';
    const match = url.match(/\/d\/([a-zA-Z0-9_-]+)/) || url.match(/id=([a-zA-Z0-9_-]+)/);
    if (match && match[1]) {
        return `https://drive.google.com/thumbnail?id=${match[1]}&sz=w400`;
    }
    return url;
}

async function fetchBooksFromGoogleSheet() {
    const url = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(SHEET_NAME)}`;

    try {
        const response = await fetch(url);
        const text = await response.text();
        const jsonString = text.substring(47).slice(0, -2);
        const data = JSON.parse(jsonString);
        const rows = data.table.rows;

        allBooks = rows.map(row => {
            const cells = row.c;

            // បម្លែងលេខខ្មែរ (០-៩) ទៅជាលេខសកល (0-9) និងដកអក្សរផ្សេងៗចេញ
            let qtyStr = (cells[9] && cells[9].v !== null) ? String(cells[9].v) : '';
            const khmerDigits = ['០', '១', '២', '៣', '៤', '៥', '៦', '៧', '៨', '៩'];
            qtyStr = qtyStr.replace(/[០-៩]/g, d => khmerDigits.indexOf(d));
            const numMatch = qtyStr.match(/\d+/);
            const quantity = numMatch ? parseInt(numMatch[0], 10) : 1;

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
            `<div class="loading" style="color:red;">មិនអាចទាញទិន្នន័យបានទេ! សូមពិនិត្យការតភ្ជាប់ Google Sheets។</div>`;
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

function renderBooks(booksToRender) {
    currentFilteredBooks = booksToRender;
    const listEl = document.getElementById('book-list');
    const countEl = document.getElementById('book-count');

    const totalCopies = booksToRender.reduce((sum, book) => sum + book.quantity, 0);
    countEl.textContent = `បង្ហាញសៀវភៅសរុប៖ ${booksToRender.length} ចំណងជើង (${totalCopies} ក្បាល)`;

    if (booksToRender.length === 0) {
        listEl.innerHTML = `<div class="loading">មិនមានសៀវភៅដែលអ្នកកំពុងស្វែងរកទេ។</div>`;
        return;
    }

    const html = booksToRender.map((book, index) => {
        const isAvailable = book.status.includes('ទំនេរ');
        const statusClass = isAvailable ? 'status-available' : 'status-borrowed';

        const coverHtml = book.cover
            ? `<img src="${book.cover}" alt="${book.title}" class="book-cover" loading="lazy" onerror="this.outerHTML='<div class=\\'no-cover\\'>📚<br>គ្មានរូបភាពក្រប</div>'">`
            : `<div class="no-cover">📚<br>គ្មានរូបភាពក្រប</div>`;

        const pdfBadge = book.pdfUrl ? ' • 📄 មាន PDF' : '';

        return `
            <div class="book-card" onclick="openBookModal(${index})">
                <div class="book-cover-wrapper">
                    ${coverHtml}
                </div>
                <div class="book-info">
                    <div>
                        <div class="book-header">
                            <span class="book-code">${book.code}</span>
                            <span class="status-badge ${statusClass}">${book.status}</span>
                        </div>
                        <div class="book-title">${book.title}</div>
                        <div class="book-meta">អ្នកនិពន្ធ៖ ${book.author}</div>
                        <div class="book-meta">ប្រភេទ៖ ${book.category}</div>
                        <div class="book-meta">ចំនួន៖ <strong>${book.quantity} ក្បាល</strong></div>
                    </div>
                    <div>
                        <div class="book-shelf">ទីតាំងធ្នើរ៖ ${book.shelf}</div>
                        <div class="read-hint">ចុចដើម្បីអានសម្រាយសៀវភៅ${pdfBadge} →</div>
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
        : `<div class="modal-cover" style="background:#e2e8f0; display:flex; align-items:center; justify-content:center; color:#64748b;">📚 គ្មានរូបក្រប</div>`;

    const summaryText = book.summary
        ? book.summary
        : 'មិនទាន់មានអត្ថបទសម្រាយសៀវភៅសម្រាប់សៀវភៅនេះនៅឡើយទេ។';

    const pdfButtonHtml = book.pdfUrl
        ? `<a href="${book.pdfUrl}" target="_blank" rel="noopener noreferrer" class="btn-read-pdf">📖 ចុចអានសៀវភៅ (PDF)</a>`
        : `<div style="text-align:center; color:#64748b; font-size:0.9rem; padding:10px; background:#f1f5f9; border-radius:10px;">សៀវភៅនេះមានតែច្បាប់បោះពុម្ពនៅបណ្ណាល័យប៉ុណ្ណោះ (ទីតាំងធ្នើរ៖ ${book.shelf})</div>`;

    document.getElementById('modal-content').innerHTML = `
        <div class="modal-header-grid">
            ${coverHtml}
            <div>
                <div style="margin-bottom:8px;">
                    <span class="book-code">${book.code}</span>
                    <span class="status-badge ${statusClass}" style="margin-left:6px;">${book.status}</span>
                </div>
                <h2 style="font-size:1.3rem; margin-bottom:8px; color:#1e293b;">${book.title}</h2>
                <div class="book-meta"><strong>អ្នកនិពន្ធ៖</strong> ${book.author}</div>
                <div class="book-meta"><strong>ប្រភេទ៖</strong> ${book.category}</div>
                <div class="book-meta"><strong>ចំនួន៖</strong> ${book.quantity} ក្បាល</div>
                <div class="book-meta"><strong>ទីតាំងធ្នើរ៖</strong> ${book.shelf}</div>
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