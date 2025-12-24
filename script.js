// State Management
let currentUser = null;
let currentRepo = null;
let currentFile = null;

// DOM Ready
document.addEventListener('DOMContentLoaded', async () => {
    await checkToken();
    loadRepositories();
});

// Token Management
async function saveToken() {
    const token = document.getElementById('githubToken').value.trim();
    if (!token) {
        alert('Silakan masukkan token GitHub');
        return;
    }
    
    github.setToken(token);
    document.getElementById('githubToken').value = '';
    alert('Token berhasil disimpan!');
    await checkToken();
}

function clearToken() {
    if (confirm('Yakin ingin menghapus token?')) {
        github.clearToken();
        currentUser = null;
        alert('Token telah dihapus');
    }
}

async function checkToken() {
    try {
        currentUser = await github.getUser();
        console.log('Login sebagai:', currentUser.login);
    } catch (error) {
        console.log('Token tidak valid atau belum diset');
    }
}

// Navigation
function showSection(sectionId) {
    // Hide all sections
    document.querySelectorAll('.section').forEach(section => {
        section.classList.remove('active');
    });
    
    // Remove active class from all menu items
    document.querySelectorAll('.menu li').forEach(item => {
        item.classList.remove('active');
    });
    
    // Show selected section
    document.getElementById(sectionId).classList.add('active');
    
    // Set active menu item
    const menuItem = document.querySelector(`[onclick="showSection('${sectionId}')"]`);
    if (menuItem) {
        menuItem.classList.add('active');
    }
}

