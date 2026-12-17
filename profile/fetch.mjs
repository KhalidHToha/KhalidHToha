import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.dirname(here);
const config = JSON.parse(await readFile(path.join(here, 'config.json'), 'utf8'));
const token = process.env.GITHUB_TOKEN;

if (!token) {
  console.log('GITHUB_TOKEN is not set; skipping GitHub data fetch.');
  process.exit(0);
}

const endpoint = 'https://api.github.com/graphql';

async function graphql(query, variables) {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ query, variables })
  });
  const result = await response.json();

  if (!response.ok || result.errors?.length) {
    const errors = result.errors?.map((error) => error.message).join('; ');
    throw new Error(`GitHub GraphQL request failed (${response.status}): ${errors || response.statusText}`);
  }

  return result.data;
}

const contributionsQuery = `
  query($login: String!, $from: DateTime!, $to: DateTime!) {
    user(login: $login) {
      contributionsCollection(from: $from, to: $to) {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              contributionCount
              date
            }
          }
        }
      }
    }
  }
`;

const accountQuery = `
  query($login: String!, $cursor: String) {
    user(login: $login) {
      followers {
        totalCount
      }
      repositories(
        first: 100
        after: $cursor
        ownerAffiliations: [OWNER]
        privacy: PUBLIC
        orderBy: { field: UPDATED_AT, direction: DESC }
      ) {
        nodes {
          name
          stargazerCount
          languages(first: 20, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node {
                name
              }
            }
          }
        }
        pageInfo {
          hasNextPage
          endCursor
        }
      }
      starredRepositories(first: 1) {
        totalCount
      }
    }
  }
`;

const now = new Date();
const currentYear = now.getUTCFullYear();
let commits = 0;
let pullRequests = 0;
let issues = 0;
let contributionCalendar = null;

for (let year = 2022; year <= currentYear; year += 1) {
  const from = `${year}-01-01T00:00:00Z`;
  const to = year === currentYear
    ? now.toISOString()
    : `${year}-12-31T23:59:59Z`;
  const { user } = await graphql(contributionsQuery, {
    login: config.username,
    from,
    to
  });

  if (!user) {
    throw new Error(`GitHub user "${config.username}" was not found.`);
  }

  const collection = user.contributionsCollection;
  commits += collection.totalCommitContributions;
  pullRequests += collection.totalPullRequestContributions;
  issues += collection.totalIssueContributions;
  if (year === currentYear) {
    contributionCalendar = collection.contributionCalendar;
  }
}

const repositories = [];
let cursor = null;
let followers = 0;
let starredRepositories = 0;

do {
  const { user } = await graphql(accountQuery, {
    login: config.username,
    cursor
  });

  if (!user) {
    throw new Error(`GitHub user "${config.username}" was not found.`);
  }

  followers = user.followers.totalCount;
  starredRepositories = user.starredRepositories.totalCount;
  repositories.push(...user.repositories.nodes);
  const pageInfo = user.repositories.pageInfo;
  cursor = pageInfo.hasNextPage ? pageInfo.endCursor : null;
} while (cursor);

const languageSizes = {};
let stars = 0;

for (const repository of repositories) {
  stars += repository.stargazerCount;
  for (const edge of repository.languages.edges) {
    languageSizes[edge.node.name] = (languageSizes[edge.node.name] || 0) + edge.size;
  }
}

const data = {
  fetchedAt: now.toISOString(),
  username: config.username,
  commits,
  pullRequests,
  issues,
  stars,
  starredRepositories,
  repos: repositories.length,
  followers,
  languageSizes,
  contributionCalendar
};

const output = path.join(here, 'data', 'github.json');
await mkdir(path.dirname(output), { recursive: true });
await writeFile(output, `${JSON.stringify(data, null, 2)}\n`);
console.log(`Saved public GitHub data to ${path.relative(root, output)}.`);
