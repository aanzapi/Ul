class GitHubAPI {
    constructor() {
        this.token = localStorage.getItem('github_token');
        this.baseURL = 'https://api.github.com';
    }

    setToken(token) {
        this.token = token;
        localStorage.setItem('github_token', token);
    }

    clearToken() {
        this.token = null;
        localStorage.removeItem('github_token');
    }

    async request(endpoint, options = {}) {
        if (!this.token) {
            throw new Error('Token GitHub belum diatur. Silakan simpan token terlebih dahulu.');
        }

        const headers = {
            'Authorization': `token ${this.token}`,
            'Accept': 'application/vnd.github.v3+json',
            ...options.headers
        };

        const response = await fetch(`${this.baseURL}${endpoint}`, {
            ...options,
            headers
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({ message: 'Unknown error' }));
            throw new Error(error.message || `HTTP ${response.status}`);
        }

        return response.json();
    }

    // Repo Operations
    async listRepos() {
        return this.request('/user/repos?per_page=100&sort=updated');
    }

    async createRepo(name, description = '', isPrivate = false) {
        return this.request('/user/repos', {
            method: 'POST',
            body: JSON.stringify({
                name,
                description,
                private: isPrivate,
                auto_init: true
            })
        });
    }

    async deleteRepo(owner, repo) {
        return this.request(`/repos/${owner}/${repo}`, {
            method: 'DELETE'
        });
    }

    // File Operations
    async getContent(owner, repo, path = '') {
        return this.request(`/repos/${owner}/${repo}/contents/${path}`);
    }

    async createFile(owner, repo, path, content, message) {
        return this.request(`/repos/${owner}/${repo}/contents/${path}`, {
            method: 'PUT',
            body: JSON.stringify({
                message: message || `Add ${path} via GitHub Controller`,
                content: btoa(content)
            })
        });
    }

    async updateFile(owner, repo, path, content, sha, message) {
        return this.request(`/repos/${owner}/${repo}/contents/${path}`, {
            method: 'PUT',
            body: JSON.stringify({
                message: message || `Update ${path} via GitHub Controller`,
                content: btoa(content),
                sha
            })
        });
    }

    async deleteFile(owner, repo, path, sha, message) {
        return this.request(`/repos/${owner}/${repo}/contents/${path}`, {
            method: 'DELETE',
            body: JSON.stringify({
                message: message || `Delete ${path} via GitHub Controller`,
                sha
            })
        });
    }

    // User Info
    async getUser() {
        return this.request('/user');
    }
}

const github = new GitHubAPI();