// Repository Functions
async function loadRepositories() {
    try {
        const repos = await github.listRepos();
        const container = document.getElementById('repos-container');
        
        if (repos.length === 0) {
            container.innerHTML = '<p class="note">Belum ada repository.</p>';
            return;
        }
        
        container.innerHTML = repos.map(repo => `
            <div class="repo-card">
                <h4><i class="fas fa-book"></i> ${repo.name}</h4>
                <p>${repo.description || 'Tidak ada deskripsi'}</p>
                <p class="note">
                    <i class="fas fa-code-branch"></i> ${repo.default_branch} 
                    | <i class="fas fa-star"></i> ${repo.stargazers_count}
                    | ${repo.private ? '🔒 Private' : '🌍 Public'}
                </p>
                <button onclick="viewRepoFiles('${repo.owner.login}', '${repo.name}')" class="btn btn-primary">
                    <i class="fas fa-folder-open"></i> Lihat File
                </button>
                <button onclick="setRepoPath('${repo.owner.login}/${repo.name}')" class="btn btn-secondary">
                    <i class="fas fa-copy"></i> Salin Path
                </button>
                <button onclick="deleteRepo('${repo.owner.login}', '${repo.name}')" class="btn btn-danger">
                    <i class="fas fa-trash"></i> Hapus
                </button>
            </div>
        `).join('');
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

async function createRepository() {
    const name = document.getElementById('newRepoName').value.trim();
    const desc = document.getElementById('newRepoDesc').value.trim();
    const isPrivate = document.getElementById('isPrivate').checked;
    
    if (!name) {
        alert('Silakan masukkan nama repository');
        return;
    }
    
    try {
        await github.createRepo(name, desc, isPrivate);
        alert(`Repository "${name}" berhasil dibuat!`);
        document.getElementById('newRepoName').value = '';
        document.getElementById('newRepoDesc').value = '';
        loadRepositories();
        showSection('repo-list');
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

async function deleteRepo(owner, repo) {
    if (!confirm(`Yakin ingin menghapus repository "${repo}"?`)) return;
    
    try {
        await github.deleteRepo(owner, repo);
        alert(`Repository "${repo}" berhasil dihapus!`);
        loadRepositories();
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

// File Explorer Functions
function setRepoPath(path) {
    document.getElementById('repoPath').value = path;
    showSection('file-explorer');
}

async function listRepoFiles() {
    const fullPath = document.getElementById('repoPath').value.trim();
    const filePath = document.getElementById('filePath').value.trim();
    
    if (!fullPath || !fullPath.includes('/')) {
        alert('Format: username/repository');
        return;
    }
    
    const [owner, repo] = fullPath.split('/');
    
    try {
        const content = await github.getContent(owner, repo, filePath);
        const container = document.getElementById('file-content');
        
        if (Array.isArray(content)) {
            // It's a directory
            container.innerHTML = `
                <h4><i class="fas fa-folder"></i> ${filePath || 'Root'}</h4>
                <ul>
                    ${content.map(item => `
                        <li style="margin-bottom: 5px;">
                            ${item.type === 'dir' ? '📁' : '📄'} 
                            ${item.name}
                            ${item.type === 'dir' ? '/' : ''}
                            <button onclick="listRepoFilesIn('${owner}', '${repo}', '${item.path}')" 
                                    class="btn btn-sm btn-primary">
                                ${item.type === 'dir' ? 'Buka' : 'Lihat'}
                            </button>
                            ${item.type === 'file' ? `
                                <button onclick="editFile('${owner}', '${repo}', '${item.path}', '${item.sha}')" 
                                        class="btn btn-sm btn-secondary">
                                    Edit
                                </button>
                            ` : ''}
                        </li>
                    `).join('')}
                </ul>
            `;
        } else {
            // It's a file
            currentFile = content;
            const fileContent = atob(content.content);
            container.innerHTML = `
                <h4><i class="fas fa-file"></i> ${content.name}</h4>
                <p class="note">Size: ${content.size} bytes | SHA: ${content.sha.substring(0, 8)}...</p>
                <textarea id="fileEditor" style="width:100%; height:300px; font-family: monospace;">${fileContent}</textarea>
                <div style="margin-top: 10px;">
                    <button onclick="saveFileChanges('${owner}', '${repo}')" class="btn btn-success">
                        <i class="fas fa-save"></i> Simpan Perubahan
                    </button>
                    <button onclick="deleteCurrentFile('${owner}', '${repo}')" class="btn btn-danger">
                        <i class="fas fa-trash"></i> Hapus File
                    </button>
                </div>
            `;
        }
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

function listRepoFilesIn(owner, repo, path) {
    document.getElementById('repoPath').value = `${owner}/${repo}`;
    document.getElementById('filePath').value = path;
    listRepoFiles();
}

// File Operations Modal
function showFileModal(action) {
    const fullPath = document.getElementById('repoPath').value.trim();
    const modal = document.getElementById('fileModal');
    const modalTitle = document.getElementById('modalTitle');
    const modalBody = document.getElementById('modalBody');
    
    if (!fullPath || !fullPath.includes('/')) {
        alert('Set repo path terlebih dahulu (format: username/repo)');
        return;
    }
    
    const [owner, repo] = fullPath.split('/');
    
    if (action === 'add') {
        modalTitle.textContent = 'Tambah File Baru';
        modalBody.innerHTML = `
            <input type="text" id="newFileName" placeholder="path/file.txt" class="input-group" style="width:100%;">
            <textarea id="newFileContent" placeholder="Isi file..." 
                      style="width:100%; height:200px; font-family: monospace;"></textarea>
            <button onclick="createNewFile('${owner}', '${repo}')" class="btn btn-primary">
                <i class="fas fa-plus"></i> Buat File
            </button>
        `;
    }
    
    modal.style.display = 'block';
}

function closeFileModal() {
    document.getElementById('fileModal').style.display = 'none';
}

async function createNewFile(owner, repo) {
    const path = document.getElementById('newFileName').value.trim();
    const content = document.getElementById('newFileContent').value;
    
    if (!path) {
        alert('Silakan masukkan path file');
        return;
    }
    
    try {
        await github.createFile(owner, repo, path, content);
        alert('File berhasil dibuat!');
        closeFileModal();
        listRepoFiles();
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

async function saveFileChanges(owner, repo) {
    const content = document.getElementById('fileEditor').value;
    
    if (!currentFile) {
        alert('Tidak ada file yang sedang diedit');
        return;
    }
    
    try {
        await github.updateFile(owner, repo, currentFile.path, content, currentFile.sha);
        alert('File berhasil diperbarui!');
        listRepoFiles();
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

async function deleteCurrentFile(owner, repo) {
    if (!confirm('Yakin ingin menghapus file ini?')) return;
    
    try {
        await github.deleteFile(owner, repo, currentFile.path, currentFile.sha);
        alert('File berhasil dihapus!');
        document.getElementById('filePath').value = '';
        listRepoFiles();
    } catch (error) {
        alert('Error: ' + error.message);
    }
}

// ZIP Upload Function (Simulasi)
async function uploadZipToRepo() {
    const repoName = document.getElementById('zipRepoName').value.trim();
    const fileInput = document.getElementById('zipFile');
    
    if (!repoName) {
        alert('Silakan masukkan nama repository');
        return;
    }
    
    if (!fileInput.files.length) {
        alert('Silakan pilih file ZIP');
        return;
    }
    
    const file = fileInput.files[0];
    const statusDiv = document.getElementById('upload-status');
    
    if (file.type !== 'application/zip' && !file.name.endsWith('.zip')) {
        alert('Hanya file ZIP yang didukung');
        return;
    }
    
    statusDiv.innerHTML = '<p><i class="fas fa-spinner fa-spin"></i> Memproses upload...</p>';
    
    try {
        // Note: Upload ZIP langsung ke GitHub memerlukan implementasi yang lebih kompleks
        // Ini adalah simulasi sederhana
        await github.createRepo(repoName, 'Uploaded via GitHub Controller', false);
        
        // Untuk implementasi nyata, Anda perlu:
        // 1. Extract ZIP di client-side
        // 2. Upload file satu per satu ke GitHub
        // 3. Atau gunakan GitHub API untuk upload tree
        
        statusDiv.innerHTML = `
            <p style="color: green;">
                <i class="fas fa-check-circle"></i> Repository "${repoName}" berhasil dibuat!
            </p>
            <p>Untuk upload file ZIP secara lengkap, diperlukan implementasi ekstraksi dan upload bertahap.</p>
        `;
        
        fileInput.value = '';
        loadRepositories();
    } catch (error) {
        statusDiv.innerHTML = `<p style="color: red;">Error: ${error.message}</p>`;
    }
}

// Close modal ketika klik di luar
window.onclick = function(event) {
    const modal = document.getElementById('fileModal');
    if (event.target === modal) {
        closeFileModal();
    }
};

// Utility function untuk decode base64
function atob(str) {
    try {
        return decodeURIComponent(escape(window.atob(str)));
    } catch (e) {
        return window.atob(str);
    }
}

function btoa(str) {
    return window.btoa(unescape(encodeURIComponent(str)));
}