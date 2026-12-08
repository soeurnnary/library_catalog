// =========================================================
// ការកំណត់សំខាន់ៗ (កែប្រែតែត្រង់នេះបានហើយ)
// =========================================================
const SHEET_ID = '1Obw-YkR24DrZ5O6NGxfp02OSW7JpDXNa1gz-OD9ofzQ';
const SHEET_NAME = 'Books';
const LIBRARY_PASSCODE = '1234';
// =========================================================

let allBooks = [];

// ១. ពិនិត្យការចូលប្រើប្រាស់ពេលបើកវេបសាយ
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

// ២. បំប្លែង Link រូបភាពពី Google Drive ឱ្យបង្ហាញលើវេបសាយបាន
function formatDriveImage(url) {
    if (!url) return '';
    const match = url.match(/\/d\/([a-zA-Z0-9_-]+)/) || url.match(/id=([a-zA-Z0-9_-]+)/);
    if (match && match[1]) {
        return `https://drive.google.com/thumbnail?id=${match[1]}&sz=w400`;
    }
    return url;
}

// ៣. ទាញយកទិន្នន័យសៀវភៅពី Google Sheets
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
            return {
                code: cells[0] && cells[0].v ? String(cells[0].v).trim() : '',
                title: cells[1] && cells[1].v ? String(cells[1].v).trim() : '',
                author: cells[2] && cells[2].v ? String(cells[2].v).trim() : 'មិនស្គាល់អ្នកនិពន្ធ',
                category: cells[3] && cells[3].v ? String(cells[3].v).trim() : 'ទូទៅ',
                shelf: cells[4] && cells[4].v ? String(cells[4].v).trim() : '-',
                status: cells[5] && cells[5].v ? String(cells[5].v).trim() : 'ទំនេរ',
                cover: formatDriveImage(cells[6] && cells[6].v ? String(cells[6].v).trim() : '')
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
            `<div class="loading" style="color:red;">មិនអាចទាញទិន្នន័យបានទេ! សូមពិនិត្យថាអ្នកបានបើកសិទ្ធិ "Anyone with the link" និង "Publish to web" ក្នុង Google Sheets។</div>`;
    }
}

// ៤. បង្កើតជម្រើសប្រភេទសៀវភៅដោយស្វ័យប្រវត្តិ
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

// ៥. បង្ហាញបញ្ជីសៀវភៅលើអេក្រង់
function renderBooks(booksToRender) {
    const listEl = document.getElementById('book-list');
    const countEl = document.getElementById('book-count');

    countEl.textContent = `បង្ហាញសៀវភៅសរុប៖ ${booksToRender.length} ក្បាល`;

    if (booksToRender.length === 0) {
        listEl.innerHTML = `<div class="loading">មិនមានសៀវភៅដែលអ្នកកំពុងស្វែងរកទេ។</div>`;
        return;
    }

    const html = booksToRender.map(book => {
        const isAvailable = book.status.includes('ទំនេរ');
        const statusClass = isAvailable ? 'status-available' : 'status-borrowed';

        const coverHtml = book.cover
            ? `<img src="${book.cover}" alt="${book.title}" class="book-cover" loading="lazy" onerror="this.outerHTML='<div class=\\'no-cover\\'>មិនអាចបង្ហាញរូបភាព<br>(ពិនិត្យសិទ្ធិ Share ក្នុង Drive)</div>'">`
            : `<div class="no-cover">📚<br>គ្មានរូបភាពក្រប</div>`;

        return `
            <div class="book-card">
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
                    </div>
                    <div class="book-shelf">ទីតាំងធ្នើរ៖ ${book.shelf}</div>
                </div>
            </div>
        `;
    }).join('');

    listEl.innerHTML = html;
}

// ៦. ស្វែងរក និងច្រោះតាមប្រភេទសៀវភៅ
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