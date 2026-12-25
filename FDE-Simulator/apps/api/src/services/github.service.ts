export interface GitHubRepoSummary {
  name: string;
  fullName: string;
  description: string;
  language: string | null;
  defaultBranch: string;
  htmlUrl: string;
  updatedAt: string;
}

export interface GitHubTreeEntry {
  name: string;
  path: string;
  type: 'file' | 'dir';
  size: number;
}

export class GitHubService {
  getDefaultUsername(): string {
    return process.env.GITHUB_DEFAULT_USER?.trim() || 'priyanshnihalani';
  }

  async listUserRepos(username = this.getDefaultUsername()): Promise<GitHubRepoSummary[]> {
    const res = await fetch(
      `https://api.github.com/users/${encodeURIComponent(username)}/repos?sort=updated&per_page=20`,
      {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': 'FDE-Simulator',
        },
      }
    );
    if (!res.ok) {
      throw new Error(`GitHub API error (${res.status}) for user ${username}`);
    }
    const data = (await res.json()) as Array<{
      name: string;
      full_name: string;
      description: string | null;
      language: string | null;
      default_branch: string;
      html_url: string;
      updated_at: string;
    }>;

    return data.map((r) => ({
      name: r.name,
      fullName: r.full_name,
      description: r.description || '',
      language: r.language,
      defaultBranch: r.default_branch,
      htmlUrl: r.html_url,
      updatedAt: r.updated_at,
    }));
  }

  async listRepoContents(owner: string, repo: string, path = ''): Promise<GitHubTreeEntry[]> {
    const cleanPath = path.replace(/^\/+/, '');
    const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(
      repo
    )}/contents/${cleanPath}`;

    const res = await fetch(url, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'FDE-Simulator',
      },
    });
    if (!res.ok) {
      throw new Error(`GitHub contents error (${res.status}) for ${owner}/${repo}`);
    }
    const data = await res.json();
    const items = Array.isArray(data) ? data : [data];
    return items.map(
      (item: { name: string; path: string; type: string; size?: number }) => ({
        name: item.name,
        path: item.path,
        type: item.type === 'dir' ? ('dir' as const) : ('file' as const),
        size: item.size || 0,
      })
    );
  }

  async getFileContent(owner: string, repo: string, path: string): Promise<string> {
    const cleanPath = path.replace(/^\/+/, '');
    const url = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(
      repo
    )}/contents/${cleanPath}`;

    const res = await fetch(url, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'FDE-Simulator',
      },
    });
    if (!res.ok) {
      throw new Error(`GitHub file error (${res.status}) for ${path}`);
    }
    const data = (await res.json()) as { content?: string; encoding?: string };
    if (!data.content) {
      return '// Empty or binary file';
    }
    const decoded = Buffer.from(data.content, 'base64').toString('utf-8');
    return decoded.slice(0, 15000);
  }
}

export const githubService = new GitHubService();